// Смоук-тест удаления аккаунта на копии prisma/dev.db (данные пользователя не трогаются).
// Запуск: npx tsx --env-file=.env scripts/smoke-account-delete.mts
import assert from "node:assert/strict";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-account-delete.db");
const actsScratch = resolve(root, "prisma", "smoke-account-delete-acts");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-account-delete.db";
process.env.PDN_ACTS_DIR = actsScratch;

const { prisma } = await import("../src/lib/prisma");
const { deleteAccount } = await import("../src/lib/account-delete");

const stamp = Date.now();
const avatarName = `avatar-smoke-${stamp}.webp`;
const avatarPath = resolve(root, "uploads", avatarName);

try {
  const collection = await prisma.collection.findFirst({
    include: { items: { take: 1, orderBy: { position: "asc" } } },
  });
  assert.ok(collection && collection.items.length >= 1, "нужна коллекция с предметами");

  mkdirSync(resolve(root, "uploads"), { recursive: true });
  writeFileSync(avatarPath, "smoke");

  const userA = await prisma.user.create({
    data: {
      provider: "smoke",
      providerId: `del-a-${stamp}`,
      nickname: `smoke-del-a-${stamp}`,
      city: "Москва",
      avatar: `/api/uploads/${avatarName}`,
    },
  });
  const userB = await prisma.user.create({
    data: {
      provider: "smoke",
      providerId: `del-b-${stamp}`,
      nickname: `smoke-del-b-${stamp}`,
      city: "Казань",
    },
  });
  const userC = await prisma.user.create({
    data: {
      provider: "smoke",
      providerId: `del-c-${stamp}`,
      nickname: `smoke-del-c-${stamp}`,
      city: "Тверь",
    },
  });

  await prisma.userCollection.create({
    data: { userId: userA.id, collectionId: collection.id, status: "collecting" },
  });
  await prisma.userItem.create({
    data: { userId: userA.id, itemId: collection.items[0].id, have: true },
  });
  const exchangeAB = await prisma.exchange.create({
    data: {
      collectionId: collection.id,
      fromUserId: userA.id,
      toUserId: userB.id,
      status: "accepted",
      acceptedAt: new Date(),
      fromConfirmedAt: new Date(),
      toConfirmedAt: new Date(),
      completedAt: new Date(),
    },
  });
  await prisma.review.create({
    data: { exchangeId: exchangeAB.id, authorId: userB.id, targetId: userA.id, value: 1 },
  });
  await prisma.review.create({
    data: { exchangeId: exchangeAB.id, authorId: userA.id, targetId: userB.id, value: 1 },
  });
  await prisma.notification.create({
    data: { userId: userA.id, kind: "exchange", text: "smoke", link: "/exchanges" },
  });
  await prisma.collectionRequest.create({
    data: { userId: userA.id, title: "smoke", sourceUrl: "https://example.com" },
  });

  // Чужой обмен B→C с отзывом: удаление A не должно его задеть
  const exchangeBC = await prisma.exchange.create({
    data: {
      collectionId: collection.id,
      fromUserId: userB.id,
      toUserId: userC.id,
      status: "accepted",
      acceptedAt: new Date(),
      fromConfirmedAt: new Date(),
      toConfirmedAt: new Date(),
      completedAt: new Date(),
    },
  });
  await prisma.review.create({
    data: { exchangeId: exchangeBC.id, authorId: userC.id, targetId: userB.id, value: 1 },
  });

  await deleteAccount(userA.id);

  assert.equal(await prisma.user.findUnique({ where: { id: userA.id } }), null);
  assert.equal(
    await prisma.userCollection.count({ where: { userId: userA.id } }),
    0,
    "собираемые коллекции удалены"
  );
  assert.equal(
    await prisma.userItem.count({ where: { userId: userA.id } }),
    0,
    "отметки удалены"
  );
  assert.equal(
    await prisma.exchange.count({ where: { id: exchangeAB.id } }),
    0,
    "обмен удалён"
  );
  assert.equal(
    await prisma.review.count({ where: { exchangeId: exchangeAB.id } }),
    0,
    "отзывы обмена удалены с обеих сторон"
  );
  assert.equal(
    await prisma.notification.count({ where: { userId: userA.id } }),
    0,
    "уведомления удалены"
  );
  assert.equal(
    await prisma.collectionRequest.count({ where: { userId: userA.id } }),
    0,
    "запросы на коллекции удалены"
  );
  assert.ok(!existsSync(avatarPath), "файл аватара удалён");

  assert.ok(await prisma.user.findUnique({ where: { id: userB.id } }), "B цел");
  assert.ok(await prisma.user.findUnique({ where: { id: userC.id } }), "C цел");
  assert.equal(
    await prisma.exchange.count({ where: { id: exchangeBC.id } }),
    1,
    "чужой обмен не задет"
  );
  assert.equal(
    await prisma.review.count({ where: { exchangeId: exchangeBC.id } }),
    1,
    "чужой отзыв не задет"
  );
  assert.ok(
    await prisma.collection.findUnique({ where: { id: collection.id } }),
    "коллекция каталога не задета"
  );

  // повторное удаление и удаление несуществующего — без ошибок
  await deleteAccount(userA.id);
  await deleteAccount(`нет-такого-${stamp}`);

  console.log("SMOKE OK: каскад удаления, файл аватара, чужие данные целы");
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
  rmSync(actsScratch, { recursive: true, force: true });
  rmSync(avatarPath, { force: true });
}

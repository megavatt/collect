// Смоук-тест публичного профиля на копии prisma/dev.db (данные пользователя не трогаются).
// Запуск: npx tsx --env-file=.env scripts/smoke-public-profile.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-public-profile.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-public-profile.db";

const { prisma } = await import("../src/lib/prisma");
const {
  decodeNicknameParam,
  findUserByNickname,
  getPublicProfileStats,
} = await import("../src/lib/public-profile");
const { parseProfileBody } = await import("../src/lib/profile-input");

try {
  const collection = await prisma.collection.findFirst({
    include: { items: { take: 2, orderBy: { position: "asc" } } },
  });
  assert.ok(collection && collection.items.length >= 1, "нужна коллекция с предметами");

  const stamp = Date.now();
  const userA = await prisma.user.create({
    data: {
      provider: "smoke",
      providerId: `a-${stamp}`,
      nickname: `Собиратель-${stamp}`,
      city: "Москва",
      publicProfile: true,
    },
  });
  const userB = await prisma.user.create({
    data: {
      provider: "smoke",
      providerId: `b-${stamp}`,
      nickname: `smoke-pub-b-${stamp}`,
      city: "Казань",
    },
  });

  // Поиск по никнейму: точный, регистронезависимый, отсутствующий
  const byExact = await findUserByNickname(userA.nickname!);
  assert.equal(byExact?.id, userA.id);
  const byCase = await findUserByNickname(userA.nickname!.toUpperCase());
  assert.equal(byCase?.id, userA.id, "поиск без учёта регистра");
  assert.equal(await findUserByNickname(`нет-такого-${stamp}`), null);

  // Кириллический ник в URL: params приходит в percent-encoding
  assert.equal(
    decodeNicknameParam(encodeURIComponent(userA.nickname!)),
    userA.nickname,
    "декодирование кириллического ника"
  );
  assert.equal(decodeNicknameParam("%E0%A4%A"), null, "битая последовательность");
  const byDecoded = await findUserByNickname(
    decodeNicknameParam(encodeURIComponent(userA.nickname!))!
  );
  assert.equal(byDecoded?.id, userA.id, "кириллический ник находится после декодирования");

  // Тумблер: по умолчанию выключен, парсится только явное true
  assert.equal(userB.publicProfile, false, "по умолчанию профиль закрыт");
  const base = { nickname: "smoke-x", city: "Москва" };
  const parsedDefault = parseProfileBody(base);
  assert.ok(parsedDefault.ok);
  assert.equal(parsedDefault.data.publicProfile, false);
  const parsedOn = parseProfileBody({ ...base, publicProfile: true });
  assert.ok(parsedOn.ok);
  assert.equal(parsedOn.data.publicProfile, true);
  const parsedBad = parseProfileBody({ ...base, publicProfile: "yes" });
  assert.ok(parsedBad.ok);
  assert.equal(parsedBad.data.publicProfile, false);

  // Два завершённых обмена (A отправитель и A получатель) + один pending
  const done1 = await prisma.exchange.create({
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
  await prisma.exchange.create({
    data: {
      collectionId: collection.id,
      fromUserId: userB.id,
      toUserId: userA.id,
      status: "accepted",
      acceptedAt: new Date(),
      fromConfirmedAt: new Date(),
      toConfirmedAt: new Date(),
      completedAt: new Date(),
    },
  });
  await prisma.exchange.create({
    data: {
      collectionId: collection.id,
      fromUserId: userA.id,
      toUserId: userB.id,
      status: "pending",
    },
  });

  // Отзывы в обе стороны
  await prisma.review.create({
    data: {
      exchangeId: done1.id,
      authorId: userB.id,
      targetId: userA.id,
      value: 1,
      text: "Отличный обмен",
    },
  });
  await prisma.review.create({
    data: {
      exchangeId: done1.id,
      authorId: userA.id,
      targetId: userB.id,
      value: -1,
      text: null,
    },
  });

  // Коллекция A: «Собираю», один предмет отмечен «Есть»
  await prisma.userCollection.create({
    data: {
      userId: userA.id,
      collectionId: collection.id,
      status: "collecting",
    },
  });
  await prisma.userItem.create({
    data: { userId: userA.id, itemId: collection.items[0].id, have: true },
  });

  const statsA = await getPublicProfileStats(userA.id);
  assert.equal(statsA.completedExchanges, 2, "считаются только завершённые, с обеих сторон");
  assert.deepEqual(statsA.rating, { plus: 1, neutral: 0, minus: 0 });
  assert.equal(statsA.reviews.length, 1);
  assert.equal(statsA.reviews[0].author.nickname, userB.nickname);
  assert.equal(statsA.reviews[0].collection.slug, collection.slug);
  assert.equal(statsA.collections.length, 1);
  assert.equal(statsA.collections[0].collected, 1);
  assert.equal(statsA.collections[0].status, "collecting");

  const statsB = await getPublicProfileStats(userB.id);
  assert.equal(statsB.completedExchanges, 2);
  assert.deepEqual(statsB.rating, { plus: 0, neutral: 0, minus: 1 });
  assert.equal(statsB.collections.length, 0);

  console.log("SMOKE OK: поиск по нику, тумблер, счётчик обменов, отзывы, коллекции");
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}
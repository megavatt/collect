// Смоук-тест записи отметок (applyItemMark) и статусов сбора (setTrackStatus):
// независимые флаги, удаление записи без флагов, авто-«Собираю», «Собрал» не перезатирается.
// Запуск: npx tsx --env-file=.env scripts/smoke-mark-api.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-mark-api.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-mark-api.db";

const { prisma } = await import("../src/lib/prisma");
const { applyItemMark, setTrackStatus } = await import("../src/lib/marks-write");

const stamp = Date.now();
const slug = `smoke-mark-api-${stamp}`;

try {
  const base = await prisma.collection.findFirst();
  assert.ok(base);
  const collection = await prisma.collection.create({
    data: {
      slug,
      title: "SMOKE mark api",
      chain: base.chain,
      description: "",
      coverImage: base.coverImage,
      startDate: new Date(),
      items: {
        create: Array.from({ length: 3 }, (_, i) => ({
          name: `Предмет ${i + 1}`,
          description: "",
          image: base.coverImage,
          position: i,
        })),
      },
    },
    include: { items: { orderBy: { position: "asc" } } },
  });
  const [it0, it1] = collection.items;
  const user = await prisma.user.create({
    data: { provider: "smoke", providerId: `smoke-mark-api-${stamp}` },
  });
  const item0 = { id: it0.id, collectionId: collection.id };

  // «Есть» не создаёт статус сбора
  let r = await applyItemMark(user.id, item0, "have", true);
  assert.deepEqual(r.flags, { have: true, trade: false, want: false });
  assert.equal(r.trackStatus, null);
  assert.equal(
    await prisma.userCollection.count({ where: { userId: user.id } }),
    0
  );

  // «Меняю» независимо включается и авто-включает «Собираю»
  r = await applyItemMark(user.id, item0, "trade", true);
  assert.deepEqual(r.flags, { have: true, trade: true, want: false });
  assert.equal(r.trackStatus, "collecting");

  // «Ищу» — все три флага независимы
  r = await applyItemMark(user.id, item0, "want", true);
  assert.deepEqual(r.flags, { have: true, trade: true, want: true });

  // Снятие одного флага не трогает остальные
  r = await applyItemMark(user.id, item0, "trade", false);
  assert.deepEqual(r.flags, { have: true, trade: false, want: true });

  // Все флаги сняты — запись удаляется, статус сбора остаётся
  await applyItemMark(user.id, item0, "have", false);
  r = await applyItemMark(user.id, item0, "want", false);
  assert.deepEqual(r.flags, { have: false, trade: false, want: false });
  assert.equal(
    await prisma.userItem.count({ where: { userId: user.id, itemId: it0.id } }),
    0
  );
  assert.equal(r.trackStatus, "collecting");

  // «Собрал» не перезатирается новой отметкой «Ищу»
  await setTrackStatus(user.id, collection.id, "completed");
  r = await applyItemMark(user.id, { id: it1.id, collectionId: collection.id }, "want", true);
  assert.equal(r.trackStatus, "completed");

  // «Не собираю» удаляет статус, но отметки предметов сохраняет
  const none = await setTrackStatus(user.id, collection.id, "none");
  assert.equal(none.status, null);
  assert.equal(
    await prisma.userItem.count({ where: { userId: user.id, itemId: it1.id } }),
    1
  );

  // После явного «Не собираю» новая «Меняю» снова включает «Собираю»
  r = await applyItemMark(user.id, item0, "trade", true);
  assert.equal(r.trackStatus, "collecting");

  // Повторное включение того же флага идемпотентно
  r = await applyItemMark(user.id, item0, "trade", true);
  assert.deepEqual(r.flags, { have: false, trade: true, want: false });

  await prisma.collection.delete({ where: { id: collection.id } });
  await prisma.user.delete({ where: { id: user.id } });

  console.log(
    "SMOKE OK: независимые флаги, запись без флагов удаляется, авто-«Собираю» только в пустой статус, «Собрал» не перезатирается, «Не собираю» сохраняет отметки"
  );
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}

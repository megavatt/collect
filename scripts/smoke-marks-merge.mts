// Смоук-тест слияния локальных отметок при входе (mergeLocalMarks):
// профильные отметки важнее, legacy-строки, мусорные id, лимиты, идемпотентность.
// Запуск: npx tsx --env-file=.env scripts/smoke-marks-merge.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-marks-merge.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-marks-merge.db";

const { prisma } = await import("../src/lib/prisma");
const { mergeLocalMarks } = await import("../src/lib/marks-write");

const stamp = Date.now();
const prefix = `smoke-merge-${stamp}`;

try {
  const base = await prisma.collection.findFirst();
  assert.ok(base);
  const mkCollection = (suffix: string, itemCount: number) =>
    prisma.collection.create({
      data: {
        slug: `${prefix}-${suffix}`,
        title: `SMOKE merge ${suffix}`,
        chain: base.chain,
        description: "",
        coverImage: base.coverImage,
        startDate: new Date(),
        items: {
          create: Array.from({ length: itemCount }, (_, i) => ({
            name: `Предмет ${i + 1}`,
            description: "",
            image: base.coverImage,
            position: i,
          })),
        },
      },
      include: { items: { orderBy: { position: "asc" } } },
    });
  const collA = await mkCollection("a", 3);
  const collB = await mkCollection("b", 1);
  const [a1, a2, a3] = collA.items;
  const b1 = collB.items[0];

  const user = await prisma.user.create({
    data: { provider: "smoke", providerId: `${prefix}-u` },
  });
  // Профиль: a1 только «Меняю», статус A — «Собрал»
  await prisma.userItem.create({
    data: { userId: user.id, itemId: a1.id, trade: true },
  });
  await prisma.userCollection.create({
    data: { userId: user.id, collectionId: collA.id, status: "completed" },
  });

  const payload = {
    [collA.id]: {
      status: "collecting",
      items: {
        [a1.id]: { have: true, want: true }, // конфликт — профиль важнее
        [a2.id]: "trade", // legacy v1: trade → have+trade
        [a3.id]: { want: true },
        "bogus-item": { have: true }, // несуществующий предмет
        [b1.id]: { have: true }, // предмет другой коллекции — пропуск
      },
    },
    [collB.id]: { items: { [b1.id]: { have: true } } },
    "bogus-collection": { status: "collecting", items: {} },
    "junk-entry": null,
  };
  assert.deepEqual(await mergeLocalMarks(user.id, payload), { ok: true });

  const marks = await prisma.userItem.findMany({ where: { userId: user.id } });
  const byItem = new Map(marks.map((m) => [m.itemId, m]));
  assert.equal(marks.length, 4); // a1 (профильная) + a2 + a3 + b1
  // a1 не тронут (профиль важнее)
  assert.equal(byItem.get(a1.id)?.trade, true);
  assert.equal(byItem.get(a1.id)?.have, false);
  assert.equal(byItem.get(a1.id)?.want, false);
  // a2 legacy trade → have+trade
  assert.equal(byItem.get(a2.id)?.have, true);
  assert.equal(byItem.get(a2.id)?.trade, true);
  // a3 заполнен
  assert.equal(byItem.get(a3.id)?.want, true);
  // b1 создан в своей коллекции
  assert.equal(byItem.get(b1.id)?.have, true);
  // Статус A остался «Собрал», у B статуса нет
  const tracks = await prisma.userCollection.findMany({ where: { userId: user.id } });
  assert.equal(tracks.length, 1);
  assert.equal(tracks[0].status, "completed");

  // Повторное слияние ничего не меняет
  assert.deepEqual(await mergeLocalMarks(user.id, payload), { ok: true });
  assert.equal(
    await prisma.userItem.count({ where: { userId: user.id } }),
    4
  );

  // Локальный статус заполняет пустой (коллекция B)
  assert.deepEqual(
    await mergeLocalMarks(user.id, { [collB.id]: { status: "collecting" } }),
    { ok: true }
  );
  const trackB = await prisma.userCollection.findUnique({
    where: { userId_collectionId: { userId: user.id, collectionId: collB.id } },
  });
  assert.equal(trackB?.status, "collecting");

  // Некорректные данные
  for (const bad of [null, undefined, [], "str", 42]) {
    assert.deepEqual(await mergeLocalMarks(user.id, bad), {
      ok: false,
      error: "Некорректные данные",
    });
  }
  // Пустые/мусорные записи — ok без записей
  assert.deepEqual(await mergeLocalMarks(user.id, {}), { ok: true });
  assert.deepEqual(
    await mergeLocalMarks(user.id, { x: { items: { y: "bogus" } } }),
    { ok: true }
  );

  // Лимиты: >500 коллекций и >5000 предметов
  const manyCollections: Record<string, unknown> = {};
  for (let i = 0; i <= 500; i++) manyCollections[`c${i}`] = { status: "collecting" };
  assert.deepEqual(await mergeLocalMarks(user.id, manyCollections), {
    ok: false,
    error: "Слишком много данных",
  });
  const manyItems: Record<string, unknown> = {};
  for (let i = 0; i <= 5000; i++) manyItems[`i${i}`] = { have: true };
  assert.deepEqual(
    await mergeLocalMarks(user.id, { [collA.id]: { items: manyItems } }),
    { ok: false, error: "Слишком много данных" }
  );

  await prisma.collection.deleteMany({ where: { slug: { startsWith: prefix } } });
  await prisma.user.delete({ where: { id: user.id } });

  console.log(
    "SMOKE OK: слияние — профиль важнее, legacy trade→have+trade, мусор пропускается, статусы не перезатираются, лимиты и идемпотентность"
  );
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}

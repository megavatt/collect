// Смоук-тест обратного подбора (getDemandForMyItems) на копии prisma/dev.db
// (данные пользователя не трогаются).
// Запуск: npx tsx --env-file=.env scripts/smoke-demand-hint.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-demand-hint.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-demand-hint.db";

const { prisma } = await import("../src/lib/prisma");
const { getDemandForMyItems } = await import("../src/lib/exchanges");

try {
  // Две коллекции без отметок реальных пользователей
  const candidates = await prisma.collection.findMany({
    where: { NOT: { items: { some: { marks: { some: {} } } } } },
    include: {
      items: { take: 4, orderBy: { position: "asc" } },
      _count: { select: { items: true } },
    },
  });
  const main = candidates.find((c) => c._count.items >= 4);
  const extra = candidates.find(
    (c) => c.id !== main?.id && c._count.items >= 1
  );
  assert.ok(main && extra, "нужны коллекции с 4 и 1 предметами без отметок");
  const [i0, i1, i2, i3] = main.items;
  const j0 = extra.items[0];

  const stamp = Date.now();
  const mkUser = (tag: string) =>
    prisma.user.create({
      data: {
        provider: "smoke",
        providerId: `${tag}-${stamp}`,
        nickname: `smoke-demand-${tag}-${stamp}`,
        city: "Москва",
      },
    });
  const [userA, userB, userC] = await Promise.all([
    mkUser("a"),
    mkUser("b"),
    mkUser("c"),
  ]);

  // A: «Есть» i0,i1,i3; i2 «Есть»+«Меняю» (уже на обмене); сам ищет i1.
  // B ищет i0,i1,i2,i3; C ищет i0 и j0. A «Есть» j0 во второй коллекции.
  await prisma.userItem.createMany({
    data: [
      { userId: userA.id, itemId: i0.id, have: true },
      { userId: userA.id, itemId: i1.id, have: true, want: true },
      { userId: userA.id, itemId: i2.id, have: true, trade: true },
      { userId: userA.id, itemId: i3.id, have: true },
      { userId: userA.id, itemId: j0.id, have: true },
      { userId: userB.id, itemId: i0.id, want: true },
      { userId: userB.id, itemId: i1.id, want: true },
      { userId: userB.id, itemId: i2.id, want: true },
      { userId: userB.id, itemId: i3.id, want: true },
      { userId: userC.id, itemId: i0.id, want: true },
      { userId: userC.id, itemId: j0.id, want: true },
    ],
  });

  // По коллекции: i2 исключён («Меняю» уже стоит), свои «Ищу» не в счёт,
  // сортировка по числу ищущих, при равенстве — по position
  const one = await getDemandForMyItems(userA.id, main.id);
  assert.equal(one.length, 1);
  assert.equal(one[0].collection.id, main.id);
  assert.deepEqual(
    one[0].items.map((i) => i.id),
    [i0.id, i1.id, i3.id]
  );
  assert.deepEqual([...one[0].items[0].seekerIds].sort(), [userB.id, userC.id].sort());
  assert.deepEqual(one[0].items[1].seekerIds, [userB.id]);
  assert.equal(one[0].seekers, 2);

  // Без фильтра — агрегация по коллекциям, с большим спросом выше
  const all = await getDemandForMyItems(userA.id);
  assert.deepEqual(
    all.map((d) => d.collection.id),
    [main.id, extra.id]
  );
  assert.equal(all[1].items[0].id, j0.id);
  assert.equal(all[1].seekers, 1);

  // У ищущего без «Есть» подсказки нет
  assert.deepEqual(await getDemandForMyItems(userB.id), []);

  // Отметил «Меняю» — предмет уходит из подсказки
  await prisma.userItem.update({
    where: { userId_itemId: { userId: userA.id, itemId: i0.id } },
    data: { trade: true },
  });
  const after = await getDemandForMyItems(userA.id, main.id);
  assert.deepEqual(
    after[0].items.map((i) => i.id),
    [i1.id, i3.id]
  );
  assert.equal(after[0].seekers, 1);

  // Всё отмечено — подсказки нет
  await prisma.userItem.updateMany({
    where: { userId: userA.id, itemId: { in: [i1.id, i3.id] } },
    data: { trade: true },
  });
  assert.deepEqual(await getDemandForMyItems(userA.id, main.id), []);

  console.log("SMOKE OK: обратный подбор, исключение «Меняю»/своих отметок, сортировка, агрегация, live-исчезновение");
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}
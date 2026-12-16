// Смоук-тест независимых отметок предмета (have/trade/want) на копии
// prisma/dev.db (данные пользователя не трогаются).
// Запуск: npx tsx --env-file=.env scripts/smoke-mark-flags.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-mark-flags.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-mark-flags.db";

const { prisma } = await import("../src/lib/prisma");
const { encryptContact } = await import("../src/lib/crypto");
const { toItemFlags, countCollected } = await import("../src/lib/marks");
const {
  getCollectionCollectState,
  getProgressMap,
  getMyCollections,
  getRareItemIds,
} = await import("../src/lib/collect");
const { getPartners, getMyMarkCounts } = await import("../src/lib/exchanges");

const stamp = Date.now();
const userPrefix = `smoke-flags-${stamp}-u`;
const slugPrefix = `smoke-flags-${stamp}-`;

try {
  // toItemFlags: legacy-строки и объект флагов
  assert.deepEqual(toItemFlags("trade"), { have: true, trade: true });
  assert.deepEqual(toItemFlags("have"), { have: true });
  assert.deepEqual(toItemFlags("want"), { want: true });
  assert.deepEqual(toItemFlags({ have: true, want: true }), {
    have: true,
    want: true,
  });
  assert.equal(toItemFlags({}), null);
  assert.equal(toItemFlags("bogus"), null);
  assert.equal(toItemFlags(null), null);

  // countCollected: только «Есть», «Меняю» без владения не считается
  assert.equal(
    countCollected({
      a: { have: true, trade: true },
      b: { trade: true },
      c: { have: true },
      d: { want: true },
    }),
    2
  );

  const base = await prisma.collection.findFirst();
  assert.ok(base, "нужна хотя бы одна коллекция в базе");
  const collection = await prisma.collection.create({
    data: {
      slug: `${slugPrefix}main`,
      title: "SMOKE mark flags",
      chain: base.chain,
      description: "",
      coverImage: base.coverImage,
      startDate: new Date(),
      items: {
        create: Array.from({ length: 12 }, (_, i) => ({
          name: `Предмет ${i + 1}`,
          description: "",
          image: base.coverImage,
          position: i,
        })),
      },
    },
    include: { items: { orderBy: { position: "asc" } } },
  });
  const items = collection.items;

  const users: { id: string }[] = [];
  for (let i = 0; i < 12; i++) {
    users.push(
      await prisma.user.create({
        data: { provider: "smoke", providerId: `${userPrefix}${i}` },
      })
    );
  }
  const observer = await prisma.user.create({
    data: {
      provider: "smoke",
      providerId: `${userPrefix}obs`,
      nickname: `smoke-flags-obs-${stamp}`,
      city: "Москва",
      contactEnc: encryptContact("@smoke_flags"),
    },
  });
  const partner = await prisma.user.create({
    data: {
      provider: "smoke",
      providerId: `${userPrefix}partner`,
      nickname: `smoke-flags-partner-${stamp}`,
      city: "Москва",
      contactEnc: encryptContact("@smoke_flags_partner"),
    },
  });

  // Наблюдатель: все сочетания флагов
  await prisma.userItem.createMany({
    data: [
      { userId: observer.id, itemId: items[0].id, have: true, trade: true, want: true },
      { userId: observer.id, itemId: items[1].id, trade: true },
      { userId: observer.id, itemId: items[2].id, have: true },
      { userId: observer.id, itemId: items[3].id, want: true },
    ],
  });
  await prisma.userCollection.create({
    data: { userId: observer.id, collectionId: collection.id, status: "collecting" },
  });

  const state = await getCollectionCollectState(observer.id, collection.id);
  assert.deepEqual(state.marks[items[0].id], { have: true, trade: true, want: true });
  assert.deepEqual(state.marks[items[1].id], { trade: true });
  assert.deepEqual(state.marks[items[2].id], { have: true });
  assert.deepEqual(state.marks[items[3].id], { want: true });

  // «Собрано» = только «Есть» (2 из 4 отмеченных, trade-only не считается)
  const progress = await getProgressMap(observer.id);
  assert.equal(progress[collection.id].collected, 2);
  const my = await getMyCollections(observer.id);
  assert.equal(my.find((c) => c.slug === collection.slug)?.collected, 2);

  // Счётчики «Ищу»/«Меняю»: один предмет может быть в обоих
  assert.deepEqual(await getMyMarkCounts(observer.id, collection.id), {
    want: 2,
    trade: 2,
  });

  // Партнёр: ищет то, что наблюдатель меняет, и меняет то, что он ищет;
  // предмет partner с обоими флагами попадает в оба списка
  await prisma.userItem.createMany({
    data: [
      { userId: partner.id, itemId: items[1].id, want: true },
      { userId: partner.id, itemId: items[3].id, trade: true },
      { userId: partner.id, itemId: items[0].id, want: true, trade: true },
    ],
  });
  const partners = await getPartners(observer.id, collection.id);
  const p = partners.find((x) => x.user.id === partner.id);
  assert.ok(p, "партнёр в подборе");
  assert.deepEqual([...p.wants.map((w) => w.id)].sort(), [items[0].id, items[1].id].sort());
  assert.deepEqual([...p.trades.map((t) => t.id)].sort(), [items[0].id, items[3].id].sort());
  assert.equal(p.match.give, 2);
  assert.equal(p.match.get, 2);
  assert.deepEqual([...p.match.wantIds].sort(), [items[0].id, items[1].id].sort());
  assert.deepEqual([...p.match.tradeIds].sort(), [items[0].id, items[3].id].sort());

  // Редкость: trade-only считается предложением (индекс 6/(1+1)=3),
  // без предложения индекс 6; «Есть» у 6 пользователей гасит редкость
  const range = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);
  for (const i of range(0, 5)) {
    await prisma.userItem.createMany({
      data: [
        { userId: users[i].id, itemId: items[4].id, want: true },
        { userId: users[i].id, itemId: items[5].id, want: true },
        { userId: users[i].id, itemId: items[6].id, want: true },
      ],
    });
  }
  await prisma.userItem.create({
    data: { userId: observer.id, itemId: items[4].id, trade: true },
  });
  for (const i of range(6, 11)) {
    await prisma.userItem.create({
      data: { userId: users[i].id, itemId: items[6].id, have: true },
    });
  }
  const rare = await getRareItemIds(collection.id, items.length);
  assert.deepEqual(rare, [items[5].id, items[4].id]);

  await prisma.collection.deleteMany({
    where: { slug: { startsWith: slugPrefix } },
  });
  await prisma.user.deleteMany({
    where: { providerId: { startsWith: userPrefix } },
  });

  console.log(
    "SMOKE OK: независимые флаги, «Собрано» только по «Есть», trade-only в предложении и редкости, предмет в обоих списках обмена"
  );
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}
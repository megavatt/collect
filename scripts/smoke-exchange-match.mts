// Смоук-тест матчинга обменов на копии prisma/dev.db (данные пользователя не трогаются).
// Запуск: npx tsx --env-file=.env scripts/smoke-exchange-match.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-exchange-match.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-exchange-match.db";

const { prisma } = await import("../src/lib/prisma");
const { encryptContact } = await import("../src/lib/crypto");
const { getPartners, getExchangeCards, getMyMarkCounts } = await import(
  "../src/lib/exchanges"
);

try {
  // Коллекция без отметок реальных пользователей, чтобы порядок подбора
  // зависел только от смоук-данных
  const candidates = await prisma.collection.findMany({
    where: { NOT: { items: { some: { marks: { some: {} } } } } },
    include: {
      items: { take: 4, orderBy: { position: "asc" } },
      _count: { select: { items: true } },
    },
  });
  const collection = candidates.find((c) => c._count.items >= 4);
  assert.ok(collection, "нужна коллекция с 4 предметами без отметок");
  const [i0, i1, i2, i3] = collection.items;

  const stamp = Date.now();
  const mkUser = (tag: string) =>
    prisma.user.create({
      data: {
        provider: "smoke",
        providerId: `${tag}-${stamp}`,
        nickname: `smoke-${tag}-${stamp}`,
        city: "Москва",
        contactEnc: encryptContact(`@smoke_${tag}`),
        delivery: true,
        deliveryServices: "pochta",
      },
    });
  const [userA, userB, userC, userD] = await Promise.all([
    mkUser("a"),
    mkUser("b"),
    mkUser("c"),
    mkUser("d"),
  ]);

  // B: ищет i0,i3; меняет i2. C: ищет i0,i1; меняет i2. D: ищет i2.
  // A (наблюдатель): меняет i0,i1; ищет i2; i3 просто «Есть».
  await prisma.userItem.createMany({
    data: [
      { userId: userB.id, itemId: i0.id, status: "want" },
      { userId: userB.id, itemId: i3.id, status: "want" },
      { userId: userB.id, itemId: i2.id, status: "trade" },
      { userId: userC.id, itemId: i0.id, status: "want" },
      { userId: userC.id, itemId: i1.id, status: "want" },
      { userId: userC.id, itemId: i2.id, status: "trade" },
      { userId: userD.id, itemId: i2.id, status: "want" },
      { userId: userA.id, itemId: i0.id, status: "trade" },
      { userId: userA.id, itemId: i1.id, status: "trade" },
      { userId: userA.id, itemId: i2.id, status: "want" },
      { userId: userA.id, itemId: i3.id, status: "have" },
    ],
  });

  const partners = await getPartners(userA.id, collection.id);
  const b = partners.find((p) => p.user.id === userB.id);
  const c = partners.find((p) => p.user.id === userC.id);
  const d = partners.find((p) => p.user.id === userD.id);
  assert.ok(b && c && d, "все партнёры в подборе");

  // give = его «Ищет» ∩ моё «Меняю»; get = его «Меняет» ∩ моё «Ищу»;
  // «Есть» (i3 у A) предложением не считается
  assert.deepEqual(b.match, {
    give: 1,
    get: 1,
    wantIds: [i0.id],
    tradeIds: [i2.id],
  });
  assert.equal(c.match.give, 2);
  assert.equal(c.match.get, 1);
  assert.deepEqual([...c.match.wantIds].sort(), [i0.id, i1.id].sort());
  assert.deepEqual(c.match.tradeIds, [i2.id]);
  assert.deepEqual(d.match, { give: 0, get: 0, wantIds: [], tradeIds: [] });

  // Сортировка: больше совпадений — выше
  assert.equal(partners[0].user.id, userC.id, "партнёр с 3 совпадениями первый");
  assert.ok(
    partners.indexOf(c) < partners.indexOf(b) &&
      partners.indexOf(b) < partners.indexOf(d),
    "порядок по числу совпадений"
  );

  // Счётчики моих отметок для подсказки
  assert.deepEqual(await getMyMarkCounts(userA.id, collection.id), {
    want: 1,
    trade: 2,
  });
  assert.deepEqual(await getMyMarkCounts(userD.id, collection.id), {
    want: 1,
    trade: 0,
  });

  // Входящие/исходящие: совпадения считаются от отметок наблюдателя
  const exchange = await prisma.exchange.create({
    data: {
      collectionId: collection.id,
      fromUserId: userA.id,
      toUserId: userB.id,
      status: "pending",
    },
  });
  const incoming = await getExchangeCards(userB.id, "incoming");
  const card = incoming.find((x) => x.id === exchange.id);
  assert.ok(card, "предложение во входящих");
  // A ищет i2, меняет i0,i1; B ищет i0,i3, меняет i2
  assert.deepEqual(card.match, {
    give: 1,
    get: 1,
    wantIds: [i2.id],
    tradeIds: [i0.id],
  });
  const outgoing = await getExchangeCards(userA.id, "outgoing");
  const outCard = outgoing.find((x) => x.id === exchange.id);
  assert.ok(outCard, "предложение в исходящих");
  assert.deepEqual(outCard.match, {
    give: 1,
    get: 1,
    wantIds: [i0.id],
    tradeIds: [i2.id],
  });

  console.log("SMOKE OK: матчинг подбора, сортировка, «Есть» не в счёт, входящие/исходящие");
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}
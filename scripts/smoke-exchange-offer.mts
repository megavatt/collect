// Смоук-тест сообщения и снимка предложения обмена на копии prisma/dev.db
// (данные пользователя не трогаются).
// Запуск: npx tsx --env-file=.env scripts/smoke-exchange-offer.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-exchange-offer.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-exchange-offer.db";

const { prisma } = await import("../src/lib/prisma");
const { encryptContact } = await import("../src/lib/crypto");
const { computeOfferSnapshot, getExchangeCards } = await import(
  "../src/lib/exchanges"
);

try {
  const candidates = await prisma.collection.findMany({
    where: { NOT: { items: { some: { marks: { some: {} } } } } },
    include: {
      items: { take: 3, orderBy: { position: "asc" } },
      _count: { select: { items: true } },
    },
  });
  const usable = candidates.filter((c) => c._count.items >= 3);
  assert.ok(usable.length >= 2, "нужны 2 коллекции с 3+ предметами без отметок");
  const [col1, col2] = usable;
  const [item1, item2, item3] = col1.items;

  const stamp = Date.now();
  const mkUser = (tag: string) =>
    prisma.user.create({
      data: {
        provider: "smoke",
        providerId: `offer-${tag}-${stamp}`,
        nickname: `offer-${tag}-${stamp}`,
        city: "Москва",
        contactEnc: encryptContact(`@smoke_offer_${tag}`),
      },
    });
  const [userA, userB] = await Promise.all([mkUser("a"), mkUser("b")]);

  // A отдаёт item1 (B ищет) и item3 (B не ищет — не попадает в снимок),
  // A хочет item2 (B меняет)
  await prisma.userItem.createMany({
    data: [
      { userId: userA.id, itemId: item1.id, trade: true },
      { userId: userA.id, itemId: item3.id, trade: true },
      { userId: userA.id, itemId: item2.id, want: true },
      { userId: userB.id, itemId: item1.id, want: true },
      { userId: userB.id, itemId: item2.id, trade: true },
    ],
  });

  const snapshot = await computeOfferSnapshot(userA.id, userB.id, col1.id);
  assert.deepEqual(snapshot.give, [item1.id], "отдаю: только пересечение с «Ищу» получателя");
  assert.deepEqual(snapshot.get, [item2.id], "хочу получить: пересечение с «Меняю» получателя");

  const message = "Меняю акулу на лису, отправлю СДЭКом";
  const exchange = await prisma.exchange.create({
    data: {
      collectionId: col1.id,
      fromUserId: userA.id,
      toUserId: userB.id,
      status: "pending",
      message,
      offerGive: JSON.stringify(snapshot.give),
      offerGet: JSON.stringify(snapshot.get),
    },
  });

  const incoming = await getExchangeCards(userB.id, "incoming");
  const cardB = incoming.find((c) => c.id === exchange.id);
  assert.ok(cardB, "входящее предложение видно получателю");
  assert.equal(cardB.message, message);
  assert.deepEqual(cardB.offerGive.map((i) => i.id), [item1.id]);
  assert.deepEqual(cardB.offerGet.map((i) => i.id), [item2.id]);
  assert.equal(cardB.offerGive[0].name, item1.name);

  const outgoing = await getExchangeCards(userA.id, "outgoing");
  const cardA = outgoing.find((c) => c.id === exchange.id);
  assert.ok(cardA, "исходящее предложение видно отправителю");
  assert.equal(cardA.message, message);
  assert.deepEqual(cardA.offerGive.map((i) => i.id), [item1.id]);

  // Снимок не меняется, когда отметки изменились после отправки:
  // отправитель снял «Меняю» с item1 — живые отметки обновляются, снимок нет
  await prisma.userItem.deleteMany({
    where: { userId: userA.id, itemId: item1.id },
  });
  const after = await getExchangeCards(userB.id, "incoming");
  const cardAfter = after.find((c) => c.id === exchange.id)!;
  assert.deepEqual(
    cardAfter.offerGive.map((i) => i.id),
    [item1.id],
    "снимок предложения сохраняет предмет после снятия отметки"
  );
  assert.equal(
    cardAfter.trades.some((i) => i.id === item1.id),
    false,
    "живые отметки при этом обновились"
  );

  // Битый JSON и пустые поля не роняют карточку
  const broken = await prisma.exchange.create({
    data: {
      collectionId: col2.id,
      fromUserId: userA.id,
      toUserId: userB.id,
      status: "pending",
      offerGive: "не json",
      offerGet: null,
      message: null,
    },
  });
  const brokenCards = await getExchangeCards(userB.id, "incoming");
  const brokenCard = brokenCards.find((c) => c.id === broken.id);
  assert.ok(brokenCard);
  assert.deepEqual(brokenCard.offerGive, []);
  assert.deepEqual(brokenCard.offerGet, []);
  assert.equal(brokenCard.message, null);

  console.log(
    "SMOKE OK: сообщение и снимок предложения — создание, показ, неизменность, битый JSON"
  );
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}
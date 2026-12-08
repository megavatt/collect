// Смоук-тест обменов/отзывов на копии prisma/dev.db (данные пользователя не трогаются).
// Запуск: npx tsx --env-file=.env scripts/smoke-reviews.ts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-reviews.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-reviews.db";

const { prisma } = await import("../src/lib/prisma");
const { encryptContact } = await import("../src/lib/crypto");
const {
  getPartners,
  getExchangeCards,
  getArchivedExchanges,
  findOpenExchangeBetween,
} = await import("../src/lib/exchanges");
const { getRatingCounts, parseReviewInput } = await import("../src/lib/reviews");

try {
  const collection = await prisma.collection.findFirst({
    include: { items: { take: 2, orderBy: { position: "asc" } } },
  });
  assert.ok(collection && collection.items.length >= 2, "нужна коллекция с 2 предметами");

  const stamp = Date.now();
  const userA = await prisma.user.create({
    data: {
      provider: "smoke",
      providerId: `a-${stamp}`,
      nickname: `smoke-a-${stamp}`,
      city: "Москва",
      contactEnc: encryptContact("@smoke_a"),
      delivery: true,
      deliveryServices: "pochta,cdek",
    },
  });
  const userB = await prisma.user.create({
    data: {
      provider: "smoke",
      providerId: `b-${stamp}`,
      nickname: `smoke-b-${stamp}`,
      city: "Казань",
      contactEnc: encryptContact("@smoke_b"),
      delivery: false,
      deliveryServices: null,
    },
  });

  await prisma.userItem.createMany({
    data: [
      { userId: userB.id, itemId: collection.items[0].id, status: "want" },
      { userId: userB.id, itemId: collection.items[1].id, status: "trade" },
    ],
  });

  // Подбор: доставки и рейтинг в данных партнёра
  const partners = await getPartners(userA.id, collection.id);
  const partnerB = partners.find((p) => p.user.id === userB.id);
  assert.ok(partnerB, "партнёр B найден в подборе");
  assert.deepEqual(partnerB.user.deliveryServices, []);
  assert.deepEqual(partnerB.user.rating, { plus: 0, neutral: 0, minus: 0 });
  const partnersSelf = await getPartners(userB.id, collection.id);
  assert.ok(!partnersSelf.some((p) => p.user.id === userB.id), "сам себя не видим");

  // Принятый обмен виден во входящих/исходящих
  const exchange = await prisma.exchange.create({
    data: {
      collectionId: collection.id,
      fromUserId: userA.id,
      toUserId: userB.id,
      status: "accepted",
      acceptedAt: new Date(),
    },
  });
  let incoming = await getExchangeCards(userB.id, "incoming");
  let card = incoming.find((c) => c.id === exchange.id);
  assert.ok(card, "принятый обмен во входящих");
  assert.equal(card.myConfirmed, false);
  assert.equal(card.contact, "@smoke_a");

  // Первое подтверждение: обмен ещё не в архиве
  await prisma.exchange.update({
    where: { id: exchange.id },
    data: { fromConfirmedAt: new Date() },
  });
  incoming = await getExchangeCards(userB.id, "incoming");
  card = incoming.find((c) => c.id === exchange.id);
  assert.ok(card, "после одного подтверждения обмен ещё активен");
  assert.equal(card.partnerConfirmed, true);
  assert.equal(card.myConfirmed, false);
  let archive = await getArchivedExchanges(userA.id);
  assert.ok(!archive.some((a) => a.id === exchange.id), "рано в архив");

  // Второе подтверждение + completedAt: сразу архив, контакт закрыт
  await prisma.exchange.update({
    where: { id: exchange.id },
    data: { toConfirmedAt: new Date(), completedAt: new Date() },
  });
  incoming = await getExchangeCards(userB.id, "incoming");
  assert.ok(!incoming.some((c) => c.id === exchange.id), "завершённый обмен ушёл из входящих");
  archive = await getArchivedExchanges(userA.id);
  const archived = archive.find((a) => a.id === exchange.id);
  assert.ok(archived, "завершённый обмен в архиве");
  assert.equal(archived.completed, true);
  assert.equal(archived.myConfirmed, true);
  assert.equal(archived.partnerConfirmed, true);
  assert.equal(archived.myReview, null);
  assert.ok(
    !(await findOpenExchangeBetween(userA.id, userB.id, collection.id)),
    "после завершения пара снова может предложить обмен"
  );

  // Отзывы: счётчики и редактирование
  assert.equal(parseReviewInput({ value: 2 }).ok, false);
  assert.equal(parseReviewInput({ value: 1, text: "x".repeat(501) }).ok, false);
  assert.equal(parseReviewInput({ value: 0, text: "  " }).ok, true);
  await prisma.review.create({
    data: {
      exchangeId: exchange.id,
      authorId: userA.id,
      targetId: userB.id,
      value: 1,
      text: "Всё отлично",
    },
  });
  await prisma.review.create({
    data: {
      exchangeId: exchange.id,
      authorId: userB.id,
      targetId: userA.id,
      value: 0,
      text: null,
    },
  });
  let counts = await getRatingCounts([userA.id, userB.id]);
  assert.deepEqual(counts.get(userB.id), { plus: 1, neutral: 0, minus: 0 });
  assert.deepEqual(counts.get(userA.id), { plus: 0, neutral: 1, minus: 0 });
  await prisma.review.update({
    where: {
      exchangeId_authorId: { exchangeId: exchange.id, authorId: userA.id },
    },
    data: { value: -1, text: "Передумал" },
  });
  counts = await getRatingCounts([userB.id]);
  assert.deepEqual(counts.get(userB.id), { plus: 0, neutral: 0, minus: 1 });
  const partnersAfter = await getPartners(userA.id, collection.id);
  assert.deepEqual(
    partnersAfter.find((p) => p.user.id === userB.id)?.user.rating,
    { plus: 0, neutral: 0, minus: 1 },
    "рейтинг виден в подборе"
  );
  const archiveAfter = await getArchivedExchanges(userA.id);
  assert.deepEqual(
    archiveAfter.find((a) => a.id === exchange.id)?.myReview,
    { value: -1, text: "Передумал" },
    "мой отзыв виден в архиве"
  );

  // Просроченный обмен (4 дня) — в архиве без completed
  const old = await prisma.exchange.create({
    data: {
      collectionId: collection.id,
      fromUserId: userB.id,
      toUserId: userA.id,
      status: "accepted",
      acceptedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
    },
  });
  const oldArchive = await getArchivedExchanges(userA.id);
  const oldRow = oldArchive.find((a) => a.id === old.id);
  assert.ok(oldRow, "просроченный обмен в архиве");
  assert.equal(oldRow.completed, false);
  assert.equal(oldRow.myConfirmed, false);

  console.log("SMOKE OK: подбор/доставки, подтверждения, архив, отзывы, рейтинг");
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}
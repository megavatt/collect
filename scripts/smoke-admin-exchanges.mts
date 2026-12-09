// Смоук-тест дашборда обменов /admin/exchanges на копии prisma/dev.db
// (данные пользователя не трогаются).
// Запуск: npx tsx --env-file=.env scripts/smoke-admin-exchanges.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-admin-exchanges.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-admin-exchanges.db";

const { prisma } = await import("../src/lib/prisma");
const { default: AdminExchangesPage } = await import(
  "../src/app/admin/exchanges/page"
);
const { CONTACT_WINDOW_MS } = await import("../src/lib/exchanges");

interface Row {
  id: string;
  state: string;
  fromNickname: string;
  toNickname: string;
  collectionTitle: string;
  contactUntil: string | null;
  completedAt: string | null;
  declinedAt: string | null;
  fromConfirmed: boolean;
  toConfirmed: boolean;
  fromReview: { value: number; text: string | null; createdAt: string } | null;
  toReview: { value: number; text: string | null; createdAt: string } | null;
}

try {
  const collection = await prisma.collection.findFirst();
  assert.ok(collection, "нужна хотя бы одна коллекция");

  const stamp = Date.now();
  const userA = await prisma.user.create({
    data: {
      provider: "smoke",
      providerId: `adm-a-${stamp}`,
      nickname: `adm-a-${stamp}`,
      city: "Москва",
    },
  });
  const userB = await prisma.user.create({
    data: {
      provider: "smoke",
      providerId: `adm-b-${stamp}`,
      nickname: `adm-b-${stamp}`,
      city: "Казань",
    },
  });

  const base = { collectionId: collection.id, fromUserId: userA.id, toUserId: userB.id };
  const now = Date.now();
  const pending = await prisma.exchange.create({ data: { ...base, status: "pending" } });
  const declined = await prisma.exchange.create({ data: { ...base, status: "declined" } });
  const active = await prisma.exchange.create({
    data: { ...base, status: "accepted", acceptedAt: new Date(now - 60 * 60 * 1000) },
  });
  const expired = await prisma.exchange.create({
    data: { ...base, status: "accepted", acceptedAt: new Date(now - 4 * 24 * 60 * 60 * 1000) },
  });
  const completed = await prisma.exchange.create({
    data: {
      ...base,
      status: "accepted",
      acceptedAt: new Date(now - 2 * 24 * 60 * 60 * 1000),
      fromConfirmedAt: new Date(now - 60 * 60 * 1000),
      toConfirmedAt: new Date(now - 30 * 60 * 1000),
      completedAt: new Date(now - 30 * 60 * 1000),
    },
  });
  await prisma.review.create({
    data: {
      exchangeId: completed.id,
      authorId: userA.id,
      targetId: userB.id,
      value: 1,
      text: "Всё отлично",
    },
  });

  const element = (await AdminExchangesPage()) as unknown as {
    props: { rows: Row[] };
  };
  const rows = element.props.rows;
  const byId = new Map(rows.map((r) => [r.id, r]));

  assert.equal(byId.get(pending.id)?.state, "pending");
  assert.equal(byId.get(declined.id)?.state, "declined");
  assert.ok(byId.get(declined.id)?.declinedAt, "дата отклонения передана");
  assert.equal(byId.get(active.id)?.state, "active");
  assert.equal(byId.get(expired.id)?.state, "expired");
  assert.equal(byId.get(completed.id)?.state, "completed");

  const activeRow = byId.get(active.id)!;
  assert.ok(activeRow.contactUntil);
  assert.equal(
    new Date(activeRow.contactUntil).getTime(),
    now - 60 * 60 * 1000 + CONTACT_WINDOW_MS
  );
  assert.equal(activeRow.fromConfirmed, false);

  const completedRow = byId.get(completed.id)!;
  assert.equal(completedRow.fromConfirmed, true);
  assert.equal(completedRow.toConfirmed, true);
  assert.equal(completedRow.fromReview?.value, 1);
  assert.equal(completedRow.fromReview?.text, "Всё отлично");
  assert.ok(completedRow.fromReview?.createdAt, "дата отзыва передана");
  assert.equal(completedRow.toReview, null, "второй участник без отзыва");
  assert.equal(completedRow.fromNickname, userA.nickname);
  assert.equal(completedRow.toNickname, userB.nickname);
  assert.equal(completedRow.collectionTitle, collection.title);

  console.log("SMOKE OK: дашборд обменов — состояния, даты, подтверждения, отзывы");
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}

// Смоук-тест хэширования IP оценок и миграции сырых IP на копии prisma/dev.db.
// Запуск: npx tsx --env-file=.env scripts/smoke-rating-ip.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-rating-ip.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-rating-ip.db";
process.env.AUTH_SECRET = "smoke-secret";

const { prisma } = await import("../src/lib/prisma");
const { hashRatingIp, migrateRawRatingIps } = await import("../src/lib/rating");

try {
  const a = hashRatingIp("203.0.113.7");
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.equal(a, hashRatingIp("203.0.113.7"), "детерминирован");
  assert.notEqual(a, hashRatingIp("203.0.113.8"), "разные IP — разные хэши");

  const collection = await prisma.collection.findFirst({ select: { id: true } });
  assert.ok(collection);
  const stamp = Date.now();
  await prisma.rating.create({
    data: {
      collectionId: collection.id,
      voterId: `smoke-raw-${stamp}`,
      value: 1,
      ipHash: "203.0.113.7",
    },
  });
  await prisma.rating.create({
    data: {
      collectionId: collection.id,
      voterId: `smoke-hash-${stamp}`,
      value: 1,
      ipHash: a,
    },
  });

  const n = await migrateRawRatingIps();
  assert.equal(n, 1, "мигрирован только сырой IP");
  const raw = await prisma.rating.findUnique({
    where: {
      collectionId_voterId: {
        collectionId: collection.id,
        voterId: `smoke-raw-${stamp}`,
      },
    },
  });
  assert.equal(raw?.ipHash, a);
  const again = await migrateRawRatingIps();
  assert.equal(again, 0, "идемпотентна");

  console.log("SMOKE OK: хэш солёный и детерминированный, миграция сырых IP идемпотентна");
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}

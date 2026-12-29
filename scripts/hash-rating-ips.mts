// Разовая миграция рейтингов: колонка ip -> ipHash (если ещё ip) и сырые IP -> солёный sha256.
// Запуск: npx tsx --env-file=.env scripts/hash-rating-ips.mts
// Перед правкой делает копию prisma/dev.db; идемпотентна.
// На сервере запускать ПОСЛЕ `npx prisma generate` (клиент должен знать ipHash).
import { copyFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
copyFileSync(
  resolve(root, "prisma", "dev.db"),
  resolve(root, "prisma", `dev.db.backup-${stamp}-iphash`)
);

const { prisma } = await import("../src/lib/prisma");
const { migrateRawRatingIps } = await import("../src/lib/rating");

try {
  const cols = await prisma.$queryRawUnsafe<{ name: string }[]>(
    `PRAGMA table_info(Rating)`
  );
  const names = cols.map((c) => c.name);
  if (names.includes("ip") && !names.includes("ipHash")) {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE Rating RENAME COLUMN ip TO ipHash`
    );
    console.log("hash-rating-ips: колонка ip переименована в ipHash");
  }
  const n = await migrateRawRatingIps();
  console.log(`hash-rating-ips: захэшировано сырых IP: ${n}`);
} finally {
  await prisma.$disconnect();
}

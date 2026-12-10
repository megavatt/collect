// Смоук-тест автостатусов коллекций на копии prisma/dev.db (данные пользователя не трогаются).
// Запуск: npx tsx --env-file=.env scripts/smoke-collection-status.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-collection-status.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-collection-status.db";

const { prisma } = await import("../src/lib/prisma");
const { syncCollectionStatuses } = await import(
  "../src/lib/collection-status"
);

// Дата акции в формате формы/сида: YYYY-MM-DD → полночь UTC
function day(offset: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return new Date(`${d.getFullYear()}-${month}-${dd}`);
}

try {
  const base = await prisma.collection.findFirst();
  assert.ok(base, "нужна хотя бы одна коллекция в базе");

  const stamp = Date.now();
  const cases: {
    name: string;
    startDate: Date;
    endDate: Date | null;
    status: string;
    expected: string;
  }[] = [
    { name: "started-no-end", startDate: day(-1), endDate: null, status: "upcoming", expected: "active" },
    { name: "future-start", startDate: day(1), endDate: null, status: "active", expected: "upcoming" },
    { name: "past-end", startDate: day(-10), endDate: day(-1), status: "active", expected: "ended" },
    { name: "end-today", startDate: day(-10), endDate: day(0), status: "upcoming", expected: "active" },
    { name: "start-today", startDate: day(0), endDate: null, status: "upcoming", expected: "active" },
    { name: "manual-ended-no-end", startDate: day(-10), endDate: null, status: "ended", expected: "ended" },
    { name: "manual-ended-early", startDate: day(-10), endDate: day(5), status: "ended", expected: "ended" },
    { name: "manual-ended-future", startDate: day(2), endDate: day(5), status: "ended", expected: "ended" },
    { name: "manual-upcoming-stale", startDate: day(-10), endDate: day(5), status: "upcoming", expected: "active" },
  ];

  for (const c of cases) {
    await prisma.collection.create({
      data: {
        slug: `smoke-status-${stamp}-${c.name}`,
        title: `SMOKE ${c.name}`,
        chain: base.chain,
        description: "",
        coverImage: base.coverImage,
        startDate: c.startDate,
        endDate: c.endDate,
        status: c.status,
      },
    });
  }

  await syncCollectionStatuses();
  await syncCollectionStatuses(); // повторный вызов ничего не ломает

  for (const c of cases) {
    const row = await prisma.collection.findUnique({
      where: { slug: `smoke-status-${stamp}-${c.name}` },
    });
    assert.equal(row?.status, c.expected, `${c.name}: ожидался ${c.expected}`);
  }

  await prisma.collection.deleteMany({
    where: { slug: { startsWith: `smoke-status-${stamp}-` } },
  });

  console.log("SMOKE OK: автостатусы по датам, «Завершена» не откатывается");
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}
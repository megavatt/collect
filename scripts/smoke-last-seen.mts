// Смоук-тест учёта последнего визита (User.lastSeenAt) на копии prisma/dev.db
// (данные пользователя не трогаются).
// Запуск: npx tsx --env-file=.env scripts/smoke-last-seen.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-last-seen.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-last-seen.db";

const { prisma } = await import("../src/lib/prisma");
const { touchLastSeen } = await import("../src/lib/auth");

try {
  const stamp = Date.now();
  const user = await prisma.user.create({
    data: {
      provider: "smoke",
      providerId: `last-seen-${stamp}`,
      nickname: `smoke-last-seen-${stamp}`,
    },
  });
  assert.equal(user.lastSeenAt, null, "у нового пользователя lastSeenAt пуст");

  // Первый визит: поле заполняется
  await touchLastSeen(user);
  const first = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
  });
  assert.ok(first.lastSeenAt, "первый визит записан");
  const firstAt = first.lastSeenAt!.getTime();
  assert.ok(Date.now() - firstAt < 10_000, "время визита — текущее");

  // Повторный вызов сразу: троттлинг, запись не меняется
  await touchLastSeen(first);
  const second = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
  });
  assert.equal(
    second.lastSeenAt!.getTime(),
    firstAt,
    "повторный визит в окне троттлинга не перезаписывает время"
  );

  // Визит 4 минуты назад — ещё в окне 5 минут, не обновляется
  const fourMinAgo = new Date(Date.now() - 4 * 60 * 1000);
  await prisma.user.update({
    where: { id: user.id },
    data: { lastSeenAt: fourMinAgo },
  });
  await touchLastSeen(
    await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
  );
  const within = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
  });
  assert.equal(
    within.lastSeenAt!.getTime(),
    fourMinAgo.getTime(),
    "визит 4 минуты назад не обновляется (окно 5 минут)"
  );

  // Визит 6 минут назад — окно прошло, обновляется
  const sixMinAgo = new Date(Date.now() - 6 * 60 * 1000);
  await prisma.user.update({
    where: { id: user.id },
    data: { lastSeenAt: sixMinAgo },
  });
  await touchLastSeen(
    await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
  );
  const after = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
  });
  assert.ok(
    after.lastSeenAt!.getTime() > sixMinAgo.getTime(),
    "визит старше 5 минут обновляется"
  );

  await prisma.user.delete({ where: { id: user.id } });

  console.log("SMOKE OK: lastSeenAt заполняется и обновляется с троттлингом 5 минут");
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}
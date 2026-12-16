// Миграция отметок предметов: один status (have|trade|want) → независимые
// флаги have/trade/want. Старый «Меняю» означал владение, поэтому trade
// конвертируется в have+trade — пользователь сможет снять «Есть» сам.
// Запуск: npx tsx --env-file=.env scripts/migrate-marks-to-flags.mts
// Идемпотентна: колонки добавляются только если их нет, данные копируются
// только если колонка status ещё существует. После запуска — npm run db:push
// (удалит status из схемы).
const { prisma } = await import("../src/lib/prisma");

interface ColumnRow {
  name: string;
}
interface CountRow {
  status: string;
  n: number | bigint;
}

try {
  const columns = await prisma.$queryRawUnsafe<ColumnRow[]>(
    `PRAGMA table_info("UserItem")`
  );
  const names = new Set(columns.map((c) => c.name));

  for (const flag of ["have", "trade", "want"]) {
    if (!names.has(flag)) {
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "UserItem" ADD COLUMN "${flag}" BOOLEAN NOT NULL DEFAULT false`
      );
      console.log(`Добавлена колонка ${flag}`);
    }
  }

  if (!names.has("status")) {
    console.log("Колонки status нет — перенос данных не нужен");
  } else {
    const before = await prisma.$queryRawUnsafe<CountRow[]>(
      `SELECT status, COUNT(*) AS n FROM "UserItem" GROUP BY status`
    );
    console.log("Отметки до миграции:", before.map((r) => `${r.status}=${r.n}`).join(", ") || "пусто");

    await prisma.$executeRawUnsafe(
      `UPDATE "UserItem" SET have = true WHERE status = 'have'`
    );
    await prisma.$executeRawUnsafe(
      `UPDATE "UserItem" SET have = true, trade = true WHERE status = 'trade'`
    );
    await prisma.$executeRawUnsafe(
      `UPDATE "UserItem" SET want = true WHERE status = 'want'`
    );

    const after = await prisma.$queryRawUnsafe<
      { have: number | bigint; trade: number | bigint; want: number | bigint }[]
    >(
      `SELECT SUM(have) AS have, SUM(trade) AS trade, SUM(want) AS want FROM "UserItem"`
    );
    const a = after[0];
    console.log(
      `Флаги после миграции: have=${a.have ?? 0}, trade=${a.trade ?? 0}, want=${a.want ?? 0}`
    );
  }
  console.log("Миграция завершена. Дальше: npm run db:push");
} finally {
  await prisma.$disconnect();
}
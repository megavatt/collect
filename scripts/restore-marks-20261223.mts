// Восстановление отметок, стёртых каскадом при редактировании коллекций в админке
// (баг исправлен 2026-12-23: предметы больше не пересоздаются при правке).
// Кандидаты собраны из бэкапов прод-базы: отметка восстанавливается, только если
// её предмет был пересоздан (старый id мёртв) и у пользователя сейчас нет отметки
// на соответствующий предмет — текущие данные важнее. Идемпотентен.
// Запуск: npx tsx --env-file=.env scripts/restore-marks-20261223.mts <payload.json> [--dry-run]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const payloadPath = process.argv[2];
if (!payloadPath) {
  console.error("Укажите путь к payload.json");
  process.exit(1);
}
const dryRun = process.argv.includes("--dry-run");
const payload = JSON.parse(readFileSync(resolve(payloadPath), "utf8")) as {
  marks: Array<{
    userId: string;
    itemId: string;
    have: boolean;
    trade: boolean;
    want: boolean;
    nickname: string;
    collSlug: string;
    itemName: string;
  }>;
  itemIdMap: Record<string, string>;
};

const { prisma } = await import("../src/lib/prisma");

try {
  let created = 0;
  let skippedExisting = 0;
  let skippedMissing = 0;
  for (const m of payload.marks) {
    const [user, item] = await Promise.all([
      prisma.user.findUnique({ where: { id: m.userId }, select: { id: true } }),
      prisma.item.findUnique({ where: { id: m.itemId }, select: { id: true } }),
    ]);
    if (!user || !item) {
      skippedMissing++;
      console.log(`SKIP (нет пользователя/предмета): ${m.nickname}/${m.collSlug}/${m.itemName}`);
      continue;
    }
    const existing = await prisma.userItem.findUnique({
      where: { userId_itemId: { userId: m.userId, itemId: m.itemId } },
    });
    if (existing) {
      skippedExisting++;
      continue;
    }
    if (!dryRun) {
      await prisma.userItem.create({
        data: {
          userId: m.userId,
          itemId: m.itemId,
          have: m.have,
          trade: m.trade,
          want: m.want,
        },
      });
    }
    created++;
  }

  // Починка снимков обменов: ссылки offerGive/offerGet на пересозданные предметы
  const exchanges = await prisma.exchange.findMany({
    where: { OR: [{ offerGive: { not: null } }, { offerGet: { not: null } }] },
    select: { id: true, offerGive: true, offerGet: true },
  });
  let fixedExchanges = 0;
  for (const e of exchanges) {
    const remap = (raw: string | null): string | null => {
      if (!raw) return raw;
      const ids = JSON.parse(raw) as string[];
      const mapped = ids.map((id) => payload.itemIdMap[id] ?? id);
      return JSON.stringify(mapped) === raw ? raw : JSON.stringify(mapped);
    };
    const offerGive = remap(e.offerGive);
    const offerGet = remap(e.offerGet);
    if (offerGive !== e.offerGive || offerGet !== e.offerGet) {
      if (!dryRun) {
        await prisma.exchange.update({
          where: { id: e.id },
          data: { offerGive, offerGet },
        });
      }
      fixedExchanges++;
    }
  }

  console.log(
    `${dryRun ? "DRY-RUN: " : ""}отметок восстановлено=${created}, уже существовало=${skippedExisting}, пропущено (нет пользователя/предмета)=${skippedMissing}, снимков обменов починено=${fixedExchanges}`
  );
} finally {
  await prisma.$disconnect();
}

import { prisma } from "@/lib/prisma";

// Статус приводится к датам при чтении каталога: до startDate — «Скоро»,
// с startDate — «Идёт сейчас», со дня после endDate — «Завершена».
// «Завершена» не откатывается назад: ручное завершение без даты окончания сохраняется.
// Даты в базе — полночь UTC дня акции; граница считается по локальному «сегодня».
export async function syncCollectionStatuses(): Promise<void> {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const todayUtc = new Date(
    `${now.getFullYear()}-${month}-${day}T00:00:00.000Z`
  );

  await prisma.collection.updateMany({
    where: { endDate: { lt: todayUtc }, status: { not: "ended" } },
    data: { status: "ended" },
  });
  await prisma.collection.updateMany({
    where: {
      startDate: { gt: todayUtc },
      status: { notIn: ["upcoming", "ended"] },
    },
    data: { status: "upcoming" },
  });
  await prisma.collection.updateMany({
    where: {
      startDate: { lte: todayUtc },
      OR: [{ endDate: null }, { endDate: { gte: todayUtc } }],
      status: { notIn: ["active", "ended"] },
    },
    data: { status: "active" },
  });
}
// Бэкфилл slug предметов: заполняет slug у предметов без него (транслитерация
// названия, при совпадении в рамках коллекции — суффикс -2, -3…).
// Запуск: npx tsx --env-file=.env scripts/backfill-item-slugs.mts
// Идемпотентен: трогает только предметы с slug = null. Перед запуском — копия базы.
const { prisma } = await import("../src/lib/prisma");
const { transliterate } = await import("../src/lib/slug");

try {
  const items = await prisma.item.findMany({
    where: { slug: null },
    select: { id: true, collectionId: true, name: true },
    orderBy: [{ collectionId: "asc" }, { position: "asc" }],
  });
  if (items.length === 0) {
    console.log("Все предметы уже со slug — ничего не делаем");
  } else {
    const taken = new Map<string, Set<string>>();
    const existing = await prisma.item.findMany({
      where: { slug: { not: null } },
      select: { collectionId: true, slug: true },
    });
    for (const it of existing) {
      if (!taken.has(it.collectionId)) taken.set(it.collectionId, new Set());
      taken.get(it.collectionId)!.add(it.slug!);
    }
    let done = 0;
    for (const it of items) {
      if (!taken.has(it.collectionId)) taken.set(it.collectionId, new Set());
      const set = taken.get(it.collectionId)!;
      const base = transliterate(it.name) || "predmet";
      let slug = base;
      for (let n = 2; set.has(slug); n++) slug = `${base}-${n}`;
      set.add(slug);
      await prisma.item.update({ where: { id: it.id }, data: { slug } });
      done++;
    }
    console.log(`Заполнено slug: ${done} предметов`);
  }
} finally {
  await prisma.$disconnect();
}
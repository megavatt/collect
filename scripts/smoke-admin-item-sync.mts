// Смоук-тест синхронизации предметов коллекции при редактировании в админке:
// существующие предметы сохраняют id и отметки пользователей (не пересоздаются).
// Запуск на копии prisma/dev.db: npx tsx --env-file=.env scripts/smoke-admin-item-sync.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-admin-item-sync.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-admin-item-sync.db";

const { prisma } = await import("../src/lib/prisma");
const { parseCollectionBody } = await import("../src/lib/collection-input");
const { CollectionItemsError, syncCollectionItems } = await import(
  "../src/lib/collection-items"
);

const stamp = Date.now();
const slug = `smoke-item-sync-${stamp}`;

try {
  const base = await prisma.collection.findFirst();
  assert.ok(base, "нужна хотя бы одна коллекция в базе");
  const collection = await prisma.collection.create({
    data: {
      slug,
      title: "SMOKE item sync",
      chain: base.chain,
      description: "",
      coverImage: base.coverImage,
      startDate: new Date(),
      items: {
        create: Array.from({ length: 4 }, (_, i) => ({
          name: `Предмет ${i + 1}`,
          description: "",
          image: base.coverImage,
          position: i,
        })),
      },
    },
    include: { items: { orderBy: { position: "asc" } } },
  });
  const [it0, it1, it2, it3] = collection.items;

  const user = await prisma.user.create({
    data: { provider: "smoke", providerId: `smoke-item-sync-${stamp}` },
  });
  await prisma.userItem.createMany({
    data: [
      { userId: user.id, itemId: it0.id, have: true, trade: true },
      { userId: user.id, itemId: it1.id, want: true },
      { userId: user.id, itemId: it2.id, have: true, want: true },
    ],
  });

  // parseCollectionBody принимает id существующих предметов
  const body = {
    title: "SMOKE item sync",
    slug,
    chain: base.chain,
    status: "active",
    startDate: new Date().toISOString().slice(0, 10),
    items: [
      { id: it2.id, name: "Предмет 3 (переименован)", isSecret: true },
      { id: it0.id, name: "Предмет 1" },
      { name: "Новый предмет" },
      { id: it3.id, name: "Предмет 4" },
    ],
  };
  const parsed = parseCollectionBody(body);
  assert.ok(parsed.ok);
  assert.equal(parsed.items[0].id, it2.id);
  assert.equal(parsed.items[2].id, undefined);

  // Правка: переименование + перестановка + новый предмет + удаление it1
  await prisma.$transaction(async (tx) => {
    await syncCollectionItems(tx, collection.id, parsed.items);
  });

  const after = await prisma.item.findMany({
    where: { collectionId: collection.id },
    orderBy: { position: "asc" },
  });
  assert.equal(after.length, 4);
  assert.deepEqual(
    after.map((i) => i.id),
    [it2.id, it0.id, after[2].id, it3.id]
  );
  assert.equal(after[0].name, "Предмет 3 (переименован)");
  assert.equal(after[0].isSecret, true);
  assert.equal(after[2].name, "Новый предмет");
  assert.notEqual(after[2].id, it1.id);
  assert.deepEqual(
    after.map((i) => i.position),
    [0, 1, 2, 3]
  );

  // Отметки сохранённых предметов живы, удалённого — каскадно удалены
  const marks = await prisma.userItem.findMany({ where: { userId: user.id } });
  const byItem = new Map(marks.map((m) => [m.itemId, m]));
  assert.equal(marks.length, 2);
  assert.equal(byItem.get(it0.id)?.have, true);
  assert.equal(byItem.get(it0.id)?.trade, true);
  assert.equal(byItem.get(it2.id)?.have, true);
  assert.equal(byItem.get(it2.id)?.want, true);
  assert.equal(byItem.has(it1.id), false);

  // Чужой id (предмет другой коллекции) — ошибка, данные не меняются
  const foreign = await prisma.item.findFirst({
    where: { collectionId: { not: collection.id } },
  });
  assert.ok(foreign);
  await assert.rejects(
    prisma.$transaction(async (tx) => {
      await syncCollectionItems(tx, collection.id, [
        { id: foreign.id, name: "Чужой", description: "", synonyms: "", image: "", imageBack: null, isSecret: false },
      ]);
    }),
    CollectionItemsError
  );
  // Дубликат id — ошибка
  await assert.rejects(
    prisma.$transaction(async (tx) => {
      await syncCollectionItems(tx, collection.id, [
        { id: it0.id, name: "A", description: "", synonyms: "", image: "", imageBack: null, isSecret: false },
        { id: it0.id, name: "B", description: "", synonyms: "", image: "", imageBack: null, isSecret: false },
      ]);
    }),
    CollectionItemsError
  );
  const unchanged = await prisma.item.findMany({
    where: { collectionId: collection.id },
  });
  assert.equal(unchanged.length, 4);
  assert.equal(
    await prisma.userItem.count({ where: { userId: user.id } }),
    2
  );

  // Повторное сохранение без изменений — идемпотентно, отметки живы
  await prisma.$transaction(async (tx) => {
    await syncCollectionItems(
      tx,
      collection.id,
      after.map((i) => ({
        id: i.id,
        name: i.name,
        description: i.description,
        synonyms: i.synonyms,
        image: i.image,
        imageBack: i.imageBack,
        isSecret: i.isSecret,
      }))
    );
  });
  assert.equal(
    await prisma.userItem.count({ where: { userId: user.id } }),
    2
  );

  await prisma.collection.delete({ where: { id: collection.id } });
  await prisma.user.delete({ where: { id: user.id } });

  console.log(
    "SMOKE OK: правка коллекции сохраняет id предметов и отметки; удаляются только убранные предметы; чужой/дублирующийся id отклоняется"
  );
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}

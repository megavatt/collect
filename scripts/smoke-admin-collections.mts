// Смоук-тест админского CRUD коллекций: валидация parseCollectionBody,
// плейсхолдеры, позиции предметов, каскадное удаление коллекции.
// Запуск: npx tsx --env-file=.env scripts/smoke-admin-collections.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-admin-collections.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-admin-collections.db";

const { prisma } = await import("../src/lib/prisma");
const { parseCollectionBody } = await import("../src/lib/collection-input");
const { placeholderDataUri } = await import("../src/lib/placeholder");
const { syncCollectionItems } = await import("../src/lib/collection-items");

const stamp = Date.now();
const slug = `smoke-admin-crud-${stamp}`;

const validBody = {
  title: "  SMOKE admin crud  ",
  slug,
  chain: "vkusno",
  status: "active",
  description: "  описание  ",
  coverImage: "",
  startDate: "2026-12-01",
  endDate: "2026-12-31",
  sourceUrl: "",
  itemTypes: "",
  items: [
    { id: "existing-id", name: "  Предмет 1  ", description: "", image: "", imageBack: "", isSecret: true },
    { name: "Предмет 2", isSecret: "yes" },
  ],
};

try {
  // Валидация: корректное тело
  const parsed = parseCollectionBody(validBody);
  assert.ok(parsed.ok);
  assert.equal(parsed.data.title, "SMOKE admin crud");
  assert.equal(parsed.data.description, "описание");
  assert.equal(parsed.data.sourceUrl, null);
  assert.equal(parsed.items[0].id, "existing-id");
  assert.equal(parsed.items[0].name, "Предмет 1");
  assert.equal(parsed.items[0].imageBack, null);
  assert.equal(parsed.items[0].isSecret, true);
  assert.equal(parsed.items[1].id, undefined);
  assert.equal(parsed.items[1].isSecret, false); // только === true
  assert.ok(parsed.data.endDate instanceof Date);

  // Валидация: отказы
  const bad = (patch: Record<string, unknown>) =>
    assert.equal(parseCollectionBody({ ...validBody, ...patch }).ok, false);
  assert.equal(parseCollectionBody(null).ok, false);
  assert.equal(parseCollectionBody("str").ok, false);
  bad({ title: " " });
  bad({ slug: "Upper" });
  bad({ slug: "under_score" });
  bad({ slug: "пробелы" });
  bad({ slug: "-leading" });
  bad({ chain: "unknown-chain" });
  bad({ status: "unknown-status" });
  bad({ startDate: "не дата" });
  bad({ endDate: "2026-11-01" }); // раньше startDate
  bad({ items: "не массив" });
  bad({ items: [null] });
  bad({ items: [{ name: " " }] });
  // endDate null/пустая строка — допустимо
  assert.ok(parseCollectionBody({ ...validBody, endDate: null }).ok);
  assert.ok(parseCollectionBody({ ...validBody, endDate: "" }).ok);

  // Плейсхолдеры: data-uri, экранирование, обрезка длинного названия
  const ph = placeholderDataUri('A&B<C>"D');
  assert.ok(ph.startsWith("data:image/svg+xml"));
  assert.ok(ph.includes(encodeURIComponent("A&amp;B&lt;C&gt;")));
  const long = placeholderDataUri("Очень длинное название предмета больше 24 символов");
  assert.ok(long.includes(encodeURIComponent("…")));

  // Создание (как POST-роут): плейсхолдеры обложки/картинок, позиции
  const base = await prisma.collection.findFirst();
  assert.ok(base);
  const created = await prisma.collection.create({
    data: {
      ...parsed.data,
      coverImage: parsed.data.coverImage || placeholderDataUri(parsed.data.title, "🛍️"),
      items: {
        create: parsed.items.map((it, i) => ({
          name: it.name,
          description: it.description,
          image: it.image || placeholderDataUri(it.name),
          imageBack: it.imageBack,
          isSecret: it.isSecret,
          position: i,
        })),
      },
    },
    include: { items: { orderBy: { position: "asc" } } },
  });
  assert.ok(created.coverImage.startsWith("data:image/svg+xml"));
  assert.deepEqual(created.items.map((i) => i.position), [0, 1]);
  assert.ok(created.items[0].image.startsWith("data:image/svg+xml"));

  // Правка через syncCollectionItems: id сохраняются (регрессия бага 2026-12-23)
  const user = await prisma.user.create({
    data: { provider: "smoke", providerId: `smoke-admin-crud-${stamp}` },
  });
  await prisma.userItem.create({
    data: { userId: user.id, itemId: created.items[0].id, have: true },
  });
  await prisma.$transaction(async (tx) => {
    await syncCollectionItems(tx, created.id, [
      { id: created.items[0].id, name: "Переименован", description: "", synonyms: "", image: created.items[0].image, imageBack: null, isSecret: false },
    ]);
  });
  const after = await prisma.item.findMany({ where: { collectionId: created.id } });
  assert.equal(after.length, 1);
  assert.equal(after[0].id, created.items[0].id);
  assert.equal(
    await prisma.userItem.count({ where: { userId: user.id } }),
    1
  );

  // Удаление коллекции каскадно убирает предметы, отметки и статусы
  await prisma.userCollection.create({
    data: { userId: user.id, collectionId: created.id, status: "collecting" },
  });
  await prisma.collection.delete({ where: { id: created.id } });
  assert.equal(await prisma.item.count({ where: { collectionId: created.id } }), 0);
  assert.equal(await prisma.userItem.count({ where: { userId: user.id } }), 0);
  assert.equal(
    await prisma.userCollection.count({ where: { userId: user.id } }),
    0
  );
  await prisma.user.delete({ where: { id: user.id } });

  console.log(
    "SMOKE OK: валидация тела коллекции, плейсхолдеры и позиции, правка сохраняет id и отметки, удаление коллекции каскадно"
  );
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}

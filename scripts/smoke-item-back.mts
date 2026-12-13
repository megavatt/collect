// Смоук-тест оборотной стороны предмета (imageBack): валидация API,
// сохранение/обновление через маппинг роутов коллекций, обе картинки в
// sitemap. Запуск на копии prisma/dev.db — данные пользователя не трогаются.
// Запуск: npx tsx --env-file=.env scripts/smoke-item-back.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-item-back.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-item-back.db";

const { prisma } = await import("../src/lib/prisma");
const { parseCollectionBody } = await import("../src/lib/collection-input");
const { placeholderDataUri } = await import("../src/lib/placeholder");
const { default: sitemap } = await import("../src/app/sitemap");
const { absoluteUrl } = await import("../src/lib/site");

const base = {
  title: "Смоук двухсторонние",
  slug: `smoke-back-${Date.now()}`,
  chain: "vkusno",
  status: "active",
  description: "",
  coverImage: "",
  startDate: "2026-12-01",
  endDate: null,
  sourceUrl: null,
  itemTypes: null,
};

try {
  // Валидация: imageBack trim, пустая строка/отсутствие/не строка → null
  const parsed = parseCollectionBody({
    ...base,
    items: [
      {
        name: "Карточка",
        description: "",
        image: "/api/uploads/front.webp",
        imageBack: "  /api/uploads/back.webp  ",
        isSecret: false,
      },
      { name: "Брелок", description: "", image: "", isSecret: false },
      {
        name: "Жетон",
        description: "",
        image: "/api/uploads/coin.webp",
        imageBack: "   ",
        isSecret: false,
      },
      {
        name: "Значок",
        description: "",
        image: "/api/uploads/pin.webp",
        imageBack: 42,
        isSecret: false,
      },
    ],
  });
  assert.equal(parsed.ok, true);
  assert.equal(parsed.items[0].imageBack, "/api/uploads/back.webp");
  assert.equal(parsed.items[1].imageBack, null);
  assert.equal(parsed.items[2].imageBack, null);
  assert.equal(parsed.items[3].imageBack, null);

  // Создание — маппинг как в POST /api/admin/collections
  const collection = await prisma.collection.create({
    data: {
      ...parsed.data,
      coverImage:
        parsed.data.coverImage || placeholderDataUri(parsed.data.title, "🛍️"),
      items: {
        create: parsed.items.map((it, i) => ({
          ...it,
          image: it.image || placeholderDataUri(it.name),
          position: i,
        })),
      },
    },
    include: { items: { orderBy: { position: "asc" } } },
  });
  assert.equal(collection.items[0].imageBack, "/api/uploads/back.webp");
  assert.equal(collection.items[1].imageBack, null);
  assert.equal(collection.items[2].imageBack, null);
  assert.equal(collection.items[3].imageBack, null);

  // Sitemap: у двухстороннего предмета обе картинки, у остальных только лицевая
  const entries = await sitemap();
  const entry = entries.find((e) =>
    e.url.endsWith(`/collections/${collection.slug}`)
  );
  assert.ok(entry, "коллекция есть в sitemap");
  const images = entry.images ?? [];
  assert.ok(images.includes(absoluteUrl("/api/uploads/front.webp")));
  assert.ok(images.includes(absoluteUrl("/api/uploads/back.webp")));
  assert.equal(
    images.filter((u) => u === absoluteUrl("/api/uploads/back.webp")).length,
    1,
    "оборотная картинка не дублируется"
  );
  assert.ok(images.includes(absoluteUrl("/api/uploads/coin.webp")));
  assert.ok(images.includes(absoluteUrl("/api/uploads/pin.webp")));

  // Обновление — маппинг как в PUT /api/admin/collections/[id]:
  // оборотную сторону убрали, у нового предмета добавили
  const updated = parseCollectionBody({
    ...base,
    slug: collection.slug,
    items: [
      {
        name: "Карточка",
        description: "",
        image: "/api/uploads/front.webp",
        imageBack: "",
        isSecret: false,
      },
      {
        name: "Брелок",
        description: "",
        image: "",
        imageBack: "/api/uploads/keychain-back.webp",
        isSecret: false,
      },
    ],
  });
  assert.equal(updated.ok, true);
  await prisma.collection.update({
    where: { id: collection.id },
    data: {
      ...updated.data,
      coverImage:
        updated.data.coverImage || placeholderDataUri(updated.data.title, "🛍️"),
      items: {
        deleteMany: {},
        create: updated.items.map((it, i) => ({
          ...it,
          image: it.image || placeholderDataUri(it.name),
          position: i,
        })),
      },
    },
  });
  const after = await prisma.item.findMany({
    where: { collectionId: collection.id },
    orderBy: { position: "asc" },
  });
  assert.equal(after.length, 2);
  assert.equal(after[0].imageBack, null);
  assert.equal(after[1].imageBack, "/api/uploads/keychain-back.webp");

  const entriesAfter = await sitemap();
  const imagesAfter =
    entriesAfter.find((e) => e.url.endsWith(`/collections/${collection.slug}`))
      ?.images ?? [];
  assert.ok(!imagesAfter.includes(absoluteUrl("/api/uploads/back.webp")));
  assert.ok(
    imagesAfter.includes(absoluteUrl("/api/uploads/keychain-back.webp"))
  );

  await prisma.collection.delete({ where: { id: collection.id } });
  console.log(
    "SMOKE OK: оборотная сторона — валидация, сохранение/обновление, обе картинки в sitemap"
  );
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}
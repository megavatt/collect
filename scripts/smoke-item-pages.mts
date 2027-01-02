// Смоук-тест страниц предметов против запущенного сервера (npm start / npm run dev).
// Запуск: npx tsx scripts/smoke-item-pages.mts [http://localhost:3000]
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";

const BASE = process.argv[2] ?? "http://localhost:3000";
const prisma = new PrismaClient();

let passed = 0;
function ok(name: string) {
  passed++;
  console.log(`OK ${name}`);
}

async function get(url: string) {
  const res = await fetch(`${BASE}${url}`, { redirect: "manual" });
  return { res, body: await res.text() };
}

try {
  const collection = await prisma.collection.findFirst({
    where: { items: { some: { slug: { not: null } } } },
    include: { items: { orderBy: { position: "asc" } } },
    orderBy: { updatedAt: "desc" },
  });
  assert.ok(collection, "нужна коллекция с предметами со slug (бэкфилл)");
  const item = collection.items.find((it) => it.slug)!;
  const itemPath = `/collections/${collection.slug}/${item.slug}`;

  // 1. Страница предмета: title, canonical, JSON-LD, OG, H1, отметки
  {
    const { res, body } = await get(itemPath);
    assert.equal(res.status, 200);
    const title = /<title>([^<]*)<\/title>/.exec(body)?.[1] ?? "";
    assert.ok(title.startsWith(item.name), "title начинается с названия предмета");
    assert.match(title, /фото, описание \| Собирушка/);
    assert.match(
      body,
      new RegExp(`rel="canonical" href="https://sobirushka\\.ru${itemPath}"`)
    );
    assert.match(body, /"@type":"BreadcrumbList"/);
    assert.match(body, /"@type":"Thing"/);
    assert.match(body, /property="og:image"/);
    assert.match(body, new RegExp(`<h1[^>]*>${item.name}</h1>`));
    assert.match(body, /aria-label="Отметки предмета"/);
    assert.ok(body.includes(`/collections/${collection.slug}`), "ссылка на коллекцию");
    ok("страница предмета: title + canonical + JSON-LD + OG + отметки");
  }

  // 2. Ссылки на предмет с страницы коллекции (сетка + полный список)
  {
    const { body } = await get(`/collections/${collection.slug}`);
    assert.ok(body.includes(`href="${itemPath}"`), "ссылка на страницу предмета");
    assert.match(body, /Полный список/);
    ok("коллекция: названия-ссылки на страницы предметов");
  }

  // 3. Sitemap содержит страницу предмета
  {
    const { body } = await get("/sitemap.xml");
    assert.ok(
      body.includes(`<loc>https://sobirushka.ru${itemPath}</loc>`),
      "страница предмета в sitemap"
    );
    ok("sitemap: страница предмета");
  }

  // 4. Соседние предметы
  {
    const idx = collection.items.findIndex((it) => it.id === item.id);
    const neighbor = collection.items[idx + 1] ?? collection.items[idx - 1];
    if (neighbor?.slug) {
      const { body } = await get(itemPath);
      assert.ok(
        body.includes(`/collections/${collection.slug}/${neighbor.slug}`),
        "ссылка на соседний предмет"
      );
      ok("соседние предметы: ссылка есть");
    } else {
      console.log("SKIP соседи: у предмета нет соседей со slug");
    }
  }

  // 5. Синонимы: рендер и поиск (если есть заполненные)
  {
    const withSyn = await prisma.item.findFirst({
      where: { slug: { not: null }, synonyms: { not: "" } },
      include: { collection: true },
    });
    if (withSyn?.collection.slug) {
      const path = `/collections/${withSyn.collection.slug}/${withSyn.slug}`;
      const { body } = await get(path);
      assert.match(body, /Другие названия:/);
      const word = withSyn.synonyms.split(",")[0].trim();
      const { body: searchBody } = await get(`/?q=${encodeURIComponent(word)}`);
      assert.ok(
        searchBody.includes(`/collections/${withSyn.collection.slug}`),
        `поиск по синониму «${word}» находит коллекцию`
      );
      ok(`синонимы: рендер + поиск по «${word}»`);
    } else {
      console.log("SKIP синонимы: ни у одного предмета не заполнены");
    }
  }

  // 6. Несуществующий предмет → 404
  {
    const { res } = await get(`/collections/${collection.slug}/net-takogo-predmeta`);
    assert.equal(res.status, 404);
    ok("несуществующий предмет: 404");
  }

  console.log(`\nИтог: ${passed} проверок пройдено`);
} finally {
  await prisma.$disconnect();
}
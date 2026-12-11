// Смоук-тест SEO-правок против запущенного сервера (npm start или npm run dev).
// Запуск: npx tsx scripts/smoke-seo.mts [http://localhost:3000]
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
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
    where: { coverImage: { startsWith: "/api/uploads/" } },
    include: { items: true },
    orderBy: { updatedAt: "desc" },
  });
  assert.ok(collection, "нужна коллекция с загруженной обложкой");

  // 1. Главная: OG, twitter, canonical, SearchAction
  {
    const { res, body } = await get("/");
    assert.equal(res.status, 200);
    assert.match(body, /property="og:title"/);
    assert.match(body, /property="og:image" content="https:\/\/sobirushka\.ru\/img\/og-cover\.png"/);
    assert.match(body, /property="og:image:width" content="1200"/);
    assert.match(body, /name="twitter:card" content="summary_large_image"/);
    assert.match(body, /rel="canonical" href="https:\/\/sobirushka\.ru\/?"/);
    assert.match(body, /SearchAction/);
    ok("главная: OG + twitter + canonical + SearchAction");
  }

  // 2. ?status=active → 308 на /active
  {
    const { res } = await get("/?status=active");
    assert.equal(res.status, 308);
    assert.equal(res.headers.get("location"), "/active");
    ok("?status=active → 308 /active");
  }

  // 3. /active: свой canonical, title, JSON-LD
  {
    const { res, body } = await get("/active");
    assert.equal(res.status, 200);
    assert.match(body, /rel="canonical" href="https:\/\/sobirushka\.ru\/active"/);
    assert.match(body, /Текущие акции с игрушками и мерчем/);
    assert.match(body, /"@type":"CollectionPage"/);
    assert.match(body, /property="og:image"/);
    ok("/active: canonical + title + JSON-LD + OG");
  }

  // 4. Страница коллекции: крошки, Event, OG, description; img без srcset (рендер как в 1c090e1)
  {
    const { res, body } = await get(`/collections/${collection.slug}`);
    assert.equal(res.status, 200);
    assert.match(body, /Хлебные крошки/);
    assert.match(body, /"@type":"BreadcrumbList"/);
    assert.match(body, /"@type":"Event"/);
    assert.match(body, /"eventAttendanceMode":"https:\/\/schema\.org\/OfflineEventAttendanceMode"/);
    assert.match(body, /property="og:image"/);
    assert.doesNotMatch(body, /srcSet=/);
    const desc = /name="description" content="([^"]*)"/.exec(body)?.[1];
    assert.ok(desc && desc.length <= 201, "description не длиннее 200 символов + …");
    ok("коллекция: крошки + Event + OG + description, img без srcset");
  }

  // 5. Sitemap: /active и картинки
  {
    const { res, body } = await get("/sitemap.xml");
    assert.equal(res.status, 200);
    assert.match(body, /<loc>https:\/\/sobirushka\.ru\/active<\/loc>/);
    assert.match(body, /<image:image>/);
    assert.ok(body.includes(collection.coverImage), "обложка коллекции в sitemap");
    ok("sitemap: /active + image:image");
  }

  // 6. Вариант 400px отдаётся и меньше оригинала
  {
    const stem = collection.coverImage.replace(/^\/api\/uploads\//, "").replace(/\.webp$/, "");
    const original = await fetch(`${BASE}${collection.coverImage}`);
    const variant = await fetch(`${BASE}/api/uploads/${stem}-400.webp`);
    assert.equal(variant.status, 200);
    assert.equal(variant.headers.get("content-type"), "image/webp");
    const origBytes = (await original.arrayBuffer()).byteLength;
    const varBytes = (await variant.arrayBuffer()).byteLength;
    assert.ok(varBytes < origBytes, "вариант 400px меньше оригинала");
    ok(`вариант 400px: ${varBytes} < ${origBytes} байт`);
  }

  // 7. Фолбэк: оригинал без варианта 400 отдаётся по URL варианта с коротким кэшем
  {
    const dir = path.join(process.cwd(), "uploads");
    const files = await fs.readdir(dir);
    const small = files.find(
      (f) =>
        f.endsWith(".webp") &&
        !/-(400|800)\.webp$/.test(f) &&
        !f.startsWith("avatar-") &&
        !files.includes(`${path.basename(f, ".webp")}-400.webp`)
    );
    if (small) {
      const res = await fetch(
        `${BASE}/api/uploads/${path.basename(small, ".webp")}-400.webp`
      );
      assert.equal(res.status, 200);
      assert.match(res.headers.get("cache-control") ?? "", /max-age=300/);
      ok("фолбэк варианта: 200 + max-age=300");
    } else {
      console.log("SKIP фолбэк: у всех webp есть вариант 400");
    }
  }

  // 8. Поиск по имени предмета находит коллекцию
  {
    const item = await prisma.item.findFirst({
      where: {
        collection: {
          title: { not: "" },
        },
      },
      include: { collection: true },
    });
    const candidates = await prisma.item.findMany({
      include: { collection: true },
      take: 100,
    });
    const distinctive = candidates.find(
      (it) =>
        !it.collection.title.toLowerCase().includes(it.name.toLowerCase()) &&
        !it.collection.description.toLowerCase().includes(it.name.toLowerCase())
    );
    const target = distinctive ?? item;
    assert.ok(target, "нужен хотя бы один предмет");
    const { body } = await get(`/?q=${encodeURIComponent(target.name)}`);
    assert.ok(
      body.includes(`/collections/${target.collection.slug}`),
      `поиск «${target.name}» должен находить «${target.collection.title}»`
    );
    ok(`поиск по предмету «${target.name}» находит коллекцию`);
  }

  // 9. Страница сети: OG-картинка
  {
    const { res, body } = await get("/burger-king");
    assert.equal(res.status, 200);
    assert.match(body, /property="og:image"/);
    ok("страница сети: OG");
  }

  // 10. robots.txt не изменился по сути
  {
    const { body } = await get("/robots.txt");
    assert.match(body, /Disallow: \/admin/);
    assert.match(body, /Allow: \/api\/uploads\//);
    ok("robots: admin закрыт, uploads открыт");
  }

  console.log(`\nИтог: ${passed} проверок пройдено`);
} finally {
  await prisma.$disconnect();
}
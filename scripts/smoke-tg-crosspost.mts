// Смоук-тест кросспостинга VK → Telegram (buildCrosspost, crosspostWallPost):
// фильтры постов, фото/альбомы, длинный текст, дедупликация ретраев ВК.
// Telegram Bot API стабится через fetch, сеть и база не используются.
// Запуск: npx tsx --env-file=.env scripts/smoke-tg-crosspost.mts
import assert from "node:assert/strict";

process.env.TELEGRAM_BOT_TOKEN = "smoke-tg-token";
process.env.TG_CHANNEL_ID = "@smoke-channel";

const { buildCrosspost, crosspostWallPost } = await import(
  "../src/lib/tg-crosspost"
);

const realFetch = globalThis.fetch;
let calls: { method: string; body: Record<string, unknown> }[] = [];
let tgResponse: unknown = { ok: true, result: { message_id: 1 } };

globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
  const method = String(url).split("/").pop() ?? "";
  calls.push({ method, body: JSON.parse(String(init?.body ?? "{}")) });
  return new Response(JSON.stringify(tgResponse), {
    headers: { "Content-Type": "application/json" },
  });
}) as typeof fetch;

function resetCalls() {
  calls = [];
  tgResponse = { ok: true, result: { message_id: 1 } };
}

const GROUP = -243850631;
let nextId = 900000;
function post(overrides: Record<string, unknown> = {}) {
  return {
    id: nextId++,
    owner_id: GROUP,
    from_id: GROUP,
    text: "Новая коллекция!",
    ...overrides,
  };
}
const photo = (url: string, width: number) => ({
  type: "photo",
  photo: {
    sizes: [
      { url: `${url}-s.jpg`, width: 75, height: 75 },
      { url: `${url}-w.jpg`, width, height: width },
    ],
  },
});

try {
  // Пост группы с фото: sendPhoto, подпись = текст + ссылка на оригинал,
  // фото берётся в максимальном размере
  resetCalls();
  const p1 = post({ attachments: [photo("https://sun9-1.userapi.com/a", 1280)] });
  await crosspostWallPost(p1);
  assert.equal(calls.length, 1, "пост с фото — один вызов");
  assert.equal(calls[0].method, "sendPhoto", "метод sendPhoto");
  assert.equal(calls[0].body.chat_id, "@smoke-channel", "chat_id из env");
  assert.equal(
    calls[0].body.photo,
    "https://sun9-1.userapi.com/a-w.jpg",
    "фото максимального размера"
  );
  assert.equal(
    calls[0].body.caption,
    `Новая коллекция!\n\nhttps://vk.ru/wall${GROUP}_${p1.id}`,
    "подпись = текст + ссылка на оригинал"
  );

  // Пост посетителя стены — не публикуется
  resetCalls();
  await crosspostWallPost(post({ from_id: 12345 }));
  assert.equal(calls.length, 0, "пост посетителя пропущен");

  // Репост чужой записи — не публикуется
  resetCalls();
  await crosspostWallPost(post({ copy_history: [{ id: 1, owner_id: -1 }] }));
  assert.equal(calls.length, 0, "репост пропущен");

  // Альбом из 3 фото — sendMediaGroup, подпись у первого
  resetCalls();
  const p4 = post({
    attachments: [
      photo("https://sun9-1.userapi.com/b", 800),
      photo("https://sun9-1.userapi.com/c", 800),
      photo("https://sun9-1.userapi.com/d", 800),
    ],
  });
  await crosspostWallPost(p4);
  assert.equal(calls.length, 1, "альбом — один вызов");
  assert.equal(calls[0].method, "sendMediaGroup", "метод sendMediaGroup");
  const media = calls[0].body.media as { media: string; caption?: string }[];
  assert.equal(media.length, 3, "все 3 фото в альбоме");
  assert.ok(media[0].caption?.includes("Новая коллекция!"), "подпись у первого фото");
  assert.equal(media[1].caption, undefined, "у остальных подписей нет");

  // Длинный текст (>1024) с фото: текст отдельным сообщением, фото без подписи
  resetCalls();
  await crosspostWallPost(
    post({ text: "А".repeat(1500), attachments: [photo("https://sun9-1.userapi.com/e", 800)] })
  );
  assert.equal(calls.length, 2, "длинный текст + фото — два вызова");
  assert.equal(calls[0].method, "sendMessage", "сначала текст");
  assert.equal(calls[1].method, "sendPhoto", "потом фото");
  assert.equal(calls[1].body.caption, undefined, "фото без подписи");

  // Текстовый пост: sendMessage, превью ссылки отключено
  resetCalls();
  const p6 = post();
  await crosspostWallPost(p6);
  assert.equal(calls.length, 1, "текстовый пост — один вызов");
  assert.equal(calls[0].method, "sendMessage", "метод sendMessage");
  assert.deepEqual(
    calls[0].body.link_preview_options,
    { is_disabled: true },
    "превью ссылки отключено"
  );
  assert.ok(
    String(calls[0].body.text).includes(`https://vk.ru/wall${GROUP}_${p6.id}`),
    "ссылка на оригинал в тексте"
  );

  // Видео и ссылка-вложение добавляются в текст; упоминания VK раскрываются
  resetCalls();
  const p7 = post({
    text: "Смотрите [club243850631|Собирушку]",
    attachments: [
      { type: "video", video: { owner_id: GROUP, id: 456 } },
      { type: "link", link: { url: "https://sobirushka.ru" } },
    ],
  });
  await crosspostWallPost(p7);
  const text7 = String(calls[0].body.text);
  assert.ok(text7.includes("Смотрите Собирушку"), "упоминание раскрыто");
  assert.ok(text7.includes(`https://vk.ru/video${GROUP}_456`), "ссылка на видео");
  assert.ok(text7.includes("https://sobirushka.ru"), "ссылка-вложение в тексте");

  // Повторная доставка того же поста (ретрай ВК) — без дубля
  resetCalls();
  await crosspostWallPost(p6);
  assert.equal(calls.length, 0, "ретрай того же поста не публикуется повторно");

  // Текст >4096: несколько сообщений, каждое в лимите Telegram
  resetCalls();
  await crosspostWallPost(post({ text: "Б".repeat(5000) }));
  assert.ok(calls.length >= 2, "длинный текст разбит на части");
  for (const c of calls) {
    assert.equal(c.method, "sendMessage");
    assert.ok(String(c.body.text).length <= 4096, "часть текста в лимите 4096");
  }

  // Больше 10 фото — альбом ограничен десяткой
  resetCalls();
  await crosspostWallPost(
    post({
      attachments: Array.from({ length: 12 }, (_, i) =>
        photo(`https://sun9-1.userapi.com/f${i}`, 800)
      ),
    })
  );
  assert.equal(
    (calls[0].body.media as unknown[]).length,
    10,
    "альбом ограничен 10 фото"
  );

  // Ошибка 403 (бот не админ канала) — без ретраев и без падения
  resetCalls();
  tgResponse = { ok: false, error_code: 403, description: "Forbidden" };
  await crosspostWallPost(post());
  assert.equal(calls.length, 1, "4xx не ретраится");

  // Без токена — отправки нет
  resetCalls();
  const savedToken = process.env.TELEGRAM_BOT_TOKEN;
  delete process.env.TELEGRAM_BOT_TOKEN;
  await crosspostWallPost(post());
  assert.equal(calls.length, 0, "без токена отправки нет");
  process.env.TELEGRAM_BOT_TOKEN = savedToken;

  // buildCrosspost: невалидный пост без id — null
  assert.equal(buildCrosspost({ owner_id: GROUP, from_id: GROUP }), null);

  console.log(
    "SMOKE OK: кросспост VK→TG — фильтры, фото/альбомы, длинный текст, дедуп ретраев, лимиты"
  );
} finally {
  globalThis.fetch = realFetch;
}
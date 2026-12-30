// Кросспостинг записей стены VK в Telegram-канал через Bot API.
// Событие wall_post_new приходит в /api/vk/callback; пересылаются только
// посты от имени группы, репосты чужих записей пропускаются.

const TEXT_LIMIT = 4096;
const CAPTION_LIMIT = 1024;
const MAX_PHOTOS = 10;
const DEDUP_TTL_MS = 24 * 60 * 60 * 1000;

interface VkPhotoSize {
  url?: string;
  width?: number;
  height?: number;
}

interface VkAttachment {
  type?: string;
  photo?: { sizes?: VkPhotoSize[] };
  video?: { owner_id?: number; id?: number; access_key?: string };
  link?: { url?: string };
}

export interface VkWallPost {
  id?: number;
  owner_id?: number;
  from_id?: number;
  text?: string;
  attachments?: VkAttachment[];
  copy_history?: unknown[];
}

// VK ретраит доставку события, если ответ потерялся, — один пост не публикуем дважды
const sentPosts = new Map<number, number>();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function cleanText(text: string): string {
  return text.replace(/\[(?:club|public|id)\d+\|([^\]]+)\]/g, "$1").trim();
}

function splitText(text: string, limit: number): string[] {
  if (text.length <= limit) return [text];
  const chunks: string[] = [];
  let rest = text;
  while (rest.length > limit) {
    let cut = rest.lastIndexOf("\n", limit);
    if (cut < limit / 2) cut = rest.lastIndexOf(" ", limit);
    if (cut < limit / 2) cut = limit;
    chunks.push(rest.slice(0, cut).trimEnd());
    rest = rest.slice(cut).trimStart();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

function photoUrl(att: VkAttachment): string | null {
  let best: VkPhotoSize | undefined;
  for (const s of att.photo?.sizes ?? []) {
    if (!s.url) continue;
    if (!best || (s.width ?? 0) >= (best.width ?? 0)) best = s;
  }
  return best?.url ?? null;
}

interface Crosspost {
  text: string;
  photos: string[];
}

export function buildCrosspost(post: VkWallPost): Crosspost | null {
  if (post.id == null || post.owner_id == null || post.from_id == null) {
    return null;
  }
  if (post.from_id !== post.owner_id) return null;
  if (post.copy_history && post.copy_history.length > 0) return null;

  const parts: string[] = [];
  const text = cleanText(post.text ?? "");
  if (text) parts.push(text);

  const photos: string[] = [];
  for (const att of post.attachments ?? []) {
    if (att.type === "photo") {
      const url = photoUrl(att);
      if (url && photos.length < MAX_PHOTOS) photos.push(url);
    } else if (
      att.type === "video" &&
      att.video?.owner_id != null &&
      att.video.id != null
    ) {
      const key = att.video.access_key
        ? `?access_key=${att.video.access_key}`
        : "";
      parts.push(`https://vk.ru/video${att.video.owner_id}_${att.video.id}${key}`);
    } else if (att.type === "link" && att.link?.url) {
      parts.push(att.link.url);
    }
  }

  parts.push(`https://vk.ru/wall${post.owner_id}_${post.id}`);
  return { text: parts.join("\n\n"), photos };
}

async function tgCall(
  method: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TG_CHANNEL_ID;
  if (!token || !chatId) return false;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, ...payload }),
        signal: AbortSignal.timeout(30000),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error_code?: number;
        description?: string;
        parameters?: { retry_after?: number };
      };
      if (data.ok) return true;
      console.error(`TG ${method}:`, data.error_code, data.description);
      if (data.error_code === 429) {
        await sleep((data.parameters?.retry_after ?? 3) * 1000);
        continue;
      }
      // 4xx (кроме 429) повтором не исправить: бот не админ, битый запрос и т.п.
      if (data.error_code != null && data.error_code < 500) return false;
    } catch (e) {
      console.error(`TG ${method} failed:`, e);
    }
    await sleep(3000);
  }
  return false;
}

export async function crosspostWallPost(post: VkWallPost): Promise<void> {
  try {
    const content = buildCrosspost(post);
    if (!content || post.id == null) return;

    const now = Date.now();
    for (const [id, at] of sentPosts) {
      if (now - at > DEDUP_TTL_MS) sentPosts.delete(id);
    }
    if (sentPosts.has(post.id)) return;
    sentPosts.set(post.id, now);

    const { text, photos } = content;
    const sendText = async () => {
      for (const chunk of splitText(text, TEXT_LIMIT)) {
        await tgCall("sendMessage", {
          text: chunk,
          link_preview_options: { is_disabled: true },
        });
      }
    };
    const sendPhotos = async (caption?: string) => {
      if (photos.length === 1) {
        await tgCall("sendPhoto", {
          photo: photos[0],
          ...(caption ? { caption } : {}),
        });
      } else {
        await tgCall("sendMediaGroup", {
          media: photos.map((url, i) => ({
            type: "photo",
            media: url,
            ...(caption && i === 0 ? { caption } : {}),
          })),
        });
      }
    };

    if (photos.length === 0) {
      await sendText();
    } else if (text.length <= CAPTION_LIMIT) {
      await sendPhotos(text);
    } else {
      // Длинный текст не влезает в подпись к фото — отдельным сообщением перед фото
      await sendText();
      await sendPhotos();
    }
  } catch (e) {
    console.error("TG crosspost failed:", e);
  }
}
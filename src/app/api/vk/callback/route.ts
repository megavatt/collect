import { after } from "next/server";
import { setVkNotifyByProviderId, sendVkWelcome } from "@/lib/vk-notify";
import { crosspostWallPost, type VkWallPost } from "@/lib/tg-crosspost";

interface VkCallbackEvent {
  type?: string;
  object?: { user_id?: number | string; from_id?: number | string };
  secret?: string;
}

// Callback API группы VK: подтверждение сервера, подписка на уведомления
// (message_allow/message_deny) и кросспостинг постов стены в Telegram-канал
// (wall_post_new). Отправка в Telegram идёт через after(), чтобы ВК сразу
// получил «ok» и не ретраил событие из-за долгой пересылки фото.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as VkCallbackEvent | null;
  if (!body?.type) return new Response("ok");

  const secret = process.env.VK_CALLBACK_SECRET;
  if (secret && body.secret !== secret) {
    return new Response("forbidden", { status: 403 });
  }

  if (body.type === "confirmation") {
    return new Response(process.env.VK_CALLBACK_CONFIRMATION ?? "", {
      headers: { "Content-Type": "text/plain" },
    });
  }

  if (body.type === "wall_post_new") {
    if (body.object) {
      const post = body.object as unknown as VkWallPost;
      after(() => crosspostWallPost(post));
    }
    return new Response("ok");
  }

  const vkUserId = body.object?.user_id ?? body.object?.from_id;
  if (vkUserId != null) {
    const providerId = String(vkUserId);
    if (body.type === "message_allow") {
      await setVkNotifyByProviderId(providerId, true);
      await sendVkWelcome(providerId);
    } else if (body.type === "message_deny") {
      await setVkNotifyByProviderId(providerId, false);
    }
  }
  return new Response("ok");
}
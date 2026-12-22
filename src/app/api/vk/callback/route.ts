import { setVkNotifyByProviderId, sendVkWelcome } from "@/lib/vk-notify";

interface VkCallbackEvent {
  type?: string;
  object?: { user_id?: number | string; from_id?: number | string };
  secret?: string;
}

// Callback API группы VK: подтверждение сервера и подписка на уведомления.
// message_allow — пользователь разрешил сообщения группе, message_deny — запретил.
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
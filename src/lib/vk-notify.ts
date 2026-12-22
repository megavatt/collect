import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/site";

const VK_API_VERSION = "5.199";

// Обменные события, о которых шлём сообщение в VK; запросы коллекций — только колокольчик
const VK_PUSH_KINDS = new Set([
  "exchange_new",
  "exchange_accepted",
  "exchange_declined",
  "exchange_confirmed",
  "exchange_completed",
  "review_new",
]);

const WELCOME_TEXT =
  "Уведомления «Собирушки» включены — сообщения об обменах будут приходить сюда: новые предложения, принятие, отказ, завершение и отзывы.\n" +
  "Отключить можно в кабинете: https://sobirushka.ru/profile — или кнопкой «Запретить сообщения» в этом диалоге.";

interface VkSendResult {
  ok: boolean;
  errorCode?: number;
}

interface VkApiError {
  error_code?: number;
  error_msg?: string;
}

async function sendVkMessage(
  peerId: string,
  message: string
): Promise<VkSendResult> {
  const token = process.env.VK_GROUP_TOKEN;
  if (!token) return { ok: false };
  try {
    const res = await fetch("https://api.vk.com/method/messages.send", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        access_token: token,
        v: VK_API_VERSION,
        peer_id: peerId,
        random_id: String(Math.floor(Math.random() * 2 ** 31)),
        message,
        dont_parse_links: "1",
      }),
      signal: AbortSignal.timeout(10000),
    });
    const data = (await res.json()) as {
      response?: unknown;
      error?: VkApiError;
    };
    if (data.error) {
      console.error(
        "VK messages.send:",
        data.error.error_code,
        data.error.error_msg
      );
      return { ok: false, errorCode: data.error.error_code };
    }
    return { ok: true };
  } catch (e) {
    console.error("VK messages.send failed:", e);
    return { ok: false };
  }
}

// Ошибки «нельзя писать этому пользователю» — подписка больше не действует
function isDenied(errorCode?: number): boolean {
  return errorCode === 901 || errorCode === 902;
}

export async function sendVkPush(
  userId: string,
  kind: string,
  text: string,
  link: string
): Promise<void> {
  if (!VK_PUSH_KINDS.has(kind)) return;
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { provider: true, providerId: true, vkNotify: true },
    });
    if (!user || user.provider !== "vk" || !user.vkNotify) return;
    const result = await sendVkMessage(
      user.providerId,
      `${text}\n${absoluteUrl(link)}`
    );
    if (!result.ok && isDenied(result.errorCode)) {
      await prisma.user.update({
        where: { id: userId },
        data: { vkNotify: false },
      });
    }
  } catch (e) {
    console.error("VK push failed:", e);
  }
}

export async function setVkNotifyByProviderId(
  providerId: string,
  enabled: boolean
): Promise<void> {
  await prisma.user.updateMany({
    where: { provider: "vk", providerId },
    data: { vkNotify: enabled },
  });
}

// Кнопка «Включить» в кабинете: если сообщения группе уже разрешены,
// приветствие дойдёт сразу и подписка включится без ожидания message_allow
export async function tryEnableVkNotify(
  userId: string
): Promise<{ enabled: boolean; error?: string }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { provider: true, providerId: true },
  });
  if (!user || user.provider !== "vk") {
    return { enabled: false, error: "Доступно только для входа через VK" };
  }
  if (!process.env.VK_GROUP_TOKEN) {
    return { enabled: false, error: "Уведомления временно недоступны" };
  }
  const result = await sendVkMessage(user.providerId, WELCOME_TEXT);
  if (result.ok) {
    await prisma.user.update({
      where: { id: userId },
      data: { vkNotify: true },
    });
    return { enabled: true };
  }
  if (isDenied(result.errorCode)) return { enabled: false };
  return { enabled: false, error: "Не удалось связаться с VK — попробуйте позже" };
}

export async function sendVkWelcome(providerId: string): Promise<void> {
  await sendVkMessage(providerId, WELCOME_TEXT);
}
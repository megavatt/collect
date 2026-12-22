// Смоук-тест VK-уведомлений (User.vkNotify, sendVkPush, tryEnableVkNotify,
// хук в createNotification) на копии prisma/dev.db; VK API стабится через fetch.
// Запуск: npx tsx --env-file=.env scripts/smoke-vk-notify.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-vk-notify.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-vk-notify.db";
process.env.VK_GROUP_TOKEN = "smoke-group-token";

const { prisma } = await import("../src/lib/prisma");
const {
  sendVkPush,
  setVkNotifyByProviderId,
  tryEnableVkNotify,
} = await import("../src/lib/vk-notify");
const { createNotification } = await import("../src/lib/exchanges");

const realFetch = globalThis.fetch;
let calls: { url: string; params: URLSearchParams }[] = [];
let vkResponse: unknown = { response: 1 };

globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
  calls.push({
    url: String(url),
    params: new URLSearchParams(String(init?.body ?? "")),
  });
  return new Response(JSON.stringify(vkResponse), {
    headers: { "Content-Type": "application/json" },
  });
}) as typeof fetch;

function resetCalls() {
  calls = [];
  vkResponse = { response: 1 };
}

try {
  const stamp = Date.now();
  const vkProviderId = `smoke-vk-${stamp}`;
  const vkUser = await prisma.user.create({
    data: {
      provider: "vk",
      providerId: vkProviderId,
      nickname: `smoke-vk-notify-${stamp}`,
    },
  });
  const tgUser = await prisma.user.create({
    data: {
      provider: "telegram",
      providerId: vkProviderId,
      nickname: `smoke-tg-notify-${stamp}`,
      vkNotify: true,
    },
  });

  // Подписка по providerId: включается только VK-пользователю
  await setVkNotifyByProviderId(vkProviderId, true);
  const enabled = await prisma.user.findUniqueOrThrow({
    where: { id: vkUser.id },
  });
  assert.equal(enabled.vkNotify, true, "message_allow включает подписку");
  const tgUntouched = await prisma.user.findUniqueOrThrow({
    where: { id: tgUser.id },
  });
  assert.equal(tgUntouched.vkNotify, true, "TG-пользователь не затронут");

  // Неизвестный providerId — без ошибок и без создания пользователя
  await setVkNotifyByProviderId(`smoke-unknown-${stamp}`, true);
  assert.equal(
    await prisma.user.count({ where: { providerId: `smoke-unknown-${stamp}` } }),
    0,
    "неизвестный providerId не создаёт пользователя"
  );

  // Необменное событие — без отправки
  resetCalls();
  await sendVkPush(vkUser.id, "collection_request_added", "Запрос добавлен", "/profile");
  assert.equal(calls.length, 0, "collection_request_added не шлётся в VK");

  // Обменное событие подписанному VK-юзеру: текст + абсолютная ссылка
  resetCalls();
  await sendVkPush(vkUser.id, "exchange_new", "Вам предложили обмен", "/exchanges?tab=incoming");
  assert.equal(calls.length, 1, "exchange_new отправлен");
  assert.ok(calls[0].url.includes("messages.send"), "метод messages.send");
  assert.equal(calls[0].params.get("peer_id"), vkProviderId, "peer_id — VK id");
  assert.ok(calls[0].params.get("random_id"), "random_id заполнен");
  assert.equal(
    calls[0].params.get("message"),
    "Вам предложили обмен\nhttps://sobirushka.ru/exchanges?tab=incoming",
    "сообщение = текст + абсолютная ссылка"
  );

  // TG-пользователю не шлём даже с vkNotify=true
  resetCalls();
  await sendVkPush(tgUser.id, "exchange_new", "Вам предложили обмен", "/exchanges");
  assert.equal(calls.length, 0, "TG-провайдер не получает VK-push");

  // Ошибка 901 (запретил сообщения) — подписка снимается
  resetCalls();
  vkResponse = { error: { error_code: 901, error_msg: "denied" } };
  await sendVkPush(vkUser.id, "exchange_new", "Вам предложили обмен", "/exchanges");
  const denied = await prisma.user.findUniqueOrThrow({
    where: { id: vkUser.id },
  });
  assert.equal(denied.vkNotify, false, "ошибка 901 выключает подписку");

  // Без подписки — без отправки
  resetCalls();
  await sendVkPush(vkUser.id, "exchange_new", "Вам предложили обмен", "/exchanges");
  assert.equal(calls.length, 0, "без подписки отправки нет");

  // tryEnableVkNotify: уже разрешил сообщения — приветствие доходит, подписка включается
  resetCalls();
  const direct = await tryEnableVkNotify(vkUser.id);
  assert.equal(direct.enabled, true, "проба-приветствие включает подписку сразу");
  assert.equal(calls.length, 1, "приветствие отправлено");
  assert.ok(
    calls[0].params.get("message")?.includes("Отключить"),
    "в приветствии есть инструкция отписки"
  );

  // tryEnableVkNotify: 901 — ждём message_allow, подписка не включается
  resetCalls();
  await prisma.user.update({ where: { id: vkUser.id }, data: { vkNotify: false } });
  vkResponse = { error: { error_code: 901, error_msg: "denied" } };
  const waiting = await tryEnableVkNotify(vkUser.id);
  assert.equal(waiting.enabled, false, "901 — подписка не включена");
  assert.equal(waiting.error, undefined, "901 — не ошибка, нужен opt-in");

  // tryEnableVkNotify: TG-пользователю недоступно
  resetCalls();
  const tgResult = await tryEnableVkNotify(tgUser.id);
  assert.equal(tgResult.enabled, false, "TG — недоступно");
  assert.ok(tgResult.error, "TG — с текстом ошибки");
  assert.equal(calls.length, 0, "TG — без обращения к VK");

  // Хук в createNotification: обменное событие создаёт запись и шлёт push
  resetCalls();
  await setVkNotifyByProviderId(vkProviderId, true);
  await createNotification(vkUser.id, "exchange_accepted", "Ваше предложение приняли", "/exchanges?tab=outgoing");
  assert.equal(calls.length, 1, "createNotification шлёт VK-push");
  const notif = await prisma.notification.findFirst({
    where: { userId: vkUser.id, kind: "exchange_accepted" },
  });
  assert.ok(notif, "запись в колокольчике создана");

  // Необменное событие через createNotification — только колокольчик
  resetCalls();
  await createNotification(vkUser.id, "collection_request_declined", "Запрос отклонён", "/profile");
  assert.equal(calls.length, 0, "необменное событие — без push");

  await prisma.user.delete({ where: { id: vkUser.id } });
  await prisma.user.delete({ where: { id: tgUser.id } });

  console.log(
    "SMOKE OK: vkNotify по message_allow/deny, push обменных событий, 901 снимает подписку, хук createNotification"
  );
} finally {
  globalThis.fetch = realFetch;
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}
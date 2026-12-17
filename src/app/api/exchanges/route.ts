import { prisma } from "@/lib/prisma";
import { getSessionUser, isProfileComplete } from "@/lib/auth";
import {
  computeOfferSnapshot,
  createNotification,
  findOpenExchangeBetween,
} from "@/lib/exchanges";

const MAX_MESSAGE_LENGTH = 300;

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Нужно войти" }, { status: 401 });
  }
  if (!isProfileComplete(user)) {
    return Response.json(
      { error: "Заполните никнейм и город в кабинете" },
      { status: 400 }
    );
  }
  if (!user.contactEnc) {
    return Response.json(
      { error: "Заполните контакт в кабинете, чтобы предлагать обмен" },
      { status: 400 }
    );
  }

  const body = await req.json().catch(() => null);
  const collectionId =
    typeof body?.collectionId === "string" ? body.collectionId : "";
  const toUserId = typeof body?.toUserId === "string" ? body.toUserId : "";
  if (!collectionId || !toUserId) {
    return Response.json({ error: "Некорректный запрос" }, { status: 400 });
  }
  if (toUserId === user.id) {
    return Response.json(
      { error: "Нельзя предлагать обмен самому себе" },
      { status: 400 }
    );
  }
  const message =
    typeof body?.message === "string" ? body.message.trim() : "";
  if (message.length > MAX_MESSAGE_LENGTH) {
    return Response.json(
      { error: `Сообщение слишком длинное (до ${MAX_MESSAGE_LENGTH} символов)` },
      { status: 400 }
    );
  }

  const [collection, target] = await Promise.all([
    prisma.collection.findUnique({
      where: { id: collectionId },
      select: { id: true, title: true },
    }),
    prisma.user.findUnique({
      where: { id: toUserId },
      select: { id: true, nickname: true, city: true, contactEnc: true },
    }),
  ]);
  if (!collection) {
    return Response.json({ error: "Коллекция не найдена" }, { status: 404 });
  }
  if (!target || !target.nickname || !target.city) {
    return Response.json({ error: "Пользователь не найден" }, { status: 404 });
  }
  if (!target.contactEnc) {
    return Response.json(
      { error: "У пользователя не заполнен контакт для связи" },
      { status: 400 }
    );
  }

  const open = await findOpenExchangeBetween(user.id, toUserId, collectionId);
  if (open) {
    const error =
      open.status === "accepted"
        ? "Обмен по этой коллекции уже активен"
        : open.fromUserId === user.id
          ? "Предложение уже отправлено"
          : "У вас уже есть входящее предложение от этого пользователя";
    return Response.json({ error }, { status: 409 });
  }

  const snapshot = await computeOfferSnapshot(user.id, toUserId, collectionId);
  const exchange = await prisma.exchange.create({
    data: {
      collectionId,
      fromUserId: user.id,
      toUserId,
      message: message || null,
      offerGive: snapshot.give.length > 0 ? JSON.stringify(snapshot.give) : null,
      offerGet: snapshot.get.length > 0 ? JSON.stringify(snapshot.get) : null,
    },
  });
  await createNotification(
    toUserId,
    "exchange_new",
    `${user.nickname} предлагает обмен по коллекции «${collection.title}»`,
    "/exchanges?tab=incoming"
  );
  return Response.json({ id: exchange.id });
}
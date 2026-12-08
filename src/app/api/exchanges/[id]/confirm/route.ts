import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { createNotification } from "@/lib/exchanges";

// «Обмен состоялся»: отметка участника. Когда отметили оба — completedAt,
// обмен сразу уходит в архив и открывает отзывы
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Нужно войти" }, { status: 401 });
  }

  const { id } = await params;
  const exchange = await prisma.exchange.findUnique({
    where: { id },
    include: { collection: { select: { title: true } } },
  });
  if (!exchange) {
    return Response.json({ error: "Предложение не найдено" }, { status: 404 });
  }
  const isFrom = exchange.fromUserId === user.id;
  const isTo = exchange.toUserId === user.id;
  if (!isFrom && !isTo) {
    return Response.json(
      { error: "Это обмен другого пользователя" },
      { status: 403 }
    );
  }
  if (exchange.status !== "accepted") {
    return Response.json(
      { error: "Подтвердить можно только принятый обмен" },
      { status: 400 }
    );
  }
  if (exchange.completedAt) {
    return Response.json({ error: "Обмен уже состоялся" }, { status: 400 });
  }
  const myConfirmedAt = isFrom
    ? exchange.fromConfirmedAt
    : exchange.toConfirmedAt;
  if (myConfirmedAt) {
    return Response.json(
      { error: "Вы уже подтвердили этот обмен" },
      { status: 400 }
    );
  }

  const now = new Date();
  await prisma.exchange.update({
    where: { id },
    data: isFrom ? { fromConfirmedAt: now } : { toConfirmedAt: now },
  });
  const fresh = await prisma.exchange.findUnique({ where: { id } });
  const completed = !!(fresh?.fromConfirmedAt && fresh?.toConfirmedAt);
  if (completed && !fresh?.completedAt) {
    await prisma.exchange.updateMany({
      where: { id, completedAt: null },
      data: { completedAt: now },
    });
  }

  const otherId = isFrom ? exchange.toUserId : exchange.fromUserId;
  const otherTab = isFrom ? "incoming" : "outgoing";
  const title = exchange.collection.title;
  const name = user.nickname ?? "Пользователь";
  if (completed) {
    const text = `Обмен по коллекции «${title}» состоялся — оставьте отзыв о партнёре`;
    await createNotification(
      otherId,
      "exchange_completed",
      text,
      "/exchanges?tab=archive"
    );
    await createNotification(
      user.id,
      "exchange_completed",
      text,
      "/exchanges?tab=archive"
    );
  } else {
    await createNotification(
      otherId,
      "exchange_confirmed",
      `${name} подтвердил(а), что обмен по коллекции «${title}» состоялся. Подтвердите и вы — после этого можно оставить отзыв`,
      `/exchanges?tab=${otherTab}`
    );
  }
  return Response.json({ completed });
}
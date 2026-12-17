import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { createNotification, isPendingExpired } from "@/lib/exchanges";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Нужно войти" }, { status: 401 });
  }
  if (!user.contactEnc) {
    return Response.json(
      { error: "Заполните контакт в кабинете, чтобы принять обмен" },
      { status: 400 }
    );
  }

  const { id } = await params;
  const exchange = await prisma.exchange.findUnique({
    where: { id },
    include: { collection: { select: { title: true } } },
  });
  if (!exchange) {
    return Response.json({ error: "Предложение не найдено" }, { status: 404 });
  }
  if (exchange.toUserId !== user.id) {
    return Response.json(
      { error: "Это предложение адресовано другому пользователю" },
      { status: 403 }
    );
  }
  if (exchange.status === "pending" && isPendingExpired(exchange.createdAt)) {
    return Response.json(
      { error: "Предложение истекло: на ответ даётся 7 дней" },
      { status: 400 }
    );
  }

  const updated = await prisma.exchange.updateMany({
    where: { id, status: "pending" },
    data: { status: "accepted", acceptedAt: new Date() },
  });
  if (updated.count === 0) {
    return Response.json(
      { error: "Предложение уже обработано" },
      { status: 400 }
    );
  }

  await createNotification(
    exchange.fromUserId,
    "exchange_accepted",
    `${user.nickname ?? "Пользователь"} принял(а) обмен по коллекции «${exchange.collection.title}» — контакт открыт на 3 дня`,
    "/exchanges?tab=outgoing"
  );
  return Response.json({ status: "accepted" });
}
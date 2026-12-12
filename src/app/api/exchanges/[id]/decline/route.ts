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
      { error: "Предложение уже истекло" },
      { status: 400 }
    );
  }

  const updated = await prisma.exchange.updateMany({
    where: { id, status: "pending" },
    data: { status: "declined" },
  });
  if (updated.count === 0) {
    return Response.json(
      { error: "Предложение уже обработано" },
      { status: 400 }
    );
  }

  await createNotification(
    exchange.fromUserId,
    "exchange_declined",
    `${user.nickname ?? "Пользователь"} отклонил(а) обмен по коллекции «${exchange.collection.title}»`,
    "/exchanges?tab=outgoing"
  );
  return Response.json({ status: "declined" });
}
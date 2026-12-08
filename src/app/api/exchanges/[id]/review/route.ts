import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { createNotification } from "@/lib/exchanges";
import { parseReviewInput } from "@/lib/reviews";

// Отзыв об участнике состоявшегося обмена; один отзыв на обмен, редактируется
export async function POST(
  req: Request,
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
  if (exchange.fromUserId !== user.id && exchange.toUserId !== user.id) {
    return Response.json(
      { error: "Это обмен другого пользователя" },
      { status: 403 }
    );
  }
  if (!exchange.completedAt) {
    return Response.json(
      {
        error:
          "Отзыв можно оставить после того, как оба участника подтвердят, что обмен состоялся",
      },
      { status: 400 }
    );
  }

  const parsed = parseReviewInput(await req.json().catch(() => null));
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  const targetId =
    exchange.fromUserId === user.id ? exchange.toUserId : exchange.fromUserId;
  const existing = await prisma.review.findUnique({
    where: { exchangeId_authorId: { exchangeId: id, authorId: user.id } },
  });
  const review = await prisma.review.upsert({
    where: { exchangeId_authorId: { exchangeId: id, authorId: user.id } },
    create: {
      exchangeId: id,
      authorId: user.id,
      targetId,
      value: parsed.data.value,
      text: parsed.data.text,
    },
    update: { value: parsed.data.value, text: parsed.data.text },
  });

  if (!existing) {
    await createNotification(
      targetId,
      "review_new",
      `${user.nickname ?? "Пользователь"} оставил(а) отзыв о вас после обмена по коллекции «${exchange.collection.title}»`,
      "/exchanges?tab=archive"
    );
  }
  return Response.json({ review: { value: review.value, text: review.text } });
}
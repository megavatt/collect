import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

// Отзывы о пользователе для окна по клику на рейтинг (+x / y / -z)
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Нужно войти" }, { status: 401 });
  }

  const { id } = await params;
  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, nickname: true },
  });
  if (!target) {
    return Response.json({ error: "Пользователь не найден" }, { status: 404 });
  }

  const reviews = await prisma.review.findMany({
    where: { targetId: id },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      value: true,
      text: true,
      createdAt: true,
      author: { select: { nickname: true, avatar: true } },
      exchange: {
        select: { collection: { select: { title: true, slug: true } } },
      },
    },
  });
  return Response.json({
    nickname: target.nickname ?? "Пользователь",
    reviews,
  });
}
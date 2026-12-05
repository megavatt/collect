import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { isItemMark } from "@/lib/marks";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Нужно войти" }, { status: 401 });
  }

  const { id } = await params;
  const item = await prisma.item.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!item) {
    return Response.json({ error: "Предмет не найден" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const status = body?.status;
  if (status !== "none" && !isItemMark(status)) {
    return Response.json({ error: "Некорректная отметка" }, { status: 400 });
  }

  if (status === "none") {
    await prisma.userItem.deleteMany({
      where: { userId: user.id, itemId: id },
    });
    return Response.json({ status: null });
  }

  await prisma.userItem.upsert({
    where: { userId_itemId: { userId: user.id, itemId: id } },
    create: { userId: user.id, itemId: id, status },
    update: { status },
  });
  return Response.json({ status });
}

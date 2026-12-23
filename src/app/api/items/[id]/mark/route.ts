import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { isItemMark } from "@/lib/marks";
import { applyItemMark } from "@/lib/marks-write";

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
    select: { id: true, collectionId: true },
  });
  if (!item) {
    return Response.json({ error: "Предмет не найден" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const mark = body?.mark;
  const on = body?.on;
  if (!isItemMark(mark) || typeof on !== "boolean") {
    return Response.json({ error: "Некорректная отметка" }, { status: 400 });
  }

  const result = await applyItemMark(user.id, item, mark, on);
  return Response.json(result);
}

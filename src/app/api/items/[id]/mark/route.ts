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

  const existing = await prisma.userItem.findUnique({
    where: { userId_itemId: { userId: user.id, itemId: id } },
    select: { have: true, trade: true, want: true },
  });
  const flags = {
    have: existing?.have ?? false,
    trade: existing?.trade ?? false,
    want: existing?.want ?? false,
  };
  flags[mark] = on;

  if (!flags.have && !flags.trade && !flags.want) {
    await prisma.userItem.deleteMany({
      where: { userId: user.id, itemId: id },
    });
  } else {
    await prisma.userItem.upsert({
      where: { userId_itemId: { userId: user.id, itemId: id } },
      create: { userId: user.id, itemId: id, ...flags },
      update: flags,
    });
  }

  // «Ищу»/«Меняю» автоматически включают «Собираю», если статус ещё не выбран;
  // уже выбранный статус («Собираю»/«Собрал») не трогаем (update: {})
  if (on && (mark === "want" || mark === "trade")) {
    await prisma.userCollection.upsert({
      where: {
        userId_collectionId: {
          userId: user.id,
          collectionId: item.collectionId,
        },
      },
      create: {
        userId: user.id,
        collectionId: item.collectionId,
        status: "collecting",
      },
      update: {},
    });
  }

  const track = await prisma.userCollection.findUnique({
    where: {
      userId_collectionId: { userId: user.id, collectionId: item.collectionId },
    },
    select: { status: true },
  });
  return Response.json({ flags, trackStatus: track?.status ?? null });
}
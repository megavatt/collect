import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { isTrackStatus } from "@/lib/marks";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Нужно войти" }, { status: 401 });
  }

  const { slug } = await params;
  const collection = await prisma.collection.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (!collection) {
    return Response.json({ error: "Коллекция не найдена" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const status = body?.status;
  if (status !== "none" && !isTrackStatus(status)) {
    return Response.json({ error: "Некорректный статус" }, { status: 400 });
  }

  if (status === "none") {
    await prisma.userCollection.deleteMany({
      where: { userId: user.id, collectionId: collection.id },
    });
    return Response.json({ status: null });
  }

  await prisma.userCollection.upsert({
    where: {
      userId_collectionId: { userId: user.id, collectionId: collection.id },
    },
    create: { userId: user.id, collectionId: collection.id, status },
    update: { status },
  });
  return Response.json({ status });
}

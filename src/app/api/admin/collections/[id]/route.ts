import { Prisma } from "@prisma/client";
import { isAdmin } from "@/lib/auth";
import { parseCollectionBody } from "@/lib/collection-input";
import {
  CollectionItemsError,
  syncCollectionItems,
} from "@/lib/collection-items";
import { placeholderDataUri } from "@/lib/placeholder";
import { prisma } from "@/lib/prisma";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAdmin())) {
    return Response.json({ error: "Требуется вход" }, { status: 401 });
  }
  const { id } = await params;
  const existing = await prisma.collection.findUnique({ where: { id } });
  if (!existing) {
    return Response.json({ error: "Коллекция не найдена" }, { status: 404 });
  }

  const parsed = parseCollectionBody(await req.json().catch(() => null));
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  const { data, items } = parsed;
  try {
    const updated = await prisma.$transaction(async (tx) => {
      await syncCollectionItems(tx, id, items);
      return tx.collection.update({
        where: { id },
        data: {
          ...data,
          coverImage: data.coverImage || placeholderDataUri(data.title, "🛍️"),
        },
      });
    });
    return Response.json({ id: updated.id, slug: updated.slug });
  } catch (e) {
    if (e instanceof CollectionItemsError) {
      return Response.json({ error: e.message }, { status: 400 });
    }
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      return Response.json(
        { error: "Коллекция с таким slug уже существует" },
        { status: 409 }
      );
    }
    throw e;
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAdmin())) {
    return Response.json({ error: "Требуется вход" }, { status: 401 });
  }
  const { id } = await params;
  const existing = await prisma.collection.findUnique({ where: { id } });
  if (!existing) {
    return Response.json({ error: "Коллекция не найдена" }, { status: 404 });
  }
  await prisma.collection.delete({ where: { id } });
  return Response.json({ ok: true });
}
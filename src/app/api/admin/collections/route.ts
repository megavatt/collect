import { Prisma } from "@prisma/client";
import { isAdmin } from "@/lib/auth";
import { parseCollectionBody } from "@/lib/collection-input";
import { syncCollectionItems } from "@/lib/collection-items";
import { placeholderDataUri } from "@/lib/placeholder";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  if (!(await isAdmin())) {
    return Response.json({ error: "Требуется вход" }, { status: 401 });
  }

  const parsed = parseCollectionBody(await req.json().catch(() => null));
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  const { data, items } = parsed;
  try {
    const created = await prisma.$transaction(async (tx) => {
      const c = await tx.collection.create({
        data: {
          ...data,
          coverImage: data.coverImage || placeholderDataUri(data.title, "🛍️"),
        },
      });
      await syncCollectionItems(tx, c.id, items);
      return c;
    });
    return Response.json({ id: created.id, slug: created.slug }, { status: 201 });
  } catch (e) {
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
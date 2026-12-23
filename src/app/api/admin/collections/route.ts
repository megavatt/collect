import { Prisma } from "@prisma/client";
import { isAdmin } from "@/lib/auth";
import { parseCollectionBody } from "@/lib/collection-input";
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
    const created = await prisma.collection.create({
      data: {
        ...data,
        coverImage: data.coverImage || placeholderDataUri(data.title, "🛍️"),
        items: {
          create: items.map((it, i) => ({
            name: it.name,
            description: it.description,
            image: it.image || placeholderDataUri(it.name),
            imageBack: it.imageBack,
            isSecret: it.isSecret,
            position: i,
          })),
        },
      },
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
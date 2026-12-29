import { randomUUID } from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  getRatingSummary,
  hashRatingIp,
  isVoterId,
  VOTER_COOKIE,
} from "@/lib/rating";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const collection = await prisma.collection.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (!collection) {
    return Response.json({ error: "Коллекция не найдена" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const value = body?.value;
  if (value !== 1 && value !== -1 && value !== 0) {
    return Response.json({ error: "Некорректная оценка" }, { status: 400 });
  }

  const store = await cookies();
  const existing = store.get(VOTER_COOKIE)?.value;
  const voterId = isVoterId(existing) ? existing : randomUUID();
  if (voterId !== existing) {
    store.set(VOTER_COOKIE, voterId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  const rawIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  const ipHash = rawIp ? hashRatingIp(rawIp) : null;

  if (value === 0) {
    await prisma.rating.deleteMany({
      where: { collectionId: collection.id, voterId },
    });
  } else {
    await prisma.rating.upsert({
      where: {
        collectionId_voterId: { collectionId: collection.id, voterId },
      },
      create: { collectionId: collection.id, voterId, value, ipHash },
      update: { value, ipHash },
    });
  }

  const summary = await getRatingSummary(collection.id, voterId);
  return Response.json(summary);
}
import { createHash } from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export const VOTER_COOKIE = "collect_voter";

// сырой IP не храним: солёный sha256 (минимизация ПДн, ст. 5 ч. 5)
export function hashRatingIp(ip: string): string {
  return createHash("sha256")
    .update(`rating-ip:${process.env.AUTH_SECRET || ""}:${ip}`)
    .digest("hex");
}

const HASH_RE = /^[0-9a-f]{64}$/;

// разовая миграция старых сырых IP в хэши; идемпотентна
export async function migrateRawRatingIps(): Promise<number> {
  const rows = await prisma.rating.findMany({
    where: { ipHash: { not: null } },
    select: { id: true, ipHash: true },
  });
  const raw = rows.filter((r) => r.ipHash && !HASH_RE.test(r.ipHash));
  for (const r of raw) {
    await prisma.rating.update({
      where: { id: r.id },
      data: { ipHash: hashRatingIp(r.ipHash as string) },
    });
  }
  return raw.length;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isVoterId(value: string | undefined): value is string {
  return !!value && UUID_RE.test(value);
}

export async function getVoterId(): Promise<string | null> {
  const store = await cookies();
  const value = store.get(VOTER_COOKIE)?.value;
  return isVoterId(value) ? value : null;
}

export interface RatingSummary {
  likes: number;
  dislikes: number;
  userVote: number;
}

export async function getRatingSummary(
  collectionId: string,
  voterId: string | null
): Promise<RatingSummary> {
  const [counts, own] = await Promise.all([
    prisma.rating.groupBy({
      by: ["value"],
      where: { collectionId },
      _count: true,
    }),
    voterId
      ? prisma.rating.findUnique({
          where: { collectionId_voterId: { collectionId, voterId } },
          select: { value: true },
        })
      : null,
  ]);
  return {
    likes: counts.find((c) => c.value === 1)?._count ?? 0,
    dislikes: counts.find((c) => c.value === -1)?._count ?? 0,
    userVote: own?.value ?? 0,
  };
}
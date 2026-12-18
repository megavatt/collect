import type { User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getMyCollections, type MyCollectionEntry } from "@/lib/collect";
import {
  emptyRating,
  getRatingCounts,
  type UserRatingCounts,
} from "@/lib/reviews";

export interface PublicProfileReview {
  id: string;
  value: number;
  text: string | null;
  createdAt: Date;
  author: { nickname: string | null; avatar: string | null };
  collection: { title: string; slug: string };
}

export interface PublicProfileStats {
  completedExchanges: number;
  rating: UserRatingCounts;
  reviews: PublicProfileReview[];
  collections: MyCollectionEntry[];
}

// Next 16 отдаёт params динамического сегмента в percent-encoding —
// кириллические ники нужно декодировать самим; битые последовательности — 404
export function decodeNicknameParam(raw: string): string | null {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

// Никнеймы уникальны без учёта регистра (проверка в API профиля),
// поэтому поиск по адресу /u/никнейм тоже регистронезависимый
export async function findUserByNickname(
  nickname: string
): Promise<User | null> {
  const exact = await prisma.user.findUnique({ where: { nickname } });
  if (exact) return exact;
  const all = await prisma.user.findMany({
    where: { nickname: { not: null } },
    select: { id: true, nickname: true },
  });
  const match = all.find(
    (u) => u.nickname?.toLowerCase() === nickname.toLowerCase()
  );
  if (!match) return null;
  return prisma.user.findUnique({ where: { id: match.id } });
}

export async function getPublicProfileStats(
  userId: string
): Promise<PublicProfileStats> {
  const [completedExchanges, ratingMap, reviews, collections] =
    await Promise.all([
      prisma.exchange.count({
        where: {
          completedAt: { not: null },
          OR: [{ fromUserId: userId }, { toUserId: userId }],
        },
      }),
      getRatingCounts([userId]),
      prisma.review.findMany({
        where: { targetId: userId },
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
      }),
      getMyCollections(userId),
    ]);
  return {
    completedExchanges,
    rating: ratingMap.get(userId) ?? emptyRating(),
    reviews: reviews.map((r) => ({
      id: r.id,
      value: r.value,
      text: r.text,
      createdAt: r.createdAt,
      author: r.author,
      collection: r.exchange.collection,
    })),
    collections,
  };
}
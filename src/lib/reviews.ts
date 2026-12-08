import { prisma } from "@/lib/prisma";

export const REVIEW_TEXT_MAX = 500;

export interface UserRatingCounts {
  plus: number;
  neutral: number;
  minus: number;
}

export function emptyRating(): UserRatingCounts {
  return { plus: 0, neutral: 0, minus: 0 };
}

export function isReviewValue(value: unknown): value is 1 | 0 | -1 {
  return value === 1 || value === 0 || value === -1;
}

export function parseReviewInput(
  body: unknown
):
  | { ok: true; data: { value: 1 | 0 | -1; text: string | null } }
  | { ok: false; error: string } {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "Некорректный запрос" };
  }
  const b = body as Record<string, unknown>;
  if (!isReviewValue(b.value)) {
    return { ok: false, error: "Выберите оценку отзыва" };
  }
  let text: string | null = null;
  if (b.text !== undefined && b.text !== null && b.text !== "") {
    if (typeof b.text !== "string") {
      return { ok: false, error: "Некорректный текст отзыва" };
    }
    const trimmed = b.text.trim();
    if (trimmed.length > REVIEW_TEXT_MAX) {
      return {
        ok: false,
        error: `Текст отзыва не длиннее ${REVIEW_TEXT_MAX} символов`,
      };
    }
    text = trimmed || null;
  }
  return { ok: true, data: { value: b.value, text } };
}

// Счётчики отзывов для бейджа (+x / y / -z) возле ника
export async function getRatingCounts(
  userIds: string[]
): Promise<Map<string, UserRatingCounts>> {
  const result = new Map<string, UserRatingCounts>();
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return result;
  const groups = await prisma.review.groupBy({
    by: ["targetId", "value"],
    where: { targetId: { in: ids } },
    _count: { _all: true },
  });
  for (const g of groups) {
    const entry = result.get(g.targetId) ?? emptyRating();
    if (g.value === 1) entry.plus = g._count._all;
    else if (g.value === -1) entry.minus = g._count._all;
    else entry.neutral = g._count._all;
    result.set(g.targetId, entry);
  }
  return result;
}
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import {
  CONTACT_WINDOW_MS,
  isContactWindowOpen,
  isPendingExpired,
} from "@/lib/exchanges";
import ExchangesDashboard, {
  type AdminExchangeRow,
  type AdminExchangeState,
} from "@/components/admin/ExchangesDashboard";

export const metadata: Metadata = {
  title: "Обмены — Админка — Собирушка",
  robots: { index: false, follow: false },
};

export default async function AdminExchangesPage() {
  const exchanges = await prisma.exchange.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      collection: { select: { title: true, slug: true } },
      fromUser: { select: { id: true, nickname: true } },
      toUser: { select: { id: true, nickname: true } },
      reviews: {
        select: { authorId: true, value: true, text: true, createdAt: true },
      },
    },
  });

  const rows: AdminExchangeRow[] = exchanges.map((e) => {
    let state: AdminExchangeState;
    if (e.status === "declined") state = "declined";
    else if (e.status === "pending")
      state = isPendingExpired(e.createdAt) ? "expired" : "pending";
    else if (e.completedAt) state = "completed";
    else if (isContactWindowOpen(e.acceptedAt)) state = "active";
    else state = "expired";

    const fromReview = e.reviews.find((r) => r.authorId === e.fromUserId);
    const toReview = e.reviews.find((r) => r.authorId === e.toUserId);
    const toRowReview = (r: typeof fromReview) =>
      r
        ? {
            value: r.value,
            text: r.text,
            createdAt: r.createdAt.toISOString(),
          }
        : null;

    return {
      id: e.id,
      collectionTitle: e.collection.title,
      collectionSlug: e.collection.slug,
      fromNickname: e.fromUser.nickname ?? "Пользователь",
      toNickname: e.toUser.nickname ?? "Пользователь",
      state,
      createdAt: e.createdAt.toISOString(),
      acceptedAt: e.acceptedAt?.toISOString() ?? null,
      contactUntil: e.acceptedAt
        ? new Date(e.acceptedAt.getTime() + CONTACT_WINDOW_MS).toISOString()
        : null,
      completedAt: e.completedAt?.toISOString() ?? null,
      declinedAt:
        e.status === "declined" ? e.updatedAt.toISOString() : null,
      fromConfirmed: !!e.fromConfirmedAt,
      toConfirmed: !!e.toConfirmedAt,
      fromReview: toRowReview(fromReview),
      toReview: toRowReview(toReview),
    };
  });

  return <ExchangesDashboard rows={rows} />;
}

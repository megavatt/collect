import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { isRequestStatus } from "@/lib/collection-request-input";
import RequestsDashboard, {
  type AdminRequestRow,
} from "@/components/admin/RequestsDashboard";

export const metadata: Metadata = {
  title: "Запросы коллекций — Админка — Собирушка",
  robots: { index: false, follow: false },
};

export default async function AdminRequestsPage() {
  const [requests, collections] = await Promise.all([
    prisma.collectionRequest.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { nickname: true } },
        collection: { select: { title: true, slug: true } },
      },
    }),
    prisma.collection.findMany({
      orderBy: { title: "asc" },
      select: { id: true, title: true },
    }),
  ]);

  const rows: AdminRequestRow[] = requests.map((r) => ({
    id: r.id,
    title: r.title,
    sourceUrl: r.sourceUrl,
    nickname: r.user.nickname ?? "Пользователь",
    status: isRequestStatus(r.status) ? r.status : "new",
    createdAt: r.createdAt.toISOString(),
    collectionTitle: r.collection?.title ?? null,
    collectionSlug: r.collection?.slug ?? null,
    declineReason: r.declineReason,
  }));

  return <RequestsDashboard rows={rows} collections={collections} />;
}
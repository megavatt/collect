import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/exchanges";
import { isRequestStatus, type RequestStatus } from "@/lib/collection-request-input";

export async function countOpenRequests(userId: string): Promise<number> {
  return prisma.collectionRequest.count({ where: { userId, status: "new" } });
}

export interface MyCollectionRequest {
  id: string;
  title: string;
  status: RequestStatus;
  createdAt: Date;
  collection: { title: string; slug: string } | null;
  declineReason: string | null;
}

export async function getMyCollectionRequests(
  userId: string
): Promise<MyCollectionRequest[]> {
  const rows = await prisma.collectionRequest.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: { collection: { select: { title: true, slug: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    status: isRequestStatus(r.status) ? r.status : "new",
    createdAt: r.createdAt,
    collection: r.collection,
    declineReason: r.declineReason,
  }));
}

export type ResolveResult =
  | { ok: true }
  | { ok: false; error: string; status: number };

// Отметка админа: «Добавлена» (с выбором созданной коллекции) или «Отклонена».
// Оба действия отправляют пользователю уведомление в колокольчик
export async function resolveCollectionRequest(
  id: string,
  action:
    | { type: "added"; collectionId: string }
    | { type: "declined"; reason: string | null }
): Promise<ResolveResult> {
  const request = await prisma.collectionRequest.findUnique({ where: { id } });
  if (!request) {
    return { ok: false, error: "Запрос не найден", status: 404 };
  }
  if (request.status !== "new") {
    return { ok: false, error: "Запрос уже обработан", status: 409 };
  }

  if (action.type === "added") {
    const collection = await prisma.collection.findUnique({
      where: { id: action.collectionId },
      select: { slug: true },
    });
    if (!collection) {
      return { ok: false, error: "Коллекция не найдена", status: 404 };
    }
    await prisma.collectionRequest.update({
      where: { id },
      data: { status: "added", collectionId: action.collectionId },
    });
    await createNotification(
      request.userId,
      "collection_request_added",
      `Запрошенная коллекция «${request.title}» добавлена на сайт администратором`,
      `/collections/${collection.slug}`
    );
    return { ok: true };
  }

  const reason = action.reason?.trim() || null;
  await prisma.collectionRequest.update({
    where: { id },
    data: { status: "declined", declineReason: reason },
  });
  await createNotification(
    request.userId,
    "collection_request_declined",
    `Запрос на добавление коллекции «${request.title}» отклонён администратором${reason ? `. Причина: ${reason}` : ""}`,
    "/request-collection"
  );
  return { ok: true };
}
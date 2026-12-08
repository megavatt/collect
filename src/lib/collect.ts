import { prisma } from "@/lib/prisma";
import {
  isItemMark,
  isTrackStatus,
  type ItemMark,
  type TrackStatus,
} from "@/lib/marks";

export interface CollectionCollectState {
  status: TrackStatus | null;
  marks: Record<string, ItemMark>;
}

export async function getCollectionCollectState(
  userId: string,
  collectionId: string
): Promise<CollectionCollectState> {
  const [track, itemMarks] = await Promise.all([
    prisma.userCollection.findUnique({
      where: { userId_collectionId: { userId, collectionId } },
      select: { status: true },
    }),
    prisma.userItem.findMany({
      where: { userId, item: { collectionId } },
      select: { itemId: true, status: true },
    }),
  ]);
  const marks: Record<string, ItemMark> = {};
  for (const m of itemMarks) {
    if (isItemMark(m.status)) marks[m.itemId] = m.status;
  }
  return {
    status: track && isTrackStatus(track.status) ? track.status : null,
    marks,
  };
}

export interface CollectProgress {
  status: TrackStatus;
  collected: number;
}

// Прогресс по всем отслеживаемым коллекциям пользователя (для каталога)
export async function getProgressMap(
  userId: string
): Promise<Record<string, CollectProgress>> {
  const [tracks, marks] = await Promise.all([
    prisma.userCollection.findMany({
      where: { userId },
      select: { collectionId: true, status: true },
    }),
    prisma.userItem.findMany({
      where: { userId, status: { in: ["have", "trade"] } },
      select: { item: { select: { collectionId: true } } },
    }),
  ]);
  const collected: Record<string, number> = {};
  for (const m of marks) {
    const id = m.item.collectionId;
    collected[id] = (collected[id] ?? 0) + 1;
  }
  const result: Record<string, CollectProgress> = {};
  for (const t of tracks) {
    if (!isTrackStatus(t.status)) continue;
    result[t.collectionId] = {
      status: t.status,
      collected: collected[t.collectionId] ?? 0,
    };
  }
  return result;
}

// Сколько пользователей собирают каждую коллекцию: «Собираю» + «Собрал»
// (лейбл «Собирают» в каталоге)
export async function getCollectingCounts(): Promise<Record<string, number>> {
  const rows = await prisma.userCollection.groupBy({
    by: ["collectionId"],
    where: { status: { in: ["collecting", "completed"] } },
    _count: { _all: true },
  });
  const counts: Record<string, number> = {};
  for (const row of rows) counts[row.collectionId] = row._count._all;
  return counts;
}

export interface MyCollectionEntry {
  slug: string;
  title: string;
  coverImage: string;
  status: TrackStatus;
  collected: number;
  total: number;
}

export async function getMyCollections(
  userId: string
): Promise<MyCollectionEntry[]> {
  const tracks = await prisma.userCollection.findMany({
    where: { userId },
    include: {
      collection: {
        select: {
          slug: true,
          title: true,
          coverImage: true,
          _count: { select: { items: true } },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });
  const marks = await prisma.userItem.findMany({
    where: { userId, status: { in: ["have", "trade"] } },
    select: { item: { select: { collectionId: true } } },
  });
  const collected: Record<string, number> = {};
  for (const m of marks) {
    const id = m.item.collectionId;
    collected[id] = (collected[id] ?? 0) + 1;
  }
  const entries: MyCollectionEntry[] = [];
  for (const t of tracks) {
    if (!isTrackStatus(t.status)) continue;
    entries.push({
      slug: t.collection.slug,
      title: t.collection.title,
      coverImage: t.collection.coverImage,
      status: t.status,
      collected: collected[t.collectionId] ?? 0,
      total: t.collection._count.items,
    });
  }
  return entries;
}

import { prisma } from "@/lib/prisma";
import {
  isTrackStatus,
  type ItemFlags,
  type TrackStatus,
} from "@/lib/marks";

export interface CollectionCollectState {
  status: TrackStatus | null;
  marks: Record<string, ItemFlags>;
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
      select: { itemId: true, have: true, trade: true, want: true },
    }),
  ]);
  const marks: Record<string, ItemFlags> = {};
  for (const m of itemMarks) {
    const flags: ItemFlags = {};
    if (m.have) flags.have = true;
    if (m.trade) flags.trade = true;
    if (m.want) flags.want = true;
    if (Object.keys(flags).length > 0) marks[m.itemId] = flags;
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
      where: { userId, have: true },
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

// Редкость предмета: индекс спроса/предложения = ищут / (есть или меняю + 1).
// Предложение — существует экземпляр: «Есть» или «Меняю» (в т.ч. дубликат).
// Минимум участников отсекает малые выборки («1 из 3»), минимум ищущих —
// единичные отметки; «+1» сглаживает деление на ноль.
const RARITY_MIN_INDEX = 3;
const RARITY_MIN_WANT = 5;
const RARITY_MIN_USERS = 10;

// Плашка «Редкий»: не больше одной на каждые 6 предметов (минимум одна),
// среди прошедших пороги выбираются предметы с наибольшим индексом
export async function getRareItemIds(
  collectionId: string,
  itemCount: number
): Promise<string[]> {
  const marks = await prisma.userItem.findMany({
    where: { item: { collectionId } },
    select: { itemId: true, userId: true, have: true, trade: true, want: true },
  });
  const users = new Set(marks.map((m) => m.userId));
  if (users.size < RARITY_MIN_USERS) return [];

  const stats = new Map<string, { want: number; supply: number }>();
  for (const m of marks) {
    const s = stats.get(m.itemId) ?? { want: 0, supply: 0 };
    if (m.want) s.want += 1;
    if (m.have || m.trade) s.supply += 1;
    stats.set(m.itemId, s);
  }

  const limit = Math.max(1, Math.floor(itemCount / 6));
  return [...stats.entries()]
    .map(([itemId, s]) => ({
      itemId,
      want: s.want,
      index: s.want / (s.supply + 1),
    }))
    .filter((r) => r.want >= RARITY_MIN_WANT && r.index >= RARITY_MIN_INDEX)
    .sort((a, b) => b.index - a.index || b.want - a.want)
    .slice(0, limit)
    .map((r) => r.itemId);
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
    where: { userId, have: true },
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

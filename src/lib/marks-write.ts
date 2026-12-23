import { prisma } from "@/lib/prisma";
import {
  isTrackStatus,
  toItemFlags,
  type ItemFlags,
  type ItemMark,
  type TrackStatus,
} from "@/lib/marks";

// Запись отметок предметов и статусов сбора; вынесено из API-роутов,
// чтобы покрываться смоук-тестами на копии базы (роуты завязаны на cookies())

export async function applyItemMark(
  userId: string,
  item: { id: string; collectionId: string },
  mark: ItemMark,
  on: boolean
): Promise<{
  flags: { have: boolean; trade: boolean; want: boolean };
  trackStatus: TrackStatus | null;
}> {
  const existing = await prisma.userItem.findUnique({
    where: { userId_itemId: { userId, itemId: item.id } },
    select: { have: true, trade: true, want: true },
  });
  const flags = {
    have: existing?.have ?? false,
    trade: existing?.trade ?? false,
    want: existing?.want ?? false,
  };
  flags[mark] = on;

  if (!flags.have && !flags.trade && !flags.want) {
    await prisma.userItem.deleteMany({
      where: { userId, itemId: item.id },
    });
  } else {
    await prisma.userItem.upsert({
      where: { userId_itemId: { userId, itemId: item.id } },
      create: { userId, itemId: item.id, ...flags },
      update: flags,
    });
  }

  // «Ищу»/«Меняю» автоматически включают «Собираю», если статус ещё не выбран;
  // уже выбранный статус («Собираю»/«Собрал») не трогаем (update: {})
  if (on && (mark === "want" || mark === "trade")) {
    await prisma.userCollection.upsert({
      where: {
        userId_collectionId: { userId, collectionId: item.collectionId },
      },
      create: { userId, collectionId: item.collectionId, status: "collecting" },
      update: {},
    });
  }

  const track = await prisma.userCollection.findUnique({
    where: {
      userId_collectionId: { userId, collectionId: item.collectionId },
    },
    select: { status: true },
  });
  return { flags, trackStatus: (track?.status as TrackStatus) ?? null };
}

export async function setTrackStatus(
  userId: string,
  collectionId: string,
  status: TrackStatus | "none"
): Promise<{ status: TrackStatus | null }> {
  if (status === "none") {
    await prisma.userCollection.deleteMany({ where: { userId, collectionId } });
    return { status: null };
  }
  await prisma.userCollection.upsert({
    where: { userId_collectionId: { userId, collectionId } },
    create: { userId, collectionId, status },
    update: { status },
  });
  return { status };
}

const MAX_COLLECTIONS = 500;
const MAX_ITEMS = 5000;

interface MergeEntry {
  status?: TrackStatus;
  items: Record<string, ItemFlags>;
}

// Слияние локальных отметок после входа: профильные отметки важнее,
// локальные только заполняют то, чего в профиле ещё нет (update: {})
export async function mergeLocalMarks(
  userId: string,
  collections: unknown
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (
    !collections ||
    typeof collections !== "object" ||
    Array.isArray(collections)
  ) {
    return { ok: false, error: "Некорректные данные" };
  }

  const entries: Array<[string, MergeEntry]> = [];
  let itemCount = 0;
  for (const [collectionId, raw] of Object.entries(collections)) {
    if (!raw || typeof raw !== "object") continue;
    const { status, items } = raw as Partial<MergeEntry>;
    const validItems: Record<string, ItemFlags> = {};
    if (items && typeof items === "object") {
      for (const [itemId, rawFlags] of Object.entries(items)) {
        const flags = toItemFlags(rawFlags);
        if (flags) validItems[itemId] = flags;
      }
    }
    const entry: MergeEntry = {
      ...(isTrackStatus(status) ? { status } : {}),
      items: validItems,
    };
    if (!entry.status && Object.keys(entry.items).length === 0) continue;
    entries.push([collectionId, entry]);
    itemCount += Object.keys(entry.items).length;
  }
  if (entries.length === 0) return { ok: true };
  if (entries.length > MAX_COLLECTIONS || itemCount > MAX_ITEMS) {
    return { ok: false, error: "Слишком много данных" };
  }

  const collectionIds = entries.map(([id]) => id);
  const itemIds = entries.flatMap(([, entry]) => Object.keys(entry.items));
  const [existingCollections, existingItems] = await Promise.all([
    prisma.collection.findMany({
      where: { id: { in: collectionIds } },
      select: { id: true },
    }),
    itemIds.length > 0
      ? prisma.item.findMany({
          where: { id: { in: itemIds } },
          select: { id: true, collectionId: true },
        })
      : Promise.resolve([]),
  ]);
  const validCollectionIds = new Set(existingCollections.map((c) => c.id));
  const itemCollection = new Map(existingItems.map((i) => [i.id, i.collectionId]));

  const ops = [];
  for (const [collectionId, entry] of entries) {
    if (!validCollectionIds.has(collectionId)) continue;
    if (entry.status) {
      ops.push(
        prisma.userCollection.upsert({
          where: { userId_collectionId: { userId, collectionId } },
          create: { userId, collectionId, status: entry.status },
          update: {},
        })
      );
    }
    for (const [itemId, flags] of Object.entries(entry.items)) {
      if (itemCollection.get(itemId) !== collectionId) continue;
      ops.push(
        prisma.userItem.upsert({
          where: { userId_itemId: { userId, itemId } },
          create: { userId, itemId, ...flags },
          update: {},
        })
      );
    }
  }
  if (ops.length > 0) await prisma.$transaction(ops);
  return { ok: true };
}

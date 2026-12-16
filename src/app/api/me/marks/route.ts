import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import {
  isTrackStatus,
  toItemFlags,
  type ItemFlags,
  type TrackStatus,
} from "@/lib/marks";

const MAX_COLLECTIONS = 500;
const MAX_ITEMS = 5000;

interface MergeEntry {
  status?: TrackStatus;
  items: Record<string, ItemFlags>;
}

// Слияние локальных отметок после входа: профильные отметки важнее,
// локальные только заполняют то, чего в профиле ещё нет (update: {})
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Нужно войти" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const collections = body?.collections;
  if (!collections || typeof collections !== "object" || Array.isArray(collections)) {
    return Response.json({ error: "Некорректные данные" }, { status: 400 });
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
  if (entries.length === 0) return Response.json({ ok: true });
  if (entries.length > MAX_COLLECTIONS || itemCount > MAX_ITEMS) {
    return Response.json({ error: "Слишком много данных" }, { status: 400 });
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
          where: { userId_collectionId: { userId: user.id, collectionId } },
          create: { userId: user.id, collectionId, status: entry.status },
          update: {},
        })
      );
    }
    for (const [itemId, flags] of Object.entries(entry.items)) {
      if (itemCollection.get(itemId) !== collectionId) continue;
      ops.push(
        prisma.userItem.upsert({
          where: { userId_itemId: { userId: user.id, itemId } },
          create: { userId: user.id, itemId, ...flags },
          update: {},
        })
      );
    }
  }
  if (ops.length > 0) await prisma.$transaction(ops);
  return Response.json({ ok: true });
}

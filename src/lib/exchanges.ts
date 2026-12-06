import { prisma } from "@/lib/prisma";
import { decryptContact } from "@/lib/crypto";
import { isTrackStatus, type TrackStatus } from "@/lib/marks";

// Контакт участников принятого обмена открыт 3 дня, потом обмен уходит в архив
export const CONTACT_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

export type ExchangeTab = "find" | "incoming" | "outgoing" | "archive";

export function isExchangeTab(value: unknown): value is ExchangeTab {
  return (
    value === "find" ||
    value === "incoming" ||
    value === "outgoing" ||
    value === "archive"
  );
}

export interface ExchangeItemInfo {
  id: string;
  name: string;
  image: string;
}

export interface ExchangeCollectionInfo {
  id: string;
  slug: string;
  title: string;
  coverImage: string;
}

export interface ExchangePersonInfo {
  id: string;
  nickname: string;
  city: string;
  avatar: string | null;
}

export type PartnerExchangeState = "none" | "outgoing" | "incoming" | "active";

export interface ExchangePartner {
  user: ExchangePersonInfo;
  wants: ExchangeItemInfo[];
  trades: ExchangeItemInfo[];
  exchangeState: PartnerExchangeState;
  exchangeDirection: "incoming" | "outgoing" | null;
}

export interface ExchangeCard {
  id: string;
  status: "pending" | "accepted";
  collection: ExchangeCollectionInfo;
  counterpart: ExchangePersonInfo;
  wants: ExchangeItemInfo[];
  trades: ExchangeItemInfo[];
  contact: string | null;
  contactUntil: Date | null;
  createdAt: Date;
  acceptedAt: Date | null;
}

export interface ArchivedExchange {
  id: string;
  direction: "incoming" | "outgoing";
  collection: ExchangeCollectionInfo;
  counterpart: ExchangePersonInfo;
  acceptedAt: Date;
}

export function contactDeadline(acceptedAt: Date): Date {
  return new Date(acceptedAt.getTime() + CONTACT_WINDOW_MS);
}

export function isContactWindowOpen(acceptedAt: Date | null): boolean {
  return (
    !!acceptedAt && acceptedAt.getTime() + CONTACT_WINDOW_MS > Date.now()
  );
}

const COLLECTION_SELECT = {
  id: true,
  slug: true,
  title: true,
  coverImage: true,
} as const;

const PERSON_SELECT = {
  id: true,
  nickname: true,
  city: true,
  avatar: true,
} as const;

// Коллекции пользователя со статусом «Собираю»/«Собрал» — выбор для обмена
export async function getExchangeCollections(
  userId: string
): Promise<(ExchangeCollectionInfo & { status: TrackStatus })[]> {
  const tracks = await prisma.userCollection.findMany({
    where: { userId },
    include: { collection: { select: COLLECTION_SELECT } },
    orderBy: { updatedAt: "desc" },
  });
  const result: (ExchangeCollectionInfo & { status: TrackStatus })[] = [];
  for (const t of tracks) {
    if (!isTrackStatus(t.status)) continue;
    result.push({ ...t.collection, status: t.status });
  }
  return result;
}

function itemInfo(m: {
  item: { id: string; name: string; image: string; position: number };
}): ExchangeItemInfo {
  return { id: m.item.id, name: m.item.name, image: m.item.image };
}

// Партнёры: пользователи с отметкой «Ищу» по коллекции и заполненным контактом
export async function getPartners(
  userId: string,
  collectionId: string
): Promise<ExchangePartner[]> {
  const wantMarks = await prisma.userItem.findMany({
    where: {
      status: "want",
      item: { collectionId },
      userId: { not: userId },
      user: {
        contactEnc: { not: null },
        nickname: { not: null },
        city: { not: null },
      },
    },
    select: {
      userId: true,
      user: { select: PERSON_SELECT },
      item: { select: { id: true, name: true, image: true, position: true } },
    },
  });
  if (wantMarks.length === 0) return [];

  const byUser = new Map<
    string,
    { user: ExchangePersonInfo; wants: ExchangeItemInfo[] }
  >();
  for (const m of wantMarks) {
    if (!m.user.nickname || !m.user.city) continue;
    let entry = byUser.get(m.userId);
    if (!entry) {
      entry = {
        user: {
          id: m.user.id,
          nickname: m.user.nickname,
          city: m.user.city,
          avatar: m.user.avatar,
        },
        wants: [],
      };
      byUser.set(m.userId, entry);
    }
    entry.wants.push(itemInfo(m));
  }
  const partnerIds = [...byUser.keys()];

  const [tradeMarks, exchanges] = await Promise.all([
    prisma.userItem.findMany({
      where: {
        status: "trade",
        item: { collectionId },
        userId: { in: partnerIds },
      },
      select: {
        userId: true,
        item: { select: { id: true, name: true, image: true, position: true } },
      },
    }),
    prisma.exchange.findMany({
      where: {
        collectionId,
        status: { in: ["pending", "accepted"] },
        OR: [
          { fromUserId: userId, toUserId: { in: partnerIds } },
          { fromUserId: { in: partnerIds }, toUserId: userId },
        ],
      },
      select: {
        fromUserId: true,
        toUserId: true,
        status: true,
        acceptedAt: true,
      },
    }),
  ]);

  const tradesByUser = new Map<string, ExchangeItemInfo[]>();
  for (const m of tradeMarks) {
    const list = tradesByUser.get(m.userId) ?? [];
    list.push(itemInfo(m));
    tradesByUser.set(m.userId, list);
  }

  const stateByUser = new Map<
    string,
    { state: PartnerExchangeState; direction: "incoming" | "outgoing" }
  >();
  for (const e of exchanges) {
    const otherId = e.fromUserId === userId ? e.toUserId : e.fromUserId;
    const direction = e.fromUserId === userId ? "outgoing" : "incoming";
    if (e.status === "pending") {
      stateByUser.set(otherId, {
        state: direction === "outgoing" ? "outgoing" : "incoming",
        direction,
      });
    } else if (isContactWindowOpen(e.acceptedAt)) {
      stateByUser.set(otherId, { state: "active", direction });
    }
  }

  const partners: ExchangePartner[] = [];
  for (const [id, entry] of byUser) {
    const state = stateByUser.get(id);
    partners.push({
      user: entry.user,
      wants: entry.wants,
      trades: tradesByUser.get(id) ?? [],
      exchangeState: state?.state ?? "none",
      exchangeDirection: state?.direction ?? null,
    });
  }
  partners.sort(
    (a, b) =>
      b.wants.length - a.wants.length ||
      a.user.nickname.localeCompare(b.user.nickname, "ru")
  );
  return partners;
}

async function getCounterpartMarks(
  pairs: { userId: string; collectionId: string }[]
): Promise<Map<string, { wants: ExchangeItemInfo[]; trades: ExchangeItemInfo[] }>> {
  const result = new Map<
    string,
    { wants: ExchangeItemInfo[]; trades: ExchangeItemInfo[] }
  >();
  if (pairs.length === 0) return result;
  const marks = await prisma.userItem.findMany({
    where: {
      userId: { in: [...new Set(pairs.map((p) => p.userId))] },
      status: { in: ["want", "trade"] },
      item: {
        collectionId: { in: [...new Set(pairs.map((p) => p.collectionId))] },
      },
    },
    select: {
      userId: true,
      status: true,
      item: {
        select: {
          id: true,
          name: true,
          image: true,
          position: true,
          collectionId: true,
        },
      },
    },
  });
  const pairSet = new Set(
    pairs.map((p) => `${p.userId}:${p.collectionId}`)
  );
  for (const m of marks) {
    const key = `${m.userId}:${m.item.collectionId}`;
    if (!pairSet.has(key)) continue;
    let entry = result.get(key);
    if (!entry) {
      entry = { wants: [], trades: [] };
      result.set(key, entry);
    }
    if (m.status === "want") entry.wants.push(itemInfo(m));
    else entry.trades.push(itemInfo(m));
  }
  return result;
}

// Входящие/исходящие: ожидающие ответа и принятые с открытым контактом
export async function getExchangeCards(
  userId: string,
  direction: "incoming" | "outgoing"
): Promise<ExchangeCard[]> {
  const exchanges = await prisma.exchange.findMany({
    where: {
      ...(direction === "incoming"
        ? { toUserId: userId }
        : { fromUserId: userId }),
      status: { in: ["pending", "accepted"] },
    },
    include: {
      collection: { select: COLLECTION_SELECT },
      fromUser: { select: { ...PERSON_SELECT, contactEnc: true } },
      toUser: { select: { ...PERSON_SELECT, contactEnc: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const visible = exchanges.filter(
    (e) => e.status === "pending" || isContactWindowOpen(e.acceptedAt)
  );
  const marks = await getCounterpartMarks(
    visible.map((e) => ({
      userId: direction === "incoming" ? e.fromUserId : e.toUserId,
      collectionId: e.collectionId,
    }))
  );

  const cards: ExchangeCard[] = visible.map((e) => {
    const counterpart = direction === "incoming" ? e.fromUser : e.toUser;
    const accepted = e.status === "accepted";
    const open = accepted && isContactWindowOpen(e.acceptedAt);
    const key = `${counterpart.id}:${e.collectionId}`;
    const m = marks.get(key);
    return {
      id: e.id,
      status: accepted ? "accepted" : "pending",
      collection: e.collection,
      counterpart: {
        id: counterpart.id,
        nickname: counterpart.nickname ?? "Пользователь",
        city: counterpart.city ?? "",
        avatar: counterpart.avatar,
      },
      wants: m?.wants ?? [],
      trades: m?.trades ?? [],
      contact:
        open && counterpart.contactEnc
          ? decryptContact(counterpart.contactEnc)
          : null,
      contactUntil:
        open && e.acceptedAt ? contactDeadline(e.acceptedAt) : null,
      createdAt: e.createdAt,
      acceptedAt: e.acceptedAt,
    };
  });
  cards.sort(
    (a, b) =>
      (a.status === "pending" ? 0 : 1) - (b.status === "pending" ? 0 : 1) ||
      b.createdAt.getTime() - a.createdAt.getTime()
  );
  return cards;
}

export async function getArchivedExchanges(
  userId: string
): Promise<ArchivedExchange[]> {
  const cutoff = new Date(Date.now() - CONTACT_WINDOW_MS);
  const exchanges = await prisma.exchange.findMany({
    where: {
      status: "accepted",
      acceptedAt: { lt: cutoff },
      OR: [{ fromUserId: userId }, { toUserId: userId }],
    },
    include: {
      collection: { select: COLLECTION_SELECT },
      fromUser: { select: PERSON_SELECT },
      toUser: { select: PERSON_SELECT },
    },
    orderBy: { acceptedAt: "desc" },
  });
  return exchanges.map((e) => {
    const direction = e.fromUserId === userId ? "outgoing" : "incoming";
    const counterpart = direction === "outgoing" ? e.toUser : e.fromUser;
    return {
      id: e.id,
      direction,
      collection: e.collection,
      counterpart: {
        id: counterpart.id,
        nickname: counterpart.nickname ?? "Пользователь",
        city: counterpart.city ?? "",
        avatar: counterpart.avatar,
      },
      acceptedAt: e.acceptedAt as Date,
    };
  });
}

export async function getIncomingPendingCount(userId: string): Promise<number> {
  return prisma.exchange.count({
    where: { toUserId: userId, status: "pending" },
  });
}

// Активное предложение или принятый обмен между парой по коллекции (в любую сторону)
export async function findOpenExchangeBetween(
  userA: string,
  userB: string,
  collectionId: string
) {
  const exchanges = await prisma.exchange.findMany({
    where: {
      collectionId,
      status: { in: ["pending", "accepted"] },
      OR: [
        { fromUserId: userA, toUserId: userB },
        { fromUserId: userB, toUserId: userA },
      ],
    },
    select: {
      id: true,
      fromUserId: true,
      toUserId: true,
      status: true,
      acceptedAt: true,
    },
  });
  return (
    exchanges.find(
      (e) => e.status === "pending" || isContactWindowOpen(e.acceptedAt)
    ) ?? null
  );
}

export type NotificationKind =
  | "exchange_new"
  | "exchange_accepted"
  | "exchange_declined";

export async function createNotification(
  userId: string,
  kind: NotificationKind,
  text: string,
  link: string
): Promise<void> {
  await prisma.notification.create({
    data: { userId, kind, text, link },
  });
  const stale = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    skip: 10,
    select: { id: true },
  });
  if (stale.length > 0) {
    await prisma.notification.deleteMany({
      where: { id: { in: stale.map((n) => n.id) } },
    });
  }
}

export async function getNotifications(userId: string) {
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        kind: true,
        text: true,
        link: true,
        read: true,
        createdAt: true,
      },
    }),
    prisma.notification.count({ where: { userId, read: false } }),
  ]);
  return { items, unread };
}
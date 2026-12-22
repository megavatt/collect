import { prisma } from "@/lib/prisma";
import { decryptContact } from "@/lib/crypto";
import { isTrackStatus, type TrackStatus } from "@/lib/marks";
import { parseDeliveryServices } from "@/lib/delivery";
import {
  getRatingCounts,
  emptyRating,
  type UserRatingCounts,
} from "@/lib/reviews";
import { sendVkPush } from "@/lib/vk-notify";

// Контакт участников принятого обмена открыт 3 дня, потом обмен уходит в архив.
// Если оба участника подтвердили «Обмен состоялся» (completedAt) — архив сразу.
// На ответ на предложение даётся 7 дней: без ответа оно истекает и уходит
// в архив (статус pending не меняется, истечение вычисляется из createdAt)
export const CONTACT_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
export const PENDING_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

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
  deliveryServices: string[];
  rating: UserRatingCounts;
}

export type PartnerExchangeState = "none" | "outgoing" | "incoming" | "active";

// Пересечение отметок партнёра с моими: give — его «Ищет» ∩ моё «Меняю»,
// get — его «Меняет» ∩ моё «Ищу»
export interface ExchangeMatch {
  give: number;
  get: number;
  wantIds: string[];
  tradeIds: string[];
}

export interface ExchangePartner {
  user: ExchangePersonInfo;
  wants: ExchangeItemInfo[];
  trades: ExchangeItemInfo[];
  match: ExchangeMatch;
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
  match: ExchangeMatch;
  message: string | null;
  // Снимок предложения на момент отправки: что отправитель отдаёт / хочет получить
  offerGive: ExchangeItemInfo[];
  offerGet: ExchangeItemInfo[];
  contact: string | null;
  contactUntil: Date | null;
  createdAt: Date;
  acceptedAt: Date | null;
  myConfirmed: boolean;
  partnerConfirmed: boolean;
}

export interface ArchivedExchange {
  id: string;
  direction: "incoming" | "outgoing";
  collection: ExchangeCollectionInfo;
  counterpart: ExchangePersonInfo;
  acceptedAt: Date | null;
  createdAt: Date;
  // Предложение осталось без ответа 7 дней и истекло
  unanswered: boolean;
  completed: boolean;
  myConfirmed: boolean;
  partnerConfirmed: boolean;
  myReview: { value: number; text: string | null } | null;
}

export function contactDeadline(acceptedAt: Date): Date {
  return new Date(acceptedAt.getTime() + CONTACT_WINDOW_MS);
}

export function isContactWindowOpen(acceptedAt: Date | null): boolean {
  return (
    !!acceptedAt && acceptedAt.getTime() + CONTACT_WINDOW_MS > Date.now()
  );
}

export function isPendingExpired(createdAt: Date): boolean {
  return createdAt.getTime() + PENDING_WINDOW_MS <= Date.now();
}

// Снимок предложения на момент отправки: что отправитель может отдать
// (его «Меняю» ∩ «Ищу» получателя) и хочет получить (его «Ищу» ∩ «Меняю»)
export async function computeOfferSnapshot(
  fromUserId: string,
  toUserId: string,
  collectionId: string
): Promise<{ give: string[]; get: string[] }> {
  const marks = await prisma.userItem.findMany({
    where: {
      userId: { in: [fromUserId, toUserId] },
      OR: [{ want: true }, { trade: true }],
      item: { collectionId },
    },
    select: { userId: true, itemId: true, want: true, trade: true },
  });
  const toWants = new Set(
    marks.filter((m) => m.userId === toUserId && m.want).map((m) => m.itemId)
  );
  const toTrades = new Set(
    marks.filter((m) => m.userId === toUserId && m.trade).map((m) => m.itemId)
  );
  return {
    give: marks
      .filter((m) => m.userId === fromUserId && m.trade && toWants.has(m.itemId))
      .map((m) => m.itemId),
    get: marks
      .filter((m) => m.userId === fromUserId && m.want && toTrades.has(m.itemId))
      .map((m) => m.itemId),
  };
}

function parseOfferIds(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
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
  deliveryServices: true,
} as const;

type PersonRow = {
  id: string;
  nickname: string | null;
  city: string | null;
  avatar: string | null;
  deliveryServices: string | null;
};

function personInfo(
  u: PersonRow,
  ratings: Map<string, UserRatingCounts>
): ExchangePersonInfo {
  return {
    id: u.id,
    nickname: u.nickname ?? "Пользователь",
    city: u.city ?? "",
    avatar: u.avatar,
    deliveryServices: parseDeliveryServices(u.deliveryServices),
    rating: ratings.get(u.id) ?? emptyRating(),
  };
}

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

function matchMarks(
  wants: ExchangeItemInfo[],
  trades: ExchangeItemInfo[],
  myWants: Set<string>,
  myTrades: Set<string>
): ExchangeMatch {
  const wantIds = wants.filter((w) => myTrades.has(w.id)).map((w) => w.id);
  const tradeIds = trades.filter((t) => myWants.has(t.id)).map((t) => t.id);
  return { give: wantIds.length, get: tradeIds.length, wantIds, tradeIds };
}

function splitMyMarks(marks: { want: boolean; trade: boolean; itemId: string }[]) {
  return {
    myWants: new Set(marks.filter((m) => m.want).map((m) => m.itemId)),
    myTrades: new Set(marks.filter((m) => m.trade).map((m) => m.itemId)),
  };
}

// Мои отметки «Ищу»/«Меняю» по коллекции — для подсказки в подборе
export async function getMyMarkCounts(
  userId: string,
  collectionId: string
): Promise<{ want: number; trade: number }> {
  const marks = await prisma.userItem.findMany({
    where: {
      userId,
      OR: [{ want: true }, { trade: true }],
      item: { collectionId },
    },
    select: { want: true, trade: true },
  });
  return {
    want: marks.filter((m) => m.want).length,
    trade: marks.filter((m) => m.trade).length,
  };
}

// Обратный подбор: мои предметы «Есть» без «Меняю», которые ищут другие.
// Подсказка владельцу: спрос на его предметы — повод отметить дубликаты «Меняю»
export interface DemandItem {
  id: string;
  name: string;
  image: string;
  seekerIds: string[];
}

export interface CollectionDemand {
  collection: ExchangeCollectionInfo;
  items: DemandItem[];
  seekers: number;
}

export async function getDemandForMyItems(
  userId: string,
  collectionId?: string
): Promise<CollectionDemand[]> {
  const mine = await prisma.userItem.findMany({
    where: {
      userId,
      have: true,
      trade: false,
      ...(collectionId ? { item: { collectionId } } : {}),
    },
    select: {
      item: {
        select: {
          id: true,
          name: true,
          image: true,
          position: true,
          collection: { select: COLLECTION_SELECT },
        },
      },
    },
  });
  if (mine.length === 0) return [];

  const wants = await prisma.userItem.findMany({
    where: {
      want: true,
      itemId: { in: mine.map((m) => m.item.id) },
      userId: { not: userId },
    },
    select: { userId: true, itemId: true },
  });
  const seekersByItem = new Map<string, Set<string>>();
  for (const w of wants) {
    let set = seekersByItem.get(w.itemId);
    if (!set) {
      set = new Set();
      seekersByItem.set(w.itemId, set);
    }
    set.add(w.userId);
  }

  const byCollection = new Map<string, CollectionDemand>();
  const positions = new Map<string, number>();
  for (const m of mine) {
    const seekers = seekersByItem.get(m.item.id);
    if (!seekers) continue;
    positions.set(m.item.id, m.item.position);
    const coll = m.item.collection;
    let entry = byCollection.get(coll.id);
    if (!entry) {
      entry = { collection: coll, items: [], seekers: 0 };
      byCollection.set(coll.id, entry);
    }
    entry.items.push({
      id: m.item.id,
      name: m.item.name,
      image: m.item.image,
      seekerIds: [...seekers],
    });
  }

  const result = [...byCollection.values()];
  for (const entry of result) {
    entry.items.sort(
      (a, b) =>
        b.seekerIds.length - a.seekerIds.length ||
        (positions.get(a.id) ?? 0) - (positions.get(b.id) ?? 0)
    );
    entry.seekers = new Set(entry.items.flatMap((i) => i.seekerIds)).size;
  }
  result.sort(
    (a, b) => b.seekers - a.seekers || b.items.length - a.items.length
  );
  return result;
}

// Партнёры: пользователи с отметкой «Ищу» по коллекции и заполненным контактом
export async function getPartners(
  userId: string,
  collectionId: string
): Promise<ExchangePartner[]> {
  const wantMarks = await prisma.userItem.findMany({
    where: {
      want: true,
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
    { user: PersonRow; wants: ExchangeItemInfo[] }
  >();
  for (const m of wantMarks) {
    if (!m.user.nickname || !m.user.city) continue;
    let entry = byUser.get(m.userId);
    if (!entry) {
      entry = { user: m.user, wants: [] };
      byUser.set(m.userId, entry);
    }
    entry.wants.push(itemInfo(m));
  }
  const partnerIds = [...byUser.keys()];

  const [tradeMarks, exchanges, ratings, myMarks] = await Promise.all([
    prisma.userItem.findMany({
      where: {
        trade: true,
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
        createdAt: true,
        acceptedAt: true,
        completedAt: true,
      },
    }),
    getRatingCounts(partnerIds),
    prisma.userItem.findMany({
      where: {
        userId,
        OR: [{ want: true }, { trade: true }],
        item: { collectionId },
      },
      select: { want: true, trade: true, itemId: true },
    }),
  ]);
  const { myWants, myTrades } = splitMyMarks(myMarks);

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
      if (isPendingExpired(e.createdAt)) continue;
      stateByUser.set(otherId, {
        state: direction === "outgoing" ? "outgoing" : "incoming",
        direction,
      });
    } else if (!e.completedAt && isContactWindowOpen(e.acceptedAt)) {
      stateByUser.set(otherId, { state: "active", direction });
    }
  }

  const partners: ExchangePartner[] = [];
  for (const [id, entry] of byUser) {
    const state = stateByUser.get(id);
    const trades = tradesByUser.get(id) ?? [];
    partners.push({
      user: personInfo(entry.user, ratings),
      wants: entry.wants,
      trades,
      match: matchMarks(entry.wants, trades, myWants, myTrades),
      exchangeState: state?.state ?? "none",
      exchangeDirection: state?.direction ?? null,
    });
  }
  partners.sort(
    (a, b) =>
      b.match.give + b.match.get - (a.match.give + a.match.get) ||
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
      OR: [{ want: true }, { trade: true }],
      item: {
        collectionId: { in: [...new Set(pairs.map((p) => p.collectionId))] },
      },
    },
    select: {
      userId: true,
      want: true,
      trade: true,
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
    // Флаги независимы: один предмет может быть и «Ищу», и «Меняю»
    if (m.want) entry.wants.push(itemInfo(m));
    if (m.trade) entry.trades.push(itemInfo(m));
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

  const visible = exchanges.filter((e) =>
    e.status === "pending"
      ? !isPendingExpired(e.createdAt)
      : !e.completedAt && isContactWindowOpen(e.acceptedAt)
  );
  const counterpartIds = visible.map((e) =>
    direction === "incoming" ? e.fromUserId : e.toUserId
  );
  const collectionIds = [...new Set(visible.map((e) => e.collectionId))];
  const offerItemIds = new Set<string>();
  for (const e of visible) {
    for (const id of parseOfferIds(e.offerGive)) offerItemIds.add(id);
    for (const id of parseOfferIds(e.offerGet)) offerItemIds.add(id);
  }
  const [marks, ratings, myMarks, offerItems] = await Promise.all([
    getCounterpartMarks(
      visible.map((e) => ({
        userId: direction === "incoming" ? e.fromUserId : e.toUserId,
        collectionId: e.collectionId,
      }))
    ),
    getRatingCounts(counterpartIds),
    prisma.userItem.findMany({
      where: {
        userId,
        OR: [{ want: true }, { trade: true }],
        item: { collectionId: { in: collectionIds } },
      },
      select: {
        want: true,
        trade: true,
        itemId: true,
        item: { select: { collectionId: true } },
      },
    }),
    offerItemIds.size > 0
      ? prisma.item.findMany({
          where: { id: { in: [...offerItemIds] } },
          select: { id: true, name: true, image: true, position: true },
        })
      : Promise.resolve([]),
  ]);
  const offerItemById = new Map(offerItems.map((it) => [it.id, it]));
  const offerInfos = (ids: string[]): ExchangeItemInfo[] =>
    ids
      .map((id) => offerItemById.get(id))
      .filter((it): it is NonNullable<typeof it> => !!it)
      .map((it) => itemInfo({ item: it }));
  const myMarksByCollection = new Map<
    string,
    { want: boolean; trade: boolean; itemId: string }[]
  >();
  for (const m of myMarks) {
    const list = myMarksByCollection.get(m.item.collectionId) ?? [];
    list.push(m);
    myMarksByCollection.set(m.item.collectionId, list);
  }

  const cards: ExchangeCard[] = visible.map((e) => {
    const counterpart = direction === "incoming" ? e.fromUser : e.toUser;
    const accepted = e.status === "accepted";
    const open = accepted && isContactWindowOpen(e.acceptedAt);
    const key = `${counterpart.id}:${e.collectionId}`;
    const m = marks.get(key);
    const { myWants, myTrades } = splitMyMarks(
      myMarksByCollection.get(e.collectionId) ?? []
    );
    const wants = m?.wants ?? [];
    const trades = m?.trades ?? [];
    return {
      id: e.id,
      status: accepted ? "accepted" : "pending",
      collection: e.collection,
      counterpart: personInfo(counterpart, ratings),
      wants,
      trades,
      match: matchMarks(wants, trades, myWants, myTrades),
      message: e.message,
      offerGive: offerInfos(parseOfferIds(e.offerGive)),
      offerGet: offerInfos(parseOfferIds(e.offerGet)),
      contact:
        open && counterpart.contactEnc
          ? decryptContact(counterpart.contactEnc)
          : null,
      contactUntil:
        open && e.acceptedAt ? contactDeadline(e.acceptedAt) : null,
      createdAt: e.createdAt,
      acceptedAt: e.acceptedAt,
      myConfirmed:
        direction === "incoming" ? !!e.toConfirmedAt : !!e.fromConfirmedAt,
      partnerConfirmed:
        direction === "incoming" ? !!e.fromConfirmedAt : !!e.toConfirmedAt,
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
  const contactCutoff = new Date(Date.now() - CONTACT_WINDOW_MS);
  const pendingCutoff = new Date(Date.now() - PENDING_WINDOW_MS);
  const exchanges = await prisma.exchange.findMany({
    where: {
      OR: [{ fromUserId: userId }, { toUserId: userId }],
      AND: [
        {
          OR: [
            {
              status: "accepted",
              OR: [
                { completedAt: { not: null } },
                { acceptedAt: { lt: contactCutoff } },
              ],
            },
            { status: "pending", createdAt: { lt: pendingCutoff } },
          ],
        },
      ],
    },
    include: {
      collection: { select: COLLECTION_SELECT },
      fromUser: { select: PERSON_SELECT },
      toUser: { select: PERSON_SELECT },
    },
    orderBy: { createdAt: "desc" },
  });
  const [ratings, myReviews] = await Promise.all([
    getRatingCounts(
      exchanges.map((e) =>
        e.fromUserId === userId ? e.toUserId : e.fromUserId
      )
    ),
    prisma.review.findMany({
      where: { exchangeId: { in: exchanges.map((e) => e.id) }, authorId: userId },
      select: { exchangeId: true, value: true, text: true },
    }),
  ]);
  const reviewByExchange = new Map(myReviews.map((r) => [r.exchangeId, r]));
  return exchanges
    .map((e): ArchivedExchange => {
      const direction = e.fromUserId === userId ? "outgoing" : "incoming";
      const counterpart = direction === "outgoing" ? e.toUser : e.fromUser;
      const review = reviewByExchange.get(e.id);
      return {
        id: e.id,
        direction,
        collection: e.collection,
        counterpart: personInfo(counterpart, ratings),
        acceptedAt: e.acceptedAt,
        createdAt: e.createdAt,
        unanswered: e.status === "pending",
        completed: !!e.completedAt,
        myConfirmed:
          direction === "outgoing" ? !!e.fromConfirmedAt : !!e.toConfirmedAt,
        partnerConfirmed:
          direction === "outgoing" ? !!e.toConfirmedAt : !!e.fromConfirmedAt,
        myReview: review ? { value: review.value, text: review.text } : null,
      };
    })
    .sort(
      (a, b) =>
        (b.acceptedAt ?? b.createdAt).getTime() -
        (a.acceptedAt ?? a.createdAt).getTime()
    );
}

export async function getIncomingPendingCount(userId: string): Promise<number> {
  return prisma.exchange.count({
    where: {
      toUserId: userId,
      status: "pending",
      createdAt: { gt: new Date(Date.now() - PENDING_WINDOW_MS) },
    },
  });
}

export interface GuestExchangePreview {
  collectionTitle: string | null;
  partners: ExchangePartner[];
}

// Превью обменов для гостей: партнёры самой активной коллекции, размытые на
// странице. Ники и аватары скрыты ещё на сервере — в код страницы не попадают
export async function getGuestExchangePreview(): Promise<GuestExchangePreview> {
  const marks = await prisma.userItem.findMany({
    where: {
      want: true,
      user: {
        contactEnc: { not: null },
        nickname: { not: null },
        city: { not: null },
      },
    },
    select: { item: { select: { collectionId: true } } },
  });
  if (marks.length === 0) return { collectionTitle: null, partners: [] };

  const counts = new Map<string, number>();
  for (const m of marks) {
    counts.set(m.item.collectionId, (counts.get(m.item.collectionId) ?? 0) + 1);
  }
  let topId = "";
  let topCount = 0;
  for (const [id, count] of counts) {
    if (count > topCount) {
      topId = id;
      topCount = count;
    }
  }
  const collection = await prisma.collection.findUnique({
    where: { id: topId },
    select: { id: true, title: true },
  });
  if (!collection) return { collectionTitle: null, partners: [] };

  const partners = await getPartners("", collection.id);
  return {
    collectionTitle: collection.title,
    partners: partners.slice(0, 6).map((p, i) => ({
      ...p,
      user: { ...p.user, id: `guest-${i}`, nickname: "Участник", avatar: null },
    })),
  };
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
      createdAt: true,
      acceptedAt: true,
      completedAt: true,
    },
  });
  return (
    exchanges.find(
      (e) =>
        (e.status === "pending" && !isPendingExpired(e.createdAt)) ||
        (e.status === "accepted" &&
          !e.completedAt &&
          isContactWindowOpen(e.acceptedAt))
    ) ?? null
  );
}

export type NotificationKind =
  | "exchange_new"
  | "exchange_accepted"
  | "exchange_declined"
  | "exchange_confirmed"
  | "exchange_completed"
  | "review_new"
  | "collection_request_added"
  | "collection_request_declined";

export async function createNotification(
  userId: string,
  kind: NotificationKind,
  text: string,
  link: string
): Promise<void> {
  await prisma.notification.create({
    data: { userId, kind, text, link },
  });
  await sendVkPush(userId, kind, text, link);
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
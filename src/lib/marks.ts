export type TrackStatus = "collecting" | "completed";
export type ItemMark = "have" | "trade" | "want";

// Независимые флаги предмета; хранятся только включённые
export type ItemFlags = Partial<Record<ItemMark, boolean>>;

export interface LocalCollectionMarks {
  status?: TrackStatus;
  items: Record<string, ItemFlags>;
}

// Ключ — collectionId
export type LocalMarks = Record<string, LocalCollectionMarks>;

export const MARKS_STORAGE_KEY = "sobirushka_marks_v2";
const LEGACY_MARKS_STORAGE_KEY = "sobirushka_marks_v1";

export const TRACK_STATUSES: Record<
  TrackStatus,
  { label: string; icon: string }
> = {
  collecting: { label: "Собираю", icon: "bi-collection" },
  completed: { label: "Собрал", icon: "bi-trophy" },
};

export const ITEM_MARKS: Record<
  ItemMark,
  { label: string; icon: string; title: string }
> = {
  have: {
    label: "Есть",
    icon: "bi-check-circle",
    title: "Предмет в моей коллекции",
  },
  trade: {
    label: "Меняю",
    icon: "bi-arrow-left-right",
    title: "Есть экземпляр на обмен — не обязательно для себя",
  },
  want: { label: "Ищу", icon: "bi-search", title: "Хочу получить этот предмет" },
};

export const ITEM_MARK_IDS = Object.keys(ITEM_MARKS) as ItemMark[];

export function isTrackStatus(value: unknown): value is TrackStatus {
  return value === "collecting" || value === "completed";
}

export function isItemMark(value: unknown): value is ItemMark {
  return value === "have" || value === "trade" || value === "want";
}

// «Собрано» = только «Есть»: «Меняю» — экземпляр на обмен, не обязательно свой
export function countCollected(marks: Record<string, ItemFlags>): number {
  return Object.values(marks).filter((f) => f.have).length;
}

// Нормализация флагов из недоверенных данных (localStorage, API слияния).
// Строка have|trade|want — legacy-формат v1: старый «Меняю» означал владение
export function toItemFlags(value: unknown): ItemFlags | null {
  if (isItemMark(value)) {
    return value === "trade" ? { have: true, trade: true } : { [value]: true };
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const flags: ItemFlags = {};
  for (const mark of ITEM_MARK_IDS) {
    if ((value as Record<string, unknown>)[mark] === true) flags[mark] = true;
  }
  return Object.keys(flags).length > 0 ? flags : null;
}

const EMPTY_MARKS: LocalMarks = {};

function parseLocalMarks(raw: string | null): LocalMarks {
  if (!raw) return EMPTY_MARKS;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return EMPTY_MARKS;
    }
    const result: LocalMarks = {};
    for (const [collectionId, entry] of Object.entries(parsed)) {
      if (!entry || typeof entry !== "object") continue;
      const { status, items } = entry as Partial<LocalCollectionMarks>;
      const validItems: Record<string, ItemFlags> = {};
      if (items && typeof items === "object") {
        for (const [itemId, rawFlags] of Object.entries(items)) {
          const flags = toItemFlags(rawFlags);
          if (flags) validItems[itemId] = flags;
        }
      }
      result[collectionId] = {
        ...(isTrackStatus(status) ? { status } : {}),
        items: validItems,
      };
    }
    return result;
  } catch {
    return EMPTY_MARKS;
  }
}

// Одноразовая конвертация v1 → v2 при первом чтении в браузере
function migrateLegacyMarks(): void {
  try {
    const raw = window.localStorage.getItem(LEGACY_MARKS_STORAGE_KEY);
    if (!raw) return;
    const legacy = parseLocalMarks(raw);
    const converted: LocalMarks = {};
    for (const [collectionId, entry] of Object.entries(legacy)) {
      const items: Record<string, ItemFlags> = {};
      for (const [itemId, flags] of Object.entries(entry.items)) {
        items[itemId] = flags;
      }
      converted[collectionId] = {
        ...(entry.status ? { status: entry.status } : {}),
        items,
      };
    }
    window.localStorage.setItem(MARKS_STORAGE_KEY, JSON.stringify(converted));
    window.localStorage.removeItem(LEGACY_MARKS_STORAGE_KEY);
  } catch {
    // localStorage может быть недоступен — конвертация повторится позже
  }
}

export function readLocalMarks(): LocalMarks {
  try {
    migrateLegacyMarks();
    return parseLocalMarks(window.localStorage.getItem(MARKS_STORAGE_KEY));
  } catch {
    return EMPTY_MARKS;
  }
}

// Внешний стор для useSyncExternalStore: снапшот кэшируется по строке raw,
// чтобы getSnapshot возвращал стабильную ссылку
let cachedRaw: string | null | undefined;
let cachedMarks: LocalMarks = EMPTY_MARKS;
const listeners = new Set<() => void>();
let storageBound = false;

function emitMarks() {
  for (const listener of listeners) listener();
}

function onStorage(e: StorageEvent) {
  if (
    e.key === MARKS_STORAGE_KEY ||
    e.key === LEGACY_MARKS_STORAGE_KEY ||
    e.key === null
  ) {
    emitMarks();
  }
}

export function subscribeMarks(listener: () => void): () => void {
  listeners.add(listener);
  if (!storageBound) {
    window.addEventListener("storage", onStorage);
    storageBound = true;
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", onStorage);
      storageBound = false;
    }
  };
}

export function getMarksSnapshot(): LocalMarks {
  let raw: string | null = null;
  try {
    migrateLegacyMarks();
    raw = window.localStorage.getItem(MARKS_STORAGE_KEY);
  } catch {
    // localStorage может быть недоступен (приватный режим)
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedMarks = parseLocalMarks(raw);
  }
  return cachedMarks;
}

export function getServerMarksSnapshot(): LocalMarks {
  return EMPTY_MARKS;
}

export function writeLocalMarks(marks: LocalMarks): void {
  try {
    if (Object.keys(marks).length === 0) {
      window.localStorage.removeItem(MARKS_STORAGE_KEY);
    } else {
      window.localStorage.setItem(MARKS_STORAGE_KEY, JSON.stringify(marks));
    }
  } catch {
    // localStorage может быть недоступен — отметки живут только в памяти
  }
  emitMarks();
}

export function setLocalCollection(
  collectionId: string,
  entry: LocalCollectionMarks
): void {
  const all = readLocalMarks();
  if (!entry.status && Object.keys(entry.items).length === 0) {
    delete all[collectionId];
  } else {
    all[collectionId] = entry;
  }
  writeLocalMarks(all);
}

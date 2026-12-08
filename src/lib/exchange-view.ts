// Вид списка партнёров в обменах: карточки или таблица.
// Хранится в localStorage, читается через useSyncExternalStore (паттерн marks.ts)
export type PartnersViewMode = "cards" | "table";

export const EXCHANGE_VIEW_STORAGE_KEY = "sobirushka_exchange_view_v1";

let fallbackView: PartnersViewMode = "cards";
const listeners = new Set<() => void>();
let storageBound = false;

function emitView() {
  for (const listener of listeners) listener();
}

function onStorage(e: StorageEvent) {
  if (e.key === EXCHANGE_VIEW_STORAGE_KEY || e.key === null) emitView();
}

export function subscribeExchangeView(listener: () => void): () => void {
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

export function getExchangeViewSnapshot(): PartnersViewMode {
  try {
    const raw = window.localStorage.getItem(EXCHANGE_VIEW_STORAGE_KEY);
    if (raw === "cards" || raw === "table") return raw;
  } catch {
    // localStorage может быть недоступен (приватный режим)
  }
  return fallbackView;
}

export function getServerExchangeViewSnapshot(): PartnersViewMode {
  return "cards";
}

export function setExchangeView(view: PartnersViewMode): void {
  fallbackView = view;
  try {
    window.localStorage.setItem(EXCHANGE_VIEW_STORAGE_KEY, view);
  } catch {
    // localStorage может быть недоступен — вид живёт только в памяти
  }
  emitView();
}
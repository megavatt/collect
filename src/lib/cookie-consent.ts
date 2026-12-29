export type CookieConsent = "accepted" | "declined";

const KEY = "collect_cookie_consent";
const EVENT = "collect-cookie-consent";

// запасной вариант на случай недоступного localStorage (приватный режим)
let fallback: CookieConsent | null = null;

export function getCookieConsent(): CookieConsent | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(KEY);
    if (value === "accepted" || value === "declined") return value;
  } catch {
    // хранилище недоступно — используем запасной вариант
  }
  return fallback;
}

export function setCookieConsent(value: CookieConsent): void {
  fallback = value;
  try {
    window.localStorage.setItem(KEY, value);
  } catch {
    // хранилище недоступно — выбор живёт в памяти до перезагрузки страницы
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: value }));
}

export function onCookieConsent(
  listener: (value: CookieConsent) => void
): () => void {
  const handler = (event: Event) =>
    listener((event as CustomEvent<CookieConsent>).detail);
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}

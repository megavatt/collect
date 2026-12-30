export const SITE_NAME = "Собирушка";
export const SITE_URL = "https://sobirushka.ru";
export const VK_GROUP_URL = "https://vk.ru/sobirushka_ru";
export const VK_GROUP_DIALOG_URL = "https://vk.me/sobirushka_ru";
export const TG_CHANNEL_URL = "https://t.me/sobirushka";

export const SITE_TITLE = `${SITE_NAME} — коллекции мерча из фастфуда`;
export const SITE_DESCRIPTION =
  "Каталог коллекционных игрушек и мерча из Вкусно — и точка, ROSTIC'S, Бургер Кинг и Додо Пицца: текущие и завершённые коллекции, предметы, даты акций.";

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${SITE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

// За nginx req.url указывает на внутренний адрес — origin берём из заголовков.
// www нормализуется к основному домену, чтобы redirect_uri совпадал с зарегистрированным в VK.
export function requestOrigin(req: Request): string {
  const host =
    req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  const siteHost = new URL(SITE_URL).host;
  if (host.replace(/^www\./, "") === siteHost) return SITE_URL;
  if (host) {
    const proto = req.headers.get("x-forwarded-proto") ?? "http";
    return `${proto}://${host}`;
  }
  return new URL(req.url).origin;
}
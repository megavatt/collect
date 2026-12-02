export const SITE_NAME = "Собирушка";
export const SITE_URL = "https://sobirushka.ru";

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${SITE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}
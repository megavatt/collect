export const MAX_OPEN_REQUESTS = 3;

export type RequestStatus = "new" | "added" | "declined";

export function isRequestStatus(value: unknown): value is RequestStatus {
  return value === "new" || value === "added" || value === "declined";
}

export interface CollectionRequestInput {
  title: string;
  sourceUrl: string;
}

type ParseResult =
  | { ok: true; data: CollectionRequestInput }
  | { ok: false; error: string };

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function parseCollectionRequestBody(body: unknown): ParseResult {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "Некорректный запрос" };
  }
  const b = body as Record<string, unknown>;

  const title = str(b.title);
  if (!title) return { ok: false, error: "Укажите название коллекции" };
  if (title.length < 2) {
    return { ok: false, error: "Название коллекции слишком короткое" };
  }
  if (title.length > 120) {
    return { ok: false, error: "Название коллекции не длиннее 120 символов" };
  }

  const sourceUrl = str(b.sourceUrl);
  if (!sourceUrl) {
    return { ok: false, error: "Укажите ссылку на новость или каталог" };
  }
  if (sourceUrl.length > 500) {
    return { ok: false, error: "Ссылка не длиннее 500 символов" };
  }
  let url: URL;
  try {
    url = new URL(sourceUrl);
  } catch {
    return { ok: false, error: "Ссылка должна быть корректным адресом (https://…)" };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, error: "Ссылка должна начинаться с http:// или https://" };
  }

  return { ok: true, data: { title, sourceUrl } };
}
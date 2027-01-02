import { isChainId } from "@/lib/chains";
import { isStatusId } from "@/lib/format";

export interface ItemInput {
  // id существующего предмета при редактировании: сохраняет предмет (и отметки
  // пользователей) на месте; без id предмет создаётся заново
  id?: string;
  name: string;
  description: string;
  synonyms: string;
  image: string;
  imageBack: string | null;
  isSecret: boolean;
}

export interface CollectionInput {
  title: string;
  slug: string;
  chain: string;
  description: string;
  coverImage: string;
  startDate: Date;
  endDate: Date | null;
  status: string;
  sourceUrl: string | null;
  itemTypes: string | null;
}

type ParseResult =
  | { ok: true; data: CollectionInput; items: ItemInput[] }
  | { ok: false; error: string };

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function parseCollectionBody(body: unknown): ParseResult {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "Некорректный запрос" };
  }
  const b = body as Record<string, unknown>;

  const title = str(b.title);
  if (!title) return { ok: false, error: "Укажите название коллекции" };

  const slug = str(b.slug);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return {
      ok: false,
      error: "Slug может содержать только латинские буквы, цифры и дефисы",
    };
  }

  const chain = str(b.chain);
  if (!isChainId(chain)) return { ok: false, error: "Неизвестная сеть" };

  const status = str(b.status);
  if (!isStatusId(status)) return { ok: false, error: "Неизвестный статус" };

  const startDate = new Date(str(b.startDate));
  if (Number.isNaN(startDate.getTime())) {
    return { ok: false, error: "Укажите дату начала акции" };
  }

  let endDate: Date | null = null;
  if (b.endDate !== null && b.endDate !== undefined && str(b.endDate)) {
    endDate = new Date(str(b.endDate));
    if (Number.isNaN(endDate.getTime())) {
      return { ok: false, error: "Некорректная дата окончания" };
    }
    if (endDate < startDate) {
      return { ok: false, error: "Дата окончания раньше даты начала" };
    }
  }

  if (!Array.isArray(b.items)) {
    return { ok: false, error: "Список предметов должен быть массивом" };
  }
  const items: ItemInput[] = [];
  for (const raw of b.items) {
    if (typeof raw !== "object" || raw === null) {
      return { ok: false, error: "Некорректный предмет" };
    }
    const it = raw as Record<string, unknown>;
    const name = str(it.name);
    if (!name) return { ok: false, error: "У каждого предмета должно быть название" };
    const id = str(it.id);
    items.push({
      ...(id ? { id } : {}),
      name,
      description: str(it.description),
      synonyms: str(it.synonyms),
      image: str(it.image),
      imageBack: str(it.imageBack) || null,
      isSecret: it.isSecret === true,
    });
  }

  return {
    ok: true,
    data: {
      title,
      slug,
      chain,
      description: str(b.description),
      coverImage: str(b.coverImage),
      startDate,
      endDate,
      status,
      sourceUrl: str(b.sourceUrl) || null,
      itemTypes: str(b.itemTypes) || null,
    },
    items,
  };
}
import { Prisma } from "@prisma/client";
import type { ItemInput } from "@/lib/collection-input";
import { placeholderDataUri } from "@/lib/placeholder";
import { transliterate } from "@/lib/slug";

export class CollectionItemsError extends Error {}

// Slug предмета уникален в рамках коллекции; при совпадении — суффикс -2, -3…
async function generateItemSlug(
  tx: Prisma.TransactionClient,
  collectionId: string,
  name: string
): Promise<string> {
  const base = transliterate(name) || "predmet";
  const taken = new Set(
    (
      await tx.item.findMany({
        where: { collectionId, slug: { startsWith: base } },
        select: { slug: true },
      })
    ).map((i) => i.slug)
  );
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
}

// Синхронизация предметов коллекции без пересоздания: существующие предметы
// сохраняют id, иначе отметки пользователей удаляются каскадом
// (UserItem.item onDelete: Cascade). Удаляются только реально убранные предметы.
export async function syncCollectionItems(
  tx: Prisma.TransactionClient,
  collectionId: string,
  items: ItemInput[]
): Promise<void> {
  const existing = await tx.item.findMany({
    where: { collectionId },
    select: { id: true },
  });
  const existingIds = new Set(existing.map((i) => i.id));
  const keptIds = new Set<string>();
  for (const it of items) {
    if (!it.id) continue;
    if (!existingIds.has(it.id)) {
      throw new CollectionItemsError("Предмет не принадлежит этой коллекции");
    }
    if (keptIds.has(it.id)) {
      throw new CollectionItemsError("Один и тот же предмет указан дважды");
    }
    keptIds.add(it.id);
  }

  for (const [i, it] of items.entries()) {
    const data = {
      name: it.name,
      description: it.description,
      synonyms: it.synonyms,
      image: it.image || placeholderDataUri(it.name),
      imageBack: it.imageBack,
      isSecret: it.isSecret,
      position: i,
    };
    if (it.id) {
      // slug не меняем при переименовании — URL предмета остаётся стабильным
      await tx.item.update({ where: { id: it.id }, data });
    } else {
      const slug = await generateItemSlug(tx, collectionId, it.name);
      await tx.item.create({ data: { ...data, slug, collectionId } });
    }
  }

  const removed = [...existingIds].filter((id) => !keptIds.has(id));
  if (removed.length > 0) {
    await tx.item.deleteMany({ where: { id: { in: removed } } });
  }
}

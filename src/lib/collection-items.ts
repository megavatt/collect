import { Prisma } from "@prisma/client";
import type { ItemInput } from "@/lib/collection-input";
import { placeholderDataUri } from "@/lib/placeholder";

export class CollectionItemsError extends Error {}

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
      image: it.image || placeholderDataUri(it.name),
      imageBack: it.imageBack,
      isSecret: it.isSecret,
      position: i,
    };
    if (it.id) {
      await tx.item.update({ where: { id: it.id }, data });
    } else {
      await tx.item.create({ data: { ...data, collectionId } });
    }
  }

  const removed = [...existingIds].filter((id) => !keptIds.has(id));
  if (removed.length > 0) {
    await tx.item.deleteMany({ where: { id: { in: removed } } });
  }
}

import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { syncCollectionStatuses } from "@/lib/collection-status";
import CollectionForm from "@/components/admin/CollectionForm";

export default async function EditCollectionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await syncCollectionStatuses();
  const collection = await prisma.collection.findUnique({
    where: { id },
    include: { items: { orderBy: { position: "asc" } } },
  });
  if (!collection) notFound();

  const initial = {
    id: collection.id,
    title: collection.title,
    slug: collection.slug,
    chain: collection.chain,
    description: collection.description,
    coverImage: collection.coverImage,
    startDate: collection.startDate.toISOString().slice(0, 10),
    endDate: collection.endDate
      ? collection.endDate.toISOString().slice(0, 10)
      : "",
    status: collection.status,
    sourceUrl: collection.sourceUrl ?? "",
    itemTypes: collection.itemTypes ?? "",
    items: collection.items.map((it) => ({
      id: it.id,
      name: it.name,
      description: it.description,
      synonyms: it.synonyms,
      image: it.image,
      imageBack: it.imageBack ?? "",
      isSecret: it.isSecret,
    })),
  };

  return (
    <div className="card admin-card">
      <div className="card-body p-4">
        <h2 className="h5 mb-4">
          Редактирование: {collection.title}
        </h2>
        <CollectionForm initial={initial} />
      </div>
    </div>
  );
}
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CHAINS, isChainId } from "@/lib/chains";
import {
  STATUSES,
  formatDateRange,
  isStatusId,
  itemsWord,
} from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { getRatingSummary, getVoterId } from "@/lib/rating";
import ItemGrid, { ItemView } from "@/components/ItemGrid";
import CollectionRating from "@/components/CollectionRating";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const collection = await prisma.collection.findUnique({
    where: { slug },
    select: { title: true, description: true },
  });
  if (!collection) return { title: "Коллекция не найдена" };
  return {
    title: `${collection.title} — Фастфуд Коллекции`,
    description: collection.description.slice(0, 200),
  };
}

export default async function CollectionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const collection = await prisma.collection.findUnique({
    where: { slug },
    include: { items: { orderBy: { position: "asc" } } },
  });
  if (!collection) notFound();

  const rating = await getRatingSummary(collection.id, await getVoterId());

  const chainMeta = isChainId(collection.chain)
    ? CHAINS[collection.chain]
    : null;
  const statusMeta = isStatusId(collection.status)
    ? STATUSES[collection.status]
    : STATUSES.ended;

  const items: ItemView[] = collection.items.map((it) => ({
    id: it.id,
    name: it.name,
    description: it.description,
    image: it.image,
    isSecret: it.isSecret,
  }));

  return (
    <div className="container py-4">
      <Link href="/" className="back-link d-inline-block mb-3">
        <i className="bi bi-arrow-left me-1" />
        Все коллекции
      </Link>

      <div className="row g-4 collection-header align-items-start">
        <div className="col-lg-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="collection-cover"
            src={collection.coverImage}
            alt={collection.title}
          />
        </div>
        <div className="col-lg-7">
          <div className="d-flex gap-2 mb-3 flex-wrap">
            {chainMeta && (
              <span
                className="badge chain-badge"
                style={{ backgroundColor: chainMeta.color }}
              >
                {chainMeta.emoji} {chainMeta.name}
              </span>
            )}
            <span className={`badge ${statusMeta.badgeClass}`}>
              {statusMeta.label}
            </span>
          </div>
          <h1 className="mb-3">{collection.title}</h1>
          <div className="meta-line mb-1">
            <i className="bi bi-calendar3" />
            {formatDateRange(collection.startDate, collection.endDate)}
          </div>
          <div className="meta-line mb-3">
            <i className="bi bi-collection" />
            {items.length} {itemsWord(items.length)} в коллекции
          </div>
          <p className="mb-3">{collection.description}</p>
          {collection.sourceUrl && (
            <a
              className="source-link"
              href={collection.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <i className="bi bi-box-arrow-up-right me-1" />
              Источник информации об акции
            </a>
          )}
          <div className="mt-3">
            <CollectionRating slug={collection.slug} {...rating} />
          </div>
        </div>
      </div>

      <h2 className="h4 mt-5 mb-3">
        Предметы коллекции{" "}
        <span className="text-secondary fw-normal">({items.length})</span>
      </h2>
      <ItemGrid items={items} />
    </div>
  );
}
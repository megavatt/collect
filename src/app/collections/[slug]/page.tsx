import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CHAINS, chainPath, isChainId } from "@/lib/chains";
import {
  STATUSES,
  formatDate,
  formatDateRange,
  isStatusId,
  itemsWord,
  peopleWord,
  statusWeight,
  truncateText,
} from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getCollectionCollectState, getRareItemIds } from "@/lib/collect";
import { getDemandForMyItems } from "@/lib/exchanges";
import { syncCollectionStatuses } from "@/lib/collection-status";
import { getRatingSummary, getVoterId } from "@/lib/rating";
import { SITE_NAME, SITE_URL, absoluteUrl } from "@/lib/site";
import { socialMeta } from "@/lib/og";
import ItemGrid, { ItemView } from "@/components/ItemGrid";
import CollectionRating from "@/components/CollectionRating";
import MarksProvider from "@/components/collect/MarksProvider";
import CollectionTracker from "@/components/collect/CollectionTracker";
import CollectLoginCta from "@/components/collect/CollectLoginCta";
import DemandHint from "@/components/collect/DemandHint";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const collection = await prisma.collection.findUnique({
    where: { slug },
    select: {
      title: true,
      description: true,
      chain: true,
      itemTypes: true,
      coverImage: true,
      _count: { select: { items: true } },
    },
  });
  if (!collection) return { title: "Коллекция не найдена" };
  const chainLabel = isChainId(collection.chain)
    ? CHAINS[collection.chain].name
    : collection.chain;
  const count = collection._count.items;
  const countPart =
    count === 1 ? "1 предмет" : `все ${count} ${itemsWord(count)}`;
  const typesPart = collection.itemTypes ? `: ${collection.itemTypes}` : "";
  const title = `Коллекция «${collection.title}» ${chainLabel} — ${countPart}${typesPart}, список и фото | ${SITE_NAME}`;
  const description = truncateText(collection.description);
  return {
    title,
    description,
    alternates: { canonical: `/collections/${slug}` },
    ...socialMeta({
      title: `Коллекция «${collection.title}» — ${chainLabel}`,
      description,
      url: `${SITE_URL}/collections/${slug}`,
      image: absoluteUrl(collection.coverImage),
      type: "article",
    }),
  };
}

export default async function CollectionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  await syncCollectionStatuses();
  const collection = await prisma.collection.findUnique({
    where: { slug },
    include: { items: { orderBy: { position: "asc" } } },
  });
  if (!collection) notFound();

  const user = await getSessionUser();
  const collectState = user
    ? await getCollectionCollectState(user.id, collection.id)
    : { status: null, marks: {} };

  const rating = await getRatingSummary(collection.id, await getVoterId());
  const collectingCount = await prisma.userCollection.count({
    where: {
      collectionId: collection.id,
      status: { in: ["collecting", "completed"] },
    },
  });
  const rareIds = new Set(
    await getRareItemIds(collection.id, collection.items.length)
  );
  const demandItems = user
    ? ((await getDemandForMyItems(user.id, collection.id))[0]?.items ?? [])
    : [];

  const otherCollections = (
    await prisma.collection.findMany({
      where: { chain: collection.chain, id: { not: collection.id } },
      select: {
        id: true,
        slug: true,
        title: true,
        status: true,
        startDate: true,
        _count: { select: { items: true } },
      },
    })
  )
    .sort(
      (a, b) =>
        statusWeight(a.status) - statusWeight(b.status) ||
        b.startDate.getTime() - a.startDate.getTime()
    )
    .slice(0, 4);

  const chainMeta = isChainId(collection.chain)
    ? CHAINS[collection.chain]
    : null;
  const statusMeta = isStatusId(collection.status)
    ? STATUSES[collection.status]
    : STATUSES.ended;

  const items: ItemView[] = collection.items.map((it) => ({
    id: it.id,
    slug: it.slug,
    name: it.name,
    description: it.description,
    image: it.image,
    imageBack: it.imageBack,
    isSecret: it.isSecret,
    isRare: rareIds.has(it.id),
  }));

  const chainLabel = chainMeta?.name ?? collection.chain;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: collection.title,
        description: collection.description,
        url: `${SITE_URL}/collections/${collection.slug}`,
        inLanguage: "ru",
        isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_URL },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: items.length,
          itemListElement: items.map((it, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: it.name,
            image: it.imageBack
              ? [absoluteUrl(it.image), absoluteUrl(it.imageBack)]
              : absoluteUrl(it.image),
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Каталог", item: SITE_URL },
          ...(chainMeta && isChainId(collection.chain)
            ? [
                {
                  "@type": "ListItem",
                  position: 2,
                  name: chainMeta.name,
                  item: `${SITE_URL}${chainPath(collection.chain)}`,
                },
              ]
            : []),
          {
            "@type": "ListItem",
            position: chainMeta ? 3 : 2,
            name: collection.title,
          },
        ],
      },
      {
        "@type": "Event",
        name: `Коллекция «${collection.title}» — ${chainLabel}`,
        description: collection.description,
        startDate: collection.startDate.toISOString().slice(0, 10),
        ...(collection.endDate
          ? { endDate: collection.endDate.toISOString().slice(0, 10) }
          : {}),
        image: absoluteUrl(collection.coverImage),
        url: `${SITE_URL}/collections/${collection.slug}`,
        eventStatus: "https://schema.org/EventScheduled",
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        location: {
          "@type": "Place",
          name: chainLabel,
          address: { "@type": "PostalAddress", addressCountry: "RU" },
        },
        organizer: { "@type": "Organization", name: chainLabel },
      },
    ],
  };

  return (
    <MarksProvider
      collectionId={collection.id}
      slug={collection.slug}
      loggedIn={!!user}
      initialStatus={collectState.status}
      initialMarks={collectState.marks}
    >
      <div className="container py-4">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <nav aria-label="Хлебные крошки" className="breadcrumbs mb-3">
          <Link href="/">Каталог</Link>
          <span className="breadcrumbs-sep" aria-hidden="true">
            /
          </span>
          {chainMeta && isChainId(collection.chain) ? (
            <Link href={chainPath(collection.chain)}>{chainMeta.name}</Link>
          ) : (
            <span>{chainLabel}</span>
          )}
          <span className="breadcrumbs-sep" aria-hidden="true">
            /
          </span>
          <span aria-current="page">{collection.title}</span>
        </nav>

        <div className="row g-4 collection-header align-items-start">
          <div className="col-lg-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="collection-cover"
              src={collection.coverImage}
              alt={`Обложка коллекции «${collection.title}» — ${chainLabel}`}
            />
          </div>
          <div className="col-lg-7">
            <div className="d-flex gap-2 mb-3 flex-wrap">
              {chainMeta && isChainId(collection.chain) && (
                <Link
                  href={chainPath(collection.chain)}
                  className="badge chain-badge"
                  style={{ backgroundColor: chainMeta.color }}
                >
                  {chainMeta.emoji} {chainMeta.name}
                </Link>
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
            <div
              className={`meta-line ${collectingCount > 0 ? "mb-1" : "mb-3"}`}
            >
              <i className="bi bi-collection" />
              {items.length} {itemsWord(items.length)} в коллекции
            </div>
            {collectingCount > 0 && (
              <div className="meta-line mb-3">
                <i className="bi bi-people" />
                Собирают {collectingCount} {peopleWord(collectingCount)}
              </div>
            )}
            <p className="mb-3">{collection.description}</p>
            <p className="mb-3">
              {collection.status === "active" ? (
                <>
                  Коллекция идёт сейчас в сети {chainLabel} — с{" "}
                  {formatDate(collection.startDate)}.
                </>
              ) : collection.status === "upcoming" ? (
                <>
                  Коллекция стартует {formatDate(collection.startDate)} в сети{" "}
                  {chainLabel}.
                </>
              ) : (
                <>
                  Коллекция завершилась
                  {collection.endDate
                    ? ` ${formatDate(collection.endDate)}`
                    : ""}{" "}
                  — недостающие игрушки можно найти в{" "}
                  <Link href="/exchanges">обменах</Link>.
                </>
              )}{" "}
              Полный список ({items.length} {itemsWord(items.length)}):{" "}
              {items.map((it, i) => (
                <span key={it.id}>
                  {i > 0 && ", "}
                  {it.slug ? (
                    <Link href={`/collections/${collection.slug}/${it.slug}`}>
                      {it.name}
                    </Link>
                  ) : (
                    it.name
                  )}
                </span>
              ))}
              .
            </p>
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
            <CollectionTracker total={items.length} />
          </div>
        </div>

        <CollectLoginCta />

        {demandItems.length > 0 && <DemandHint items={demandItems} />}

        <h2 className="h4 mt-5 mb-3">
          Предметы коллекции{" "}
          <span className="text-secondary fw-normal">({items.length})</span>
        </h2>
        <ItemGrid
          items={items}
          collectionSlug={collection.slug}
          collectionTitle={collection.title}
          chainName={chainLabel}
        />

        {otherCollections.length > 0 && (
          <section className="mt-5">
            <h2 className="h4 mb-3">Другие коллекции сети {chainLabel}</h2>
            <div className="row g-3">
              {otherCollections.map((c) => {
                const st = isStatusId(c.status)
                  ? STATUSES[c.status]
                  : STATUSES.ended;
                return (
                  <div className="col-6 col-lg-3" key={c.id}>
                    <Link
                      href={`/collections/${c.slug}`}
                      className="card other-collection-card h-100 text-decoration-none"
                    >
                      <div className="card-body py-3">
                        <span className={`badge ${st.badgeClass} mb-2`}>
                          {st.label}
                        </span>
                        <div className="fw-semibold other-collection-title">
                          {c.title}
                        </div>
                        <div className="meta-line mt-1">
                          <i className="bi bi-collection" />
                          {c._count.items} {itemsWord(c._count.items)}
                        </div>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </MarksProvider>
  );
}
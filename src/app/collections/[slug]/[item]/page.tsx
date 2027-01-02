import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CHAINS, chainPath, isChainId } from "@/lib/chains";
import {
  STATUSES,
  formatDateRange,
  isStatusId,
  itemsWord,
  truncateText,
} from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getCollectionCollectState, getRareItemIds } from "@/lib/collect";
import { syncCollectionStatuses } from "@/lib/collection-status";
import { SITE_NAME, SITE_URL, absoluteUrl } from "@/lib/site";
import { socialMeta } from "@/lib/og";
import MarksProvider from "@/components/collect/MarksProvider";
import CollectLoginCta from "@/components/collect/CollectLoginCta";
import { MarkButtons } from "@/components/ItemGrid";

interface Params {
  params: Promise<{ slug: string; item: string }>;
}

async function findItem(slug: string, itemSlug: string) {
  const collection = await prisma.collection.findUnique({
    where: { slug },
    include: { items: { orderBy: { position: "asc" } } },
  });
  if (!collection) return null;
  const item = collection.items.find((it) => it.slug === itemSlug);
  if (!item) return null;
  return { collection, item };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug, item: itemSlug } = await params;
  const found = await findItem(slug, itemSlug);
  if (!found) return { title: "Предмет не найден" };
  const { collection, item } = found;
  const chainLabel = isChainId(collection.chain)
    ? CHAINS[collection.chain].name
    : collection.chain;
  const title = `${item.name} — «${collection.title}» (${chainLabel}): фото, описание | ${SITE_NAME}`;
  const description = truncateText(
    item.description +
      (item.synonyms ? ` Другие названия: ${item.synonyms}.` : "")
  );
  const url = `${SITE_URL}/collections/${slug}/${itemSlug}`;
  const shareImage = item.image.startsWith("/api/uploads/")
    ? absoluteUrl(item.image)
    : absoluteUrl(collection.coverImage);
  return {
    title,
    description,
    alternates: { canonical: url },
    ...socialMeta({ title, description, url, image: shareImage, type: "article" }),
  };
}

export default async function ItemPage({ params }: Params) {
  const { slug, item: itemSlug } = await params;
  await syncCollectionStatuses();
  const found = await findItem(slug, itemSlug);
  if (!found) notFound();
  const { collection, item } = found;

  const user = await getSessionUser();
  const collectState = user
    ? await getCollectionCollectState(user.id, collection.id)
    : { status: null, marks: {} };
  const rareIds = new Set(
    await getRareItemIds(collection.id, collection.items.length)
  );
  const isRare = rareIds.has(item.id);

  const chainMeta = isChainId(collection.chain)
    ? CHAINS[collection.chain]
    : null;
  const chainLabel = chainMeta?.name ?? collection.chain;
  const statusMeta = isStatusId(collection.status)
    ? STATUSES[collection.status]
    : STATUSES.ended;
  const index = collection.items.findIndex((it) => it.id === item.id);
  const prev = index > 0 ? collection.items[index - 1] : null;
  const next =
    index < collection.items.length - 1 ? collection.items[index + 1] : null;
  const collectionUrl = `/collections/${collection.slug}`;
  const itemUrl = (it: { slug: string | null }) =>
    it.slug ? `${collectionUrl}/${it.slug}` : collectionUrl;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Thing",
        name: item.name,
        description: item.description,
        image: item.image.startsWith("/api/uploads/")
          ? absoluteUrl(item.image)
          : undefined,
        url: `${SITE_URL}${collectionUrl}/${itemSlug}`,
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
            item: `${SITE_URL}${collectionUrl}`,
          },
          {
            "@type": "ListItem",
            position: chainMeta ? 4 : 3,
            name: item.name,
          },
        ],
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
          <Link href={collectionUrl}>{collection.title}</Link>
          <span className="breadcrumbs-sep" aria-hidden="true">
            /
          </span>
          <span aria-current="page">{item.name}</span>
        </nav>

        <div className="row g-4 align-items-start">
          <div className="col-lg-5">
            <div className="item-page-img-wrap">
              {item.imageBack && (
                <div className="item-page-side-label">Лицевая сторона</div>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="item-page-img"
                src={item.image}
                alt={`${item.name} — коллекция «${collection.title}», ${chainLabel}`}
              />
              {item.imageBack && (
                <>
                  <div className="item-page-side-label">Оборотная сторона</div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="item-page-img"
                    src={item.imageBack}
                    alt={`${item.name} — оборотная сторона — коллекция «${collection.title}», ${chainLabel}`}
                  />
                </>
              )}
            </div>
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
              {item.isSecret && (
                <span className="badge secret-badge position-static">
                  Секретная
                </span>
              )}
              {isRare && (
                <span
                  className="badge rare-badge position-static"
                  title="Этот предмет ищут многие, а есть у немногих"
                >
                  Редкий
                </span>
              )}
            </div>
            <h1 className="mb-3">{item.name}</h1>
            <div className="meta-line mb-3">
              <i className="bi bi-collection" />
              Коллекция{" "}
              <Link href={collectionUrl}>«{collection.title}»</Link> —{" "}
              {formatDateRange(collection.startDate, collection.endDate)},{" "}
              {collection.items.length} {itemsWord(collection.items.length)}
            </div>
            <p className="mb-3">{item.description}</p>
            {item.synonyms && (
              <p className="mb-3 text-secondary">
                Другие названия: {item.synonyms}.
              </p>
            )}
            <div className="item-mark-block mb-3">
              <MarkButtons itemId={item.id} large />
              <p className="small text-secondary mt-2 mb-0">
                Отметки независимы и могут сочетаться: «Есть» — предмет в
                вашей коллекции, «Меняю» — есть экземпляр на обмен (не
                обязательно для себя), «Ищу» — хотите получить.
              </p>
            </div>
            <div className="d-flex gap-2 flex-wrap">
              <Link href="/exchanges" className="btn btn-outline-dark">
                <i className="bi bi-arrow-left-right me-1" />
                Найти в обменах
              </Link>
              <Link href={collectionUrl} className="btn btn-outline-secondary">
                Все предметы коллекции
              </Link>
            </div>
          </div>
        </div>

        <CollectLoginCta />

        {(prev || next) && (
          <nav className="item-page-neighbors mt-4" aria-label="Соседние предметы">
            {prev ? (
              <Link href={itemUrl(prev)} className="item-page-neighbor">
                <i className="bi bi-arrow-left me-1" />
                {prev.name}
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link href={itemUrl(next)} className="item-page-neighbor">
                {next.name}
                <i className="bi bi-arrow-right ms-1" />
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </div>
    </MarksProvider>
  );
}
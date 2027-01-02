import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CHAINS, CHAIN_IDS, chainBySlug, chainPath } from "@/lib/chains";
import {
  collectionsWord,
  formatDate,
  formatMonthYear,
  isStatusId,
  itemsWord,
  statusWeight,
} from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getCollectingCounts, getProgressMap } from "@/lib/collect";
import { syncCollectionStatuses } from "@/lib/collection-status";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { pickShareImage, socialMeta } from "@/lib/og";
import Filters from "@/components/Filters";
import CollectionCard from "@/components/CollectionCard";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ chain: string }>;
}): Promise<Metadata> {
  const { chain: slug } = await params;
  const id = chainBySlug(slug);
  if (!id) return { title: "Страница не найдена" };
  const { seoName } = CHAINS[id];
  const title = `${seoName} — игрушки сейчас: каталог коллекций | ${SITE_NAME}`;
  const description = `Все коллекции игрушек и мерча ${seoName}: что идёт сейчас, скоро и завершено, предметы и даты акций. Каталог «${SITE_NAME}».`;
  const collections = await prisma.collection.findMany({
    where: { chain: id },
    select: { coverImage: true, status: true, startDate: true },
  });
  return {
    title,
    description,
    alternates: { canonical: chainPath(id) },
    ...socialMeta({
      title,
      description,
      url: `${SITE_URL}${chainPath(id)}`,
      image: pickShareImage(collections),
    }),
  };
}

export default async function ChainPage({
  params,
  searchParams,
}: {
  params: Promise<{ chain: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { chain: slug } = await params;
  const id = chainBySlug(slug);
  if (!id) notFound();

  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "";
  const q = typeof sp.q === "string" ? sp.q : "";

  await syncCollectionStatuses();

  const where: { chain: string; status?: string } = { chain: id };
  if (isStatusId(status)) where.status = status;

  const [collections, collectingCounts] = await Promise.all([
    prisma.collection.findMany({
      where,
      include: {
        _count: { select: { items: true } },
        items: { select: { name: true, synonyms: true } },
      },
    }),
    getCollectingCounts(),
  ]);

  const qLower = q.trim().toLowerCase();
  const visible = collections
    .filter(
      (c) =>
        !qLower ||
        c.title.toLowerCase().includes(qLower) ||
        c.description.toLowerCase().includes(qLower) ||
        c.items.some(
          (it) =>
            it.name.toLowerCase().includes(qLower) ||
            it.synonyms.toLowerCase().includes(qLower)
        )
    )
    .sort(
      (a, b) =>
        statusWeight(a.status) - statusWeight(b.status) ||
        b.startDate.getTime() - a.startDate.getTime()
    );

  const chainMeta = CHAINS[id];
  const activeCount = collections.filter((c) => c.status === "active").length;
  const itemCount = collections.reduce((sum, c) => sum + c._count.items, 0);
  const heading = `${chainMeta.seoName}: игрушки и коллекции мерча`;
  const activeNow = collections
    .filter((c) => c.status === "active")
    .sort((a, b) => b.startDate.getTime() - a.startDate.getTime());
  const upcoming = collections
    .filter((c) => c.status === "upcoming")
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime());

  const user = await getSessionUser();
  const progress = user ? await getProgressMap(user.id) : {};

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: heading,
        description: `Каталог коллекционных игрушек и мерча из ${chainMeta.seoName}: текущие акции, завершённые коллекции, предметы и даты проведения.`,
        url: `${SITE_URL}${chainPath(id)}`,
        inLanguage: "ru",
        isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_URL },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: visible.length,
          itemListElement: visible.map((c, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: c.title,
            url: `${SITE_URL}/collections/${c.slug}`,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Каталог", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: chainMeta.name,
            item: `${SITE_URL}${chainPath(id)}`,
          },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <section className="hero">
        <div className="container">
          <Link href="/" className="back-link back-link-light d-inline-block mb-3">
            <i className="bi bi-arrow-left me-1" />
            Все коллекции
          </Link>
          <h1 className="display-6 mb-3">
            {chainMeta.emoji} {heading}
          </h1>
          <p className="lead mb-4">
            Каталог коллекционных игрушек и мерча из {chainMeta.seoName}:
            текущие акции, завершённые коллекции, все предметы и даты
            проведения.
          </p>
          <div className="d-flex flex-wrap gap-2">
            <span className="hero-stat">
              <b>{collections.length}</b> коллекций
            </span>
            <span className="hero-stat">
              <b>{activeCount}</b> идут сейчас
            </span>
            <span className="hero-stat">
              <b>{itemCount}</b> предметов
            </span>
          </div>
        </div>
      </section>

      <div className="container">
        <section className="mt-4 mb-4">
          <h2 className="h4 mb-3">
            Какие игрушки сейчас — {formatMonthYear(new Date())}
          </h2>
          {activeNow.length > 0 ? (
            <>
              <p className="mb-2">
                В сети {chainMeta.name} сейчас{" "}
                {activeNow.length === 1 ? "идёт" : "идут"} {activeNow.length}{" "}
                {collectionsWord(activeNow.length)} с игрушками и мерчем:
              </p>
              <ul className="mb-0">
                {activeNow.map((c) => (
                  <li key={c.id}>
                    <Link href={`/collections/${c.slug}`}>{c.title}</Link> — с{" "}
                    {formatDate(c.startDate)}
                    {c.endDate ? ` по ${formatDate(c.endDate)}` : ""},{" "}
                    {c._count.items} {itemsWord(c._count.items)}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <p className="mb-2">
                Сейчас активных акций в сети {chainMeta.name} нет
                {upcoming.length > 0 ? ", но скоро стартуют:" : "."}
              </p>
              {upcoming.length > 0 && (
                <ul className="mb-2">
                  {upcoming.map((c) => (
                    <li key={c.id}>
                      <Link href={`/collections/${c.slug}`}>{c.title}</Link> — с{" "}
                      {formatDate(c.startDate)}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mb-0 text-secondary">
                Завершённые коллекции — в каталоге ниже, недостающие игрушки
                можно найти в <Link href="/exchanges">обменах</Link>.
              </p>
            </>
          )}
        </section>

        <Filters chain={id} status={status} q={q} />

        {visible.length === 0 ? (
          <div className="text-center py-5">
            <div className="display-6 mb-3">🔍</div>
            <h2 className="h5">Ничего не нашлось</h2>
            <p className="text-secondary">
              Попробуйте изменить фильтры или поисковый запрос.
            </p>
            <Link href={chainPath(id)} className="btn btn-outline-dark">
              Сбросить фильтры
            </Link>
          </div>
        ) : (
          <div className="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-4">
            {visible.map((c, i) => (
              <div className="col" key={c.id}>
                <CollectionCard
                  collectionId={c.id}
                  slug={c.slug}
                  title={c.title}
                  chain={c.chain}
                  status={c.status}
                  coverImage={c.coverImage}
                  eager={i < 3}
                  startDate={c.startDate.toISOString()}
                  endDate={c.endDate ? c.endDate.toISOString() : null}
                  itemCount={c._count.items}
                  collectingCount={collectingCounts[c.id] ?? 0}
                  loggedIn={!!user}
                  initialProgress={progress[c.id] ?? null}
                />
              </div>
            ))}
          </div>
        )}

        <div className="mt-4">
          <span className="text-secondary me-2">Другие сети:</span>
          {CHAIN_IDS.filter((other) => other !== id).map((other) => (
            <Link
              key={other}
              href={chainPath(other)}
              className="badge chain-badge me-2 mb-2"
              style={{ backgroundColor: CHAINS[other].color }}
            >
              {CHAINS[other].emoji} {CHAINS[other].name}
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}

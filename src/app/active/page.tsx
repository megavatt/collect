import Link from "next/link";
import type { Metadata } from "next";
import { CHAINS, CHAIN_IDS, chainPath, type ChainId } from "@/lib/chains";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getCollectingCounts, getProgressMap } from "@/lib/collect";
import { syncCollectionStatuses } from "@/lib/collection-status";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { pickShareImage, socialMeta } from "@/lib/og";
import Filters from "@/components/Filters";
import CollectionCard from "@/components/CollectionCard";

export const dynamic = "force-dynamic";

const TITLE = `Текущие акции с игрушками и мерчем — что идёт сейчас | ${SITE_NAME}`;
const DESCRIPTION = `Какие акции с игрушками и коллекционным мерчем идут сейчас во Вкусно — и точка, ROSTIC'S, Бургер Кинг и Додо Пицца: даты проведения, предметы и фото. Каталог «${SITE_NAME}».`;

export async function generateMetadata(): Promise<Metadata> {
  const collections = await prisma.collection.findMany({
    where: { status: "active" },
    select: { coverImage: true, status: true, startDate: true },
  });
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: "/active" },
    ...socialMeta({
      title: TITLE,
      description: DESCRIPTION,
      url: `${SITE_URL}/active`,
      image: pickShareImage(collections),
    }),
  };
}

export default async function ActivePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";

  await syncCollectionStatuses();

  const [collections, collectingCounts] = await Promise.all([
    prisma.collection.findMany({
      where: { status: "active" },
      include: {
        _count: { select: { items: true } },
        items: { select: { name: true, synonyms: true } },
      },
      orderBy: { startDate: "desc" },
    }),
    getCollectingCounts(),
  ]);

  const qLower = q.trim().toLowerCase();
  const visible = collections.filter(
    (c) =>
      !qLower ||
      c.title.toLowerCase().includes(qLower) ||
      c.description.toLowerCase().includes(qLower) ||
      c.items.some(
        (it) =>
          it.name.toLowerCase().includes(qLower) ||
          it.synonyms.toLowerCase().includes(qLower)
      )
  );

  const itemCount = collections.reduce((sum, c) => sum + c._count.items, 0);
  const heading = "Текущие акции: игрушки и мерч из фастфуда";

  const user = await getSessionUser();
  const progress = user ? await getProgressMap(user.id) : {};

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: heading,
        description: DESCRIPTION,
        url: `${SITE_URL}/active`,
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
          { "@type": "ListItem", position: 2, name: "Текущие акции" },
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
          <h1 className="display-6 mb-3">🔥 {heading}</h1>
          <p className="lead mb-4">
            Акции с коллекционными игрушками и мерчем, которые идут прямо
            сейчас: даты проведения, все предметы и фото.
          </p>
          <div className="d-flex flex-wrap gap-2">
            <span className="hero-stat">
              <b>{collections.length}</b> акций идёт сейчас
            </span>
            <span className="hero-stat">
              <b>{itemCount}</b> предметов
            </span>
          </div>
        </div>
      </section>

      <div className="container">
        <Filters chain="" status="active" q={q} />

        {visible.length === 0 ? (
          <div className="text-center py-5">
            <div className="display-6 mb-3">🔍</div>
            <h2 className="h5">
              {q ? "Ничего не нашлось" : "Сейчас нет активных акций"}
            </h2>
            <p className="text-secondary">
              {q
                ? "Попробуйте изменить поисковый запрос."
                : "Загляните в каталог — там есть завершённые и анонсированные коллекции."}
            </p>
            <Link href="/" className="btn btn-outline-dark">
              Все коллекции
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
          <span className="text-secondary me-2">Акции по сетям:</span>
          {CHAIN_IDS.map((id: ChainId) => (
            <Link
              key={id}
              href={`${chainPath(id)}?status=active`}
              className="badge chain-badge me-2 mb-2"
              style={{ backgroundColor: CHAINS[id].color }}
            >
              {CHAINS[id].emoji} {CHAINS[id].name}
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
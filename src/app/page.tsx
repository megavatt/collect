import Link from "next/link";
import { permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { CHAINS, chainPath, isChainId, type ChainId } from "@/lib/chains";
import { isStatusId, statusWeight } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getCollectingCounts, getProgressMap } from "@/lib/collect";
import { syncCollectionStatuses } from "@/lib/collection-status";
import { SITE_TITLE, SITE_DESCRIPTION, SITE_URL, absoluteUrl } from "@/lib/site";
import { socialMeta } from "@/lib/og";
import Filters from "@/components/Filters";
import CollectionCard from "@/components/CollectionCard";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    alternates: { canonical: "/" },
    ...socialMeta({
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
      url: SITE_URL,
      image: { url: absoluteUrl("/img/og-cover.png"), width: 1200, height: 630 },
    }),
  };
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const chain = typeof sp.chain === "string" ? sp.chain : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const q = typeof sp.q === "string" ? sp.q : "";

  if (isChainId(chain)) {
    const params = new URLSearchParams();
    if (isStatusId(status)) params.set("status", status);
    if (q.trim()) params.set("q", q.trim());
    const qs = params.toString();
    permanentRedirect(qs ? `${chainPath(chain)}?${qs}` : chainPath(chain));
  }

  if (status === "active") {
    permanentRedirect(
      q.trim() ? `/active?q=${encodeURIComponent(q.trim())}` : "/active"
    );
  }

  await syncCollectionStatuses();

  const where: { status?: string } = {};
  if (isStatusId(status)) where.status = status;

  const [collections, totals, collectingCounts] = await Promise.all([
    prisma.collection.findMany({
      where,
      include: {
        _count: { select: { items: true } },
        items: { select: { name: true, synonyms: true } },
      },
    }),
    prisma.collection.findMany({
      select: { status: true, _count: { select: { items: true } } },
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

  const activeCount = totals.filter((c) => c.status === "active").length;
  const itemCount = totals.reduce((sum, c) => sum + c._count.items, 0);

  const user = await getSessionUser();
  const progress = user ? await getProgressMap(user.id) : {};

  return (
    <>
      <section className="hero">
        <div className="container">
          <h1 className="display-6 mb-3">Коллекции мерча из фастфуда</h1>
          <p className="lead mb-4">
            Игрушки, брелоки и карточки из «Вкусно — и точка», ROSTIC&apos;S,
            Бургер Кинг и Додо Пицца. Следи за акциями, отмечай, что есть, и
            меняйся с другими коллекционерами.
          </p>
          <div className="mb-4">
            {user ? (
              <Link href="/exchanges" className="btn btn-accent">
                <i className="bi bi-arrow-left-right me-1" />
                Подобрать обмены
              </Link>
            ) : (
              <Link href="/login" className="btn btn-accent">
                <i className="bi bi-box-arrow-in-right me-1" />
                Войти через VK
              </Link>
            )}
          </div>
          <div className="d-flex flex-wrap gap-2">
            <span className="hero-stat">
              <b>{totals.length}</b> коллекций
            </span>
            <Link href="/active" className="hero-stat hero-stat-link">
              <b>{activeCount}</b> идут сейчас
            </Link>
            <span className="hero-stat">
              <b>{itemCount}</b> предметов
            </span>
          </div>
        </div>
      </section>

      <div className="container">
        <Filters chain={chain} status={status} q={q} />

        {visible.length === 0 ? (
          <div className="text-center py-5">
            <div className="display-6 mb-3">🔍</div>
            <h2 className="h5">Ничего не нашлось</h2>
            <p className="text-secondary">
              Попробуйте изменить фильтры или поисковый запрос.
            </p>
            <Link href="/" className="btn btn-outline-dark">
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
          {Object.entries(CHAINS).map(([id, meta]) => (
            <Link
              key={id}
              href={chainPath(id as ChainId)}
              className="badge chain-badge me-2 mb-2"
              style={{ backgroundColor: meta.color }}
            >
              {meta.emoji} {meta.name}
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
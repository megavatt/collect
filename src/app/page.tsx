import Link from "next/link";
import type { Metadata } from "next";
import { CHAINS } from "@/lib/chains";
import { isChainId } from "@/lib/chains";
import { isStatusId, statusWeight } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import Filters from "@/components/Filters";
import CollectionCard from "@/components/CollectionCard";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const chain = typeof sp.chain === "string" ? sp.chain : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const q = typeof sp.q === "string" ? sp.q : "";

  const where: { chain?: string; status?: string } = {};
  if (isChainId(chain)) where.chain = chain;
  if (isStatusId(status)) where.status = status;

  const [collections, totals] = await Promise.all([
    prisma.collection.findMany({
      where,
      include: { _count: { select: { items: true } } },
    }),
    prisma.collection.findMany({
      select: { status: true, _count: { select: { items: true } } },
    }),
  ]);

  const qLower = q.trim().toLowerCase();
  const visible = collections
    .filter(
      (c) =>
        !qLower ||
        c.title.toLowerCase().includes(qLower) ||
        c.description.toLowerCase().includes(qLower)
    )
    .sort(
      (a, b) =>
        statusWeight(a.status) - statusWeight(b.status) ||
        b.startDate.getTime() - a.startDate.getTime()
    );

  const activeCount = totals.filter((c) => c.status === "active").length;
  const itemCount = totals.reduce((sum, c) => sum + c._count.items, 0);

  return (
    <>
      <section className="hero">
        <div className="container">
          <h1 className="display-6 mb-3">Коллекции мерча из фастфуда 🍟</h1>
          <p className="lead mb-4">
            Игрушки, брелоки и карточки из «Вкусно — и точка», ROSTIC&apos;S,
            Бургер Кинг и Додо Пицца. Следи за акциями и собирай коллекции.
          </p>
          <div className="d-flex flex-wrap gap-2">
            <span className="hero-stat">
              <b>{totals.length}</b> коллекций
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
            {visible.map((c) => (
              <div className="col" key={c.id}>
                <CollectionCard
                  slug={c.slug}
                  title={c.title}
                  chain={c.chain}
                  status={c.status}
                  coverImage={c.coverImage}
                  startDate={c.startDate.toISOString()}
                  endDate={c.endDate ? c.endDate.toISOString() : null}
                  itemCount={c._count.items}
                />
              </div>
            ))}
          </div>
        )}

        <div className="mt-4">
          {Object.entries(CHAINS).map(([id, meta]) => (
            <span
              key={id}
              className="badge chain-badge me-2 mb-2"
              style={{ backgroundColor: meta.color }}
            >
              {meta.emoji} {meta.name}
            </span>
          ))}
        </div>
      </div>
    </>
  );
}
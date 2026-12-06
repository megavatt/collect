import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser, isProfileComplete } from "@/lib/auth";
import {
  isExchangeTab,
  getExchangeCollections,
  getPartners,
  getExchangeCards,
  getArchivedExchanges,
  getIncomingPendingCount,
  type ExchangeTab,
} from "@/lib/exchanges";
import { formatDate } from "@/lib/format";
import PartnerCard from "@/components/exchanges/PartnerCard";
import ExchangeCardView from "@/components/exchanges/ExchangeCardView";

export const metadata: Metadata = {
  title: "Обмены — Собирушка",
  robots: { index: false, follow: false },
};

const TABS: { id: ExchangeTab; label: string; icon: string }[] = [
  { id: "find", label: "Подбор обмена", icon: "bi-people" },
  { id: "incoming", label: "Входящие", icon: "bi-inbox" },
  { id: "outgoing", label: "Исходящие", icon: "bi-send" },
  { id: "archive", label: "Архив", icon: "bi-archive" },
];

export default async function ExchangesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!isProfileComplete(user)) redirect("/onboarding");

  const sp = await searchParams;
  const tab = isExchangeTab(sp.tab) ? sp.tab : "find";
  const collectionSlug =
    typeof sp.collection === "string" ? sp.collection : "";

  const incomingCount = await getIncomingPendingCount(user.id);

  let body: ReactNode;
  let findCollectionSuffix = "";

  if (tab === "find") {
    const collections = await getExchangeCollections(user.id);
    const selected =
      collections.find((c) => c.slug === collectionSlug) ??
      collections[0] ??
      null;
    if (selected) findCollectionSuffix = `&collection=${selected.slug}`;
    const partners = selected ? await getPartners(user.id, selected.id) : [];

    body = (
      <>
        {!user.contactEnc && (
          <div className="alert exchange-alert d-flex align-items-start gap-2">
            <i className="bi bi-info-circle mt-1" />
            <span>
              Чтобы предлагать обмен, заполните контакт «Как со мной связаться»
              в{" "}
              <Link href="/profile" className="alert-link">
                кабинете
              </Link>
              . Без контакта обмен невозможен.
            </span>
          </div>
        )}
        {collections.length === 0 ? (
          <div className="card admin-card">
            <div className="card-body text-secondary">
              Пока нет коллекций для обмена. Откройте коллекцию в{" "}
              <Link href="/">каталоге</Link> и нажмите «Собираю» или «Собрал» —
              она появится здесь.
            </div>
          </div>
        ) : (
          <>
            <div className="meta-line mb-2">
              Выберите коллекцию, по которой хотите меняться:
            </div>
            <div className="exchange-collection-picker mb-4">
              {collections.map((c) => (
                <Link
                  key={c.id}
                  href={`/exchanges?tab=find&collection=${c.slug}`}
                  className={`exchange-collection-chip${selected?.id === c.id ? " active" : ""}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.coverImage} alt="" />
                  <span className="exchange-collection-chip-title">
                    {c.title}
                  </span>
                  <span
                    className={`badge progress-badge${c.status === "completed" ? " progress-badge-completed" : ""}`}
                  >
                    {c.status === "completed" ? "Собрал" : "Собираю"}
                  </span>
                </Link>
              ))}
            </div>
            {selected &&
              (partners.length === 0 ? (
                <div className="card admin-card">
                  <div className="card-body text-secondary">
                    Никто пока не ищет предметы коллекции «{selected.title}».
                    В подборе показываются пользователи с отметкой «Ищу» и
                    заполненным контактом.
                  </div>
                </div>
              ) : (
                <>
                  <div className="meta-line mb-2">
                    Пользователи, которые ищут предметы коллекции «
                    {selected.title}»:
                  </div>
                  <div className="partner-scroller">
                    {partners.map((p) => (
                      <PartnerCard
                        key={p.user.id}
                        partner={p}
                        collectionId={selected.id}
                        canPropose={!!user.contactEnc}
                      />
                    ))}
                  </div>
                </>
              ))}
          </>
        )}
      </>
    );
  } else if (tab === "incoming" || tab === "outgoing") {
    const cards = await getExchangeCards(user.id, tab);
    body =
      cards.length === 0 ? (
        <div className="card admin-card">
          <div className="card-body text-secondary">
            {tab === "incoming" ? (
              <>
                Входящих предложений пока нет. Когда кто-то предложит вам
                обмен, он появится здесь.
              </>
            ) : (
              <>
                Исходящих предложений пока нет. Найдите партнёра во вкладке{" "}
                <Link href="/exchanges?tab=find">«Подбор обмена»</Link>.
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {cards.map((card) => (
            <ExchangeCardView key={card.id} card={card} direction={tab} />
          ))}
        </div>
      );
  } else {
    const archived = await getArchivedExchanges(user.id);
    body =
      archived.length === 0 ? (
        <div className="card admin-card">
          <div className="card-body text-secondary">
            Архив пуст. Сюда попадают принятые обмены, у которых истёк
            трёхдневный срок показа контакта.
          </div>
        </div>
      ) : (
        <div className="card admin-card">
          <ul className="list-group list-group-flush">
            {archived.map((a) => (
              <li key={a.id} className="list-group-item my-collection-row">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="my-collection-thumb"
                  src={a.collection.coverImage}
                  alt=""
                />
                <div className="flex-grow-1 min-w-0">
                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <Link
                      href={`/collections/${a.collection.slug}`}
                      className="my-collection-title"
                    >
                      {a.collection.title}
                    </Link>
                    <span className="badge exchange-archived-badge">
                      <i className="bi bi-archive me-1" />В архиве
                    </span>
                  </div>
                  <div className="meta-line mt-1">
                    Обмен с {a.counterpart.nickname}
                    {a.counterpart.city ? ` (${a.counterpart.city})` : ""} ·
                    принят {formatDate(a.acceptedAt)}
                  </div>
                  <div className="meta-line">
                    Контакт скрыт по истечении 3 дней
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      );
  }

  return (
    <div className="container exchanges-shell">
      <h1 className="h3 mb-3">
        <i className="bi bi-arrow-left-right me-2" />
        Обмены
      </h1>
      <ul className="nav nav-pills exchanges-tabs mb-4">
        {TABS.map((t) => (
          <li className="nav-item" key={t.id}>
            <Link
              href={`/exchanges?tab=${t.id}${t.id === "find" ? findCollectionSuffix : ""}`}
              className={`nav-link${tab === t.id ? " active" : ""}`}
            >
              <i className={`bi ${t.icon} me-1`} />
              {t.label}
              {t.id === "incoming" && incomingCount > 0 && (
                <span className="badge exchanges-tab-badge ms-1">
                  {incomingCount}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      {body}
    </div>
  );
}
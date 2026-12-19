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
  getMyMarkCounts,
  getDemandForMyItems,
  getGuestExchangePreview,
  type ExchangeTab,
} from "@/lib/exchanges";
import { formatDate, itemsWord, participantsWord } from "@/lib/format";
import PartnersView from "@/components/exchanges/PartnersView";
import GuestExchangePreview from "@/components/exchanges/GuestExchangePreview";
import ExchangeCardView from "@/components/exchanges/ExchangeCardView";
import UserRatingBadge from "@/components/exchanges/UserRatingBadge";
import ConfirmExchangeButton from "@/components/exchanges/ConfirmExchangeButton";
import ReviewButton from "@/components/exchanges/ReviewButton";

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
  if (user && !isProfileComplete(user)) redirect("/onboarding");

  if (!user) {
    const preview = await getGuestExchangePreview();
    return (
      <div className="container exchanges-shell">
        <h1 className="h3 mb-3">
          <i className="bi bi-arrow-left-right me-2" />
          Обмены
        </h1>
        <GuestExchangePreview
          partners={preview.partners}
          collectionTitle={preview.collectionTitle}
          vkEnabled={!!process.env.VK_CLIENT_ID}
          telegramUsername={process.env.TELEGRAM_BOT_USERNAME || ""}
        />
      </div>
    );
  }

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
    const myMarks = selected
      ? await getMyMarkCounts(user.id, selected.id)
      : { want: 0, trade: 0 };
    const demand = await getDemandForMyItems(user.id);
    const demandSeekers = new Set(
      demand.flatMap((d) => d.items.flatMap((i) => i.seekerIds))
    ).size;

    body = (
      <>
        {!user.contactEnc && (
          <div className="alert exchange-alert d-flex align-items-start gap-2">
            <i className="bi bi-info-circle mt-1" />
            <span>
              Заполните контакт «Как со мной связаться» в{" "}
              <Link href="/profile" className="alert-link">
                кабинете
              </Link>
              : без него вы не видны другим участникам и не можете предлагать
              обмен.
            </span>
          </div>
        )}
        {demand.length > 0 && (
          <div className="alert exchange-alert d-flex align-items-start gap-2">
            <i className="bi bi-lightbulb mt-1" />
            <span>
              Ваши предметы {demandSeekers === 1 ? "ищет" : "ищут"}{" "}
              {demandSeekers} {participantsWord(demandSeekers)} в коллекциях:{" "}
              {demand.map((d, idx) => (
                <span key={d.collection.id}>
                  {idx > 0 && ", "}
                  <Link
                    href={`/collections/${d.collection.slug}`}
                    className="alert-link"
                  >
                    {d.collection.title}
                  </Link>{" "}
                  — {d.items.length} {itemsWord(d.items.length)}
                </span>
              ))}
              . Если есть лишние экземпляры — отметьте «Меняю» на странице
              коллекции, и вас найдут в подборе.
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
                <PartnersView
                  key={selected.id}
                  partners={partners}
                  collectionId={selected.id}
                  collectionSlug={selected.slug}
                  collectionTitle={selected.title}
                  canPropose={!!user.contactEnc}
                  myMarks={myMarks}
                />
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
            трёхдневный срок показа контакта, обмены, которые оба участника
            подтвердили кнопкой «Обмен состоялся», и предложения, оставшиеся
            без ответа 7 дней.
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
                    {a.completed ? (
                      <span className="badge exchange-accepted-badge">
                        <i className="bi bi-check2-circle me-1" />
                        Состоялся
                      </span>
                    ) : a.unanswered ? (
                      <span className="badge exchange-archived-badge">
                        <i className="bi bi-hourglass-split me-1" />
                        Истёк без ответа
                      </span>
                    ) : (
                      <span className="badge exchange-archived-badge">
                        <i className="bi bi-archive me-1" />В архиве
                      </span>
                    )}
                  </div>
                  <div className="meta-line mt-1 d-flex align-items-center gap-2 flex-wrap">
                    <span>
                      Обмен с{" "}
                      <Link
                        href={`/u/${encodeURIComponent(a.counterpart.nickname)}`}
                        className="partner-nickname-link"
                      >
                        {a.counterpart.nickname}
                      </Link>
                      {a.counterpart.city ? ` (${a.counterpart.city})` : ""} ·{" "}
                      {a.acceptedAt
                        ? `принят ${formatDate(a.acceptedAt)}`
                        : `предложен ${formatDate(a.createdAt)}`}
                    </span>
                    <UserRatingBadge
                      userId={a.counterpart.id}
                      nickname={a.counterpart.nickname}
                      rating={a.counterpart.rating}
                    />
                  </div>
                  <div className="meta-line">
                    {a.completed
                      ? "Обмен подтверждён обоими участниками"
                      : a.unanswered
                        ? "Предложение осталось без ответа и истекло через 7 дней"
                        : "Контакт скрыт по истечении 3 дней"}
                  </div>
                  {!a.unanswered && (
                    <div className="mt-2 exchange-archive-action">
                      {a.completed ? (
                        <ReviewButton
                          exchangeId={a.id}
                          existing={a.myReview}
                          compact
                        />
                      ) : a.myConfirmed ? (
                        <span className="badge exchange-state-badge">
                          <i className="bi bi-hourglass-split me-1" />
                          Ждём подтверждения партнёра
                        </span>
                      ) : (
                        <ConfirmExchangeButton exchangeId={a.id} compact />
                      )}
                    </div>
                  )}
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
import Link from "next/link";
import { PENDING_WINDOW_MS, type ExchangeCard } from "@/lib/exchanges";
import { formatDate } from "@/lib/format";
import ExchangeItems from "@/components/exchanges/ExchangeItems";
import RespondButtons from "@/components/exchanges/RespondButtons";
import UserRatingBadge from "@/components/exchanges/UserRatingBadge";
import MatchBadge from "@/components/exchanges/MatchBadge";
import DeliveryIcons from "@/components/exchanges/DeliveryIcons";
import ConfirmExchangeButton from "@/components/exchanges/ConfirmExchangeButton";

export default function ExchangeCardView({
  card,
  direction,
}: {
  card: ExchangeCard;
  direction: "incoming" | "outgoing";
}) {
  const { counterpart } = card;
  return (
    <div className="card admin-card exchange-card">
      <div className="card-body">
        <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="exchange-collection-thumb"
            src={card.collection.coverImage}
            alt=""
          />
          <Link
            href={`/collections/${card.collection.slug}`}
            className="my-collection-title"
          >
            {card.collection.title}
          </Link>
          {card.status === "pending" ? (
            <span className="badge progress-badge">
              <i className="bi bi-hourglass-split me-1" />
              {direction === "incoming" ? "Ждёт вашего ответа" : "Ждём ответа"}
            </span>
          ) : (
            <span className="badge exchange-accepted-badge">
              <i className="bi bi-check-circle me-1" />
              Принято
            </span>
          )}
          <span className="meta-line ms-auto">
            {formatDate(card.createdAt)}
          </span>
        </div>
        {card.status === "pending" && (
          <div className="meta-line mb-2">
            <i className="bi bi-hourglass-split me-1" />
            Без ответа предложение истечёт{" "}
            {formatDate(
              new Date(card.createdAt.getTime() + PENDING_WINDOW_MS)
            )}{" "}
            и уйдёт в архив
          </div>
        )}
        <div className="d-flex align-items-center gap-2 mb-2">
          {counterpart.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="partner-avatar" src={counterpart.avatar} alt="" />
          ) : (
            <i className="bi bi-person-circle partner-avatar-placeholder" />
          )}
          <div className="min-w-0">
            <div className="d-flex align-items-center gap-2">
              <Link
                href={`/u/${encodeURIComponent(counterpart.nickname)}`}
                className="partner-nickname partner-nickname-link"
              >
                {counterpart.nickname}
              </Link>
              <UserRatingBadge
                userId={counterpart.id}
                nickname={counterpart.nickname}
                rating={counterpart.rating}
              />
              <MatchBadge match={card.match} />
            </div>
            {counterpart.city && (
              <div className="meta-line">
                <i className="bi bi-geo-alt" />
                {counterpart.city}
              </div>
            )}
            <div className="meta-line">
              <i className="bi bi-truck me-1" />
              <DeliveryIcons services={counterpart.deliveryServices} />
            </div>
          </div>
        </div>
        {card.message && (
          <div className="exchange-message mb-2">
            <div className="exchange-message-label">
              <i className="bi bi-chat-left-text me-1" />
              Сообщение
            </div>
            <div className="exchange-message-text">{card.message}</div>
          </div>
        )}
        {(card.offerGive.length > 0 || card.offerGet.length > 0) && (
          <div className="exchange-offer mb-2">
            <div className="exchange-offer-label">
              <i className="bi bi-arrow-left-right me-1" />
              Предложение на момент отправки
            </div>
            <div className="exchange-items-grid">
              <ExchangeItems
                label={
                  direction === "incoming"
                    ? `${counterpart.nickname} отдаёт`
                    : "Вы отдаёте"
                }
                icon="bi-box-arrow-up"
                items={card.offerGive}
                emptyText="Нет предметов"
              />
              <ExchangeItems
                label={
                  direction === "incoming"
                    ? `${counterpart.nickname} хочет получить`
                    : "Вы хотите получить"
                }
                icon="bi-box-arrow-in-down"
                items={card.offerGet}
                emptyText="Нет предметов"
              />
            </div>
          </div>
        )}
        <div className="exchange-items-grid">
          <ExchangeItems
            label={`${counterpart.nickname} ищет`}
            icon="bi-search"
            items={card.wants}
            emptyText="Ничего не ищет"
            matchedIds={card.match.wantIds}
            collapse
          />
          <ExchangeItems
            label={`${counterpart.nickname} меняет`}
            icon="bi-arrow-left-right"
            items={card.trades}
            emptyText="Пока ничего не меняет"
            matchedIds={card.match.tradeIds}
            collapse
          />
        </div>
        {card.status === "accepted" &&
          (card.contact ? (
            <div className="exchange-contact mt-2">
              <div className="exchange-contact-label">
                <i className="bi bi-chat-dots me-1" />
                Контакт для связи
              </div>
              <div className="exchange-contact-value">{card.contact}</div>
              {card.contactUntil && (
                <div className="exchange-contact-until">
                  Открыт до {formatDate(card.contactUntil)} — дальше обмен
                  уйдёт в архив
                </div>
              )}
            </div>
          ) : (
            <div className="text-secondary small mt-2">
              Контакт не указан
            </div>
          ))}
        {direction === "incoming" && card.status === "pending" && (
          <RespondButtons exchangeId={card.id} />
        )}
        {card.status === "accepted" &&
          (card.myConfirmed ? (
            <div className="mt-2">
              <span className="badge exchange-state-badge">
                <i className="bi bi-hourglass-split me-1" />
                Вы подтвердили — ждём подтверждения партнёра
              </span>
            </div>
          ) : (
            <div className="mt-2 exchange-confirm-action">
              <ConfirmExchangeButton exchangeId={card.id} />
            </div>
          ))}
      </div>
    </div>
  );
}
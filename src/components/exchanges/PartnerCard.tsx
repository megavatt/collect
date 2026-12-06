import Link from "next/link";
import type { ExchangePartner } from "@/lib/exchanges";
import ExchangeItems from "@/components/exchanges/ExchangeItems";
import ProposeButton from "@/components/exchanges/ProposeButton";

export default function PartnerCard({
  partner,
  collectionId,
  canPropose,
}: {
  partner: ExchangePartner;
  collectionId: string;
  canPropose: boolean;
}) {
  const { user, wants, trades, exchangeState, exchangeDirection } = partner;
  const exchangeTabHref = `/exchanges?tab=${exchangeDirection ?? "incoming"}`;

  return (
    <div className="card admin-card partner-card">
      <div className="card-body d-flex flex-column gap-2">
        <div className="d-flex align-items-center gap-2">
          {user.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="partner-avatar" src={user.avatar} alt="" />
          ) : (
            <i className="bi bi-person-circle partner-avatar-placeholder" />
          )}
          <div className="min-w-0">
            <div className="partner-nickname">{user.nickname}</div>
            <div className="meta-line">
              <i className="bi bi-geo-alt" />
              {user.city}
            </div>
          </div>
        </div>
        <ExchangeItems
          label="Ищет"
          icon="bi-search"
          items={wants}
          emptyText="Ничего не ищет"
        />
        <ExchangeItems
          label="Меняет"
          icon="bi-arrow-left-right"
          items={trades}
          emptyText="Пока ничего не меняет"
        />
        <div className="mt-auto pt-1">
          {exchangeState === "none" &&
            (canPropose ? (
              <ProposeButton collectionId={collectionId} toUserId={user.id} />
            ) : (
              <Link
                href="/profile"
                className="btn btn-sm btn-outline-secondary w-100"
              >
                Заполните контакт для обмена
              </Link>
            ))}
          {exchangeState === "outgoing" && (
            <span className="badge exchange-state-badge w-100">
              <i className="bi bi-hourglass-split me-1" />
              Предложение отправлено
            </span>
          )}
          {exchangeState === "incoming" && (
            <Link
              href={exchangeTabHref}
              className="btn btn-sm btn-outline-dark w-100"
            >
              У вас входящее предложение
            </Link>
          )}
          {exchangeState === "active" && (
            <Link
              href={exchangeTabHref}
              className="btn btn-sm btn-outline-success w-100"
            >
              <i className="bi bi-check-circle me-1" />
              Обмен активен
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
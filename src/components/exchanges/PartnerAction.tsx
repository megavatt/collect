import Link from "next/link";
import type { ExchangePartner } from "@/lib/exchanges";
import ProposeButton from "@/components/exchanges/ProposeButton";

// Кнопка/статус обмена с партнёром: общий для карточек и компактной таблицы.
// В таблице на узких экранах текст скрывается, остаётся иконка (aria-label).
export default function PartnerAction({
  partner,
  collectionId,
  canPropose,
  compact = false,
}: {
  partner: ExchangePartner;
  collectionId: string;
  canPropose: boolean;
  compact?: boolean;
}) {
  const { user, exchangeState, exchangeDirection } = partner;
  const exchangeTabHref = `/exchanges?tab=${exchangeDirection ?? "incoming"}`;
  const fullWidth = compact ? "" : " w-100";
  const compactClass = compact ? " exchange-action-compact" : "";

  if (exchangeState === "none") {
    return canPropose ? (
      <ProposeButton
        collectionId={collectionId}
        toUserId={user.id}
        compact={compact}
        match={partner.match}
        partnerName={user.nickname}
      />
    ) : (
      <Link
        href="/profile"
        className={`btn btn-sm btn-outline-secondary${fullWidth}${compactClass}`}
        title={compact ? "Заполните контакт для обмена" : undefined}
        aria-label={compact ? "Заполните контакт для обмена" : undefined}
      >
        {compact && <i className="bi bi-person-plus exchange-action-icon" />}
        <span className="exchange-action-label">
          {compact ? "Нужен контакт" : "Заполните контакт для обмена"}
        </span>
      </Link>
    );
  }

  if (exchangeState === "outgoing") {
    return (
      <span
        className={`badge exchange-state-badge${fullWidth}${compactClass}`}
        title={compact ? "Предложение отправлено" : undefined}
        aria-label={compact ? "Предложение отправлено" : undefined}
      >
        <i className="bi bi-hourglass-split exchange-action-icon" />
        <span className="exchange-action-label">
          {compact ? "Отправлено" : "Предложение отправлено"}
        </span>
      </span>
    );
  }

  if (exchangeState === "incoming") {
    return (
      <Link
        href={exchangeTabHref}
        className={`btn btn-sm btn-outline-dark${fullWidth}${compactClass}`}
        title={compact ? "У вас входящее предложение" : undefined}
        aria-label={compact ? "У вас входящее предложение" : undefined}
      >
        {compact && <i className="bi bi-inbox exchange-action-icon" />}
        <span className="exchange-action-label">
          {compact ? "Входящее" : "У вас входящее предложение"}
        </span>
      </Link>
    );
  }

  return (
    <Link
      href={exchangeTabHref}
      className={`btn btn-sm btn-outline-success${fullWidth}${compactClass}`}
      title={compact ? "Обмен активен" : undefined}
      aria-label={compact ? "Обмен активен" : undefined}
    >
      <i className="bi bi-check-circle exchange-action-icon" />
      <span className="exchange-action-label">
        {compact ? "Активен" : "Обмен активен"}
      </span>
    </Link>
  );
}
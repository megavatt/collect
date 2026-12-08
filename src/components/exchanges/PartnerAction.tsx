import Link from "next/link";
import type { ExchangePartner } from "@/lib/exchanges";
import ProposeButton from "@/components/exchanges/ProposeButton";

// Кнопка/статус обмена с партнёром: общий для карточек и компактной таблицы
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

  if (exchangeState === "none") {
    return canPropose ? (
      <ProposeButton
        collectionId={collectionId}
        toUserId={user.id}
        compact={compact}
      />
    ) : (
      <Link
        href="/profile"
        className={`btn btn-sm btn-outline-secondary${fullWidth}`}
        title={compact ? "Заполните контакт для обмена" : undefined}
      >
        {compact ? "Нужен контакт" : "Заполните контакт для обмена"}
      </Link>
    );
  }

  if (exchangeState === "outgoing") {
    return (
      <span
        className={`badge exchange-state-badge${fullWidth}`}
        title={compact ? "Предложение отправлено" : undefined}
      >
        <i className="bi bi-hourglass-split me-1" />
        {compact ? "Отправлено" : "Предложение отправлено"}
      </span>
    );
  }

  if (exchangeState === "incoming") {
    return (
      <Link
        href={exchangeTabHref}
        className={`btn btn-sm btn-outline-dark${fullWidth}`}
        title={compact ? "У вас входящее предложение" : undefined}
      >
        {compact && <i className="bi bi-inbox me-1" />}
        {compact ? "Входящее" : "У вас входящее предложение"}
      </Link>
    );
  }

  return (
    <Link
      href={exchangeTabHref}
      className={`btn btn-sm btn-outline-success${fullWidth}`}
      title={compact ? "Обмен активен" : undefined}
    >
      <i className="bi bi-check-circle me-1" />
      {compact ? "Активен" : "Обмен активен"}
    </Link>
  );
}
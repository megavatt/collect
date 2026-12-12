import type { ExchangeItemInfo } from "@/lib/exchanges";
import ExchangeItemChips from "@/components/exchanges/ExchangeItemChips";

export default function ExchangeItems({
  label,
  icon,
  items,
  emptyText,
  matchedIds,
  collapse = false,
}: {
  label: string;
  icon: string;
  items: ExchangeItemInfo[];
  emptyText: string;
  matchedIds?: string[];
  collapse?: boolean;
}) {
  return (
    <div className="exchange-items">
      <div className="exchange-items-label">
        <i className={`bi ${icon} me-1`} />
        {label}
      </div>
      {items.length === 0 ? (
        <span className="text-secondary small">{emptyText}</span>
      ) : (
        <ExchangeItemChips
          items={items}
          matchedIds={matchedIds}
          collapse={collapse}
        />
      )}
    </div>
  );
}
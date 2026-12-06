import type { ExchangeItemInfo } from "@/lib/exchanges";

export default function ExchangeItems({
  label,
  icon,
  items,
  emptyText,
}: {
  label: string;
  icon: string;
  items: ExchangeItemInfo[];
  emptyText: string;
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
        <div className="exchange-items-list">
          {items.map((it) => (
            <span key={it.id} className="exchange-item-chip" title={it.name}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.image} alt="" />
              <span className="exchange-item-name">{it.name}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
import type { ExchangeMatch } from "@/lib/exchanges";

export default function MatchBadge({ match }: { match: ExchangeMatch }) {
  const total = match.give + match.get;
  if (total === 0) return null;
  return (
    <span
      className="badge exchange-match-badge"
      title={`Совпадения: можно отдать ${match.give}, получить ${match.get}`}
    >
      <i className="bi bi-arrow-left-right me-1" />
      {total}
    </span>
  );
}
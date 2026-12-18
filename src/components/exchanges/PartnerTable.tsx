import Link from "next/link";
import type { ExchangePartner } from "@/lib/exchanges";
import PartnerAction from "@/components/exchanges/PartnerAction";
import UserRatingBadge from "@/components/exchanges/UserRatingBadge";
import MatchBadge from "@/components/exchanges/MatchBadge";
import DeliveryIcons from "@/components/exchanges/DeliveryIcons";
import ExchangeItemChips from "@/components/exchanges/ExchangeItemChips";

// Компактный вид списка партнёров: все колонки вмещаются без прокрутки
export default function PartnerTable({
  partners,
  collectionId,
  canPropose,
}: {
  partners: ExchangePartner[];
  collectionId: string;
  canPropose: boolean;
}) {
  return (
    <div className="card admin-card exchange-table-card">
      <table className="table exchange-table align-middle mb-0">
        <thead>
          <tr>
            <th className="ex-col-user">Пользователь</th>
            <th className="ex-col-city">Город</th>
            <th className="ex-col-delivery">Меняется через</th>
            <th className="ex-col-wants">Ищет</th>
            <th className="ex-col-trades">Меняет</th>
            <th className="ex-col-action">
              <span className="visually-hidden">Действие</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {partners.map((p) => (
            <tr key={p.user.id}>
              <td>
                <div className="d-flex align-items-center gap-2">
                  {p.user.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      className="partner-avatar exchange-table-avatar"
                      src={p.user.avatar}
                      alt=""
                    />
                  ) : (
                    <i className="bi bi-person-circle partner-avatar-placeholder exchange-table-avatar-placeholder" />
                  )}
                  <div className="min-w-0 flex-grow-1">
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <Link
                        href={`/u/${encodeURIComponent(p.user.nickname)}`}
                        className="partner-nickname partner-nickname-link"
                      >
                        {p.user.nickname}
                      </Link>
                      <UserRatingBadge
                        userId={p.user.id}
                        nickname={p.user.nickname}
                        rating={p.user.rating}
                      />
                      <MatchBadge match={p.match} />
                    </div>
                    <div className="exchange-table-user-meta">{p.user.city}</div>
                    <div className="exchange-table-user-meta">
                      <DeliveryIcons services={p.user.deliveryServices} />
                    </div>
                  </div>
                </div>
              </td>
              <td className="exchange-table-city">{p.user.city}</td>
              <td className="exchange-table-delivery">
                <DeliveryIcons services={p.user.deliveryServices} />
              </td>
              <td>
                {p.wants.length === 0 ? (
                  <span className="text-secondary">—</span>
                ) : (
                  <ExchangeItemChips
                    items={p.wants}
                    matchedIds={p.match.wantIds}
                    collapse
                  />
                )}
              </td>
              <td>
                {p.trades.length === 0 ? (
                  <span className="text-secondary">—</span>
                ) : (
                  <ExchangeItemChips
                    items={p.trades}
                    matchedIds={p.match.tradeIds}
                    collapse
                  />
                )}
              </td>
              <td className="exchange-table-action">
                <PartnerAction
                  partner={p}
                  collectionId={collectionId}
                  canPropose={canPropose}
                  compact
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
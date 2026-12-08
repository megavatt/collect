import type { ExchangeItemInfo, ExchangePartner } from "@/lib/exchanges";
import { deliveryServiceLabels } from "@/lib/delivery";
import PartnerAction from "@/components/exchanges/PartnerAction";
import UserRatingBadge from "@/components/exchanges/UserRatingBadge";

function ItemChips({ items }: { items: ExchangeItemInfo[] }) {
  if (items.length === 0) {
    return <span className="text-secondary">—</span>;
  }
  return (
    <div className="exchange-items-list exchange-table-items">
      {items.map((it) => (
        <span key={it.id} className="exchange-item-chip" title={it.name}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={it.image} alt="" />
          <span className="exchange-item-name">{it.name}</span>
        </span>
      ))}
    </div>
  );
}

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
                      <span className="partner-nickname">{p.user.nickname}</span>
                      <UserRatingBadge
                        userId={p.user.id}
                        nickname={p.user.nickname}
                        rating={p.user.rating}
                      />
                    </div>
                    <div className="exchange-table-user-meta">{p.user.city}</div>
                    <div className="exchange-table-user-meta">
                      {deliveryServiceLabels(p.user.deliveryServices) ||
                        "Не указано"}
                    </div>
                  </div>
                </div>
              </td>
              <td className="exchange-table-city">{p.user.city}</td>
              <td className="exchange-table-delivery">
                {deliveryServiceLabels(p.user.deliveryServices) || (
                  <span className="text-secondary">Не указано</span>
                )}
              </td>
              <td>
                <ItemChips items={p.wants} />
              </td>
              <td>
                <ItemChips items={p.trades} />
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
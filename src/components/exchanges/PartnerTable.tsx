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

// Компактный вид списка партнёров: пользователь, город, Ищет, Меняет, действие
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
      <div className="table-responsive">
        <table className="table exchange-table align-middle mb-0">
          <thead>
            <tr>
              <th>Пользователь</th>
              <th>Город</th>
              <th>Меняется через</th>
              <th>Ищет</th>
              <th>Меняет</th>
              <th>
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
                    <span className="partner-nickname">{p.user.nickname}</span>
                    <UserRatingBadge
                      userId={p.user.id}
                      nickname={p.user.nickname}
                      rating={p.user.rating}
                    />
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
    </div>
  );
}
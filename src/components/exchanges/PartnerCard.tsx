import type { ExchangePartner } from "@/lib/exchanges";
import { deliveryServiceLabels } from "@/lib/delivery";
import ExchangeItems from "@/components/exchanges/ExchangeItems";
import PartnerAction from "@/components/exchanges/PartnerAction";
import UserRatingBadge from "@/components/exchanges/UserRatingBadge";

export default function PartnerCard({
  partner,
  collectionId,
  canPropose,
}: {
  partner: ExchangePartner;
  collectionId: string;
  canPropose: boolean;
}) {
  const { user, wants, trades } = partner;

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
            <div className="d-flex align-items-center gap-2">
              <span className="partner-nickname">{user.nickname}</span>
              <UserRatingBadge
                userId={user.id}
                nickname={user.nickname}
                rating={user.rating}
              />
            </div>
            <div className="meta-line">
              <i className="bi bi-geo-alt" />
              {user.city}
            </div>
          </div>
        </div>
        <div className="meta-line">
          <i className="bi bi-truck me-1" />
          Меняется через:{" "}
          {deliveryServiceLabels(user.deliveryServices) || "Не указано"}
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
          <PartnerAction
            partner={partner}
            collectionId={collectionId}
            canPropose={canPropose}
          />
        </div>
      </div>
    </div>
  );
}
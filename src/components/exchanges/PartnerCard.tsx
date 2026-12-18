import Link from "next/link";
import type { ExchangePartner } from "@/lib/exchanges";
import ExchangeItems from "@/components/exchanges/ExchangeItems";
import PartnerAction from "@/components/exchanges/PartnerAction";
import UserRatingBadge from "@/components/exchanges/UserRatingBadge";
import MatchBadge from "@/components/exchanges/MatchBadge";
import DeliveryIcons from "@/components/exchanges/DeliveryIcons";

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
              <Link
                href={`/u/${encodeURIComponent(user.nickname)}`}
                className="partner-nickname partner-nickname-link"
              >
                {user.nickname}
              </Link>
              <UserRatingBadge
                userId={user.id}
                nickname={user.nickname}
                rating={user.rating}
              />
              <MatchBadge match={partner.match} />
            </div>
            <div className="meta-line">
              <i className="bi bi-geo-alt" />
              {user.city}
            </div>
          </div>
        </div>
        <div className="meta-line">
          <i className="bi bi-truck me-1" />
          <DeliveryIcons services={user.deliveryServices} />
        </div>
        <ExchangeItems
          label="Ищет"
          icon="bi-search"
          items={wants}
          emptyText="Ничего не ищет"
          matchedIds={partner.match.wantIds}
          collapse
        />
        <ExchangeItems
          label="Меняет"
          icon="bi-arrow-left-right"
          items={trades}
          emptyText="Пока ничего не меняет"
          matchedIds={partner.match.tradeIds}
          collapse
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
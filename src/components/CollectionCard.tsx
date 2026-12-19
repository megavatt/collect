import Link from "next/link";
import { CHAINS, chainName, isChainId } from "@/lib/chains";
import {
  STATUSES,
  formatDateRange,
  isStatusId,
  itemsWord,
  peopleWord,
} from "@/lib/format";
import type { TrackStatus } from "@/lib/marks";
import { variantPath } from "@/lib/image-variants";
import CollectionProgressBadge from "@/components/collect/CollectionProgressBadge";

interface Props {
  collectionId: string;
  slug: string;
  title: string;
  chain: string;
  status: string;
  coverImage: string;
  startDate: string;
  endDate: string | null;
  itemCount: number;
  collectingCount: number;
  loggedIn: boolean;
  initialProgress: { status: TrackStatus; collected: number } | null;
  eager?: boolean;
}

export default function CollectionCard({
  collectionId,
  slug,
  title,
  chain,
  status,
  coverImage,
  startDate,
  endDate,
  itemCount,
  collectingCount,
  loggedIn,
  initialProgress,
  eager = false,
}: Props) {
  const chainMeta = isChainId(chain) ? CHAINS[chain] : null;
  const statusMeta = isStatusId(status) ? STATUSES[status] : STATUSES.ended;
  // -800 прямо в src, без srcset: srcset ломал рендер в Chrome на Xiaomi (откат 2cef0a2)
  const coverSrc = variantPath(coverImage, 800) ?? coverImage;

  return (
    <Link
      href={`/collections/${slug}`}
      className="card collection-card h-100 text-decoration-none"
    >
      <div className="cover-wrap">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={coverSrc}
          alt={`Обложка коллекции «${title}» — ${chainName(chain)}`}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : undefined}
        />
      </div>
      <div className="card-body d-flex flex-column">
        <div className="d-flex gap-2 mb-2 flex-wrap">
          {chainMeta && (
            <span
              className="badge chain-badge"
              style={{ backgroundColor: chainMeta.color }}
            >
              {chainMeta.name}
            </span>
          )}
          <span className={`badge ${statusMeta.badgeClass}`}>
            {statusMeta.label}
          </span>
          <CollectionProgressBadge
            collectionId={collectionId}
            loggedIn={loggedIn}
            initial={initialProgress}
            total={itemCount}
          />
        </div>
        <h3 className="card-title h5">{title}</h3>
        <div className="mt-auto pt-2">
          <div className="meta-line">
            <i className="bi bi-calendar3" />
            {formatDateRange(startDate, endDate)}
          </div>
          <div className="meta-line">
            <i className="bi bi-collection" />
            {itemCount} {itemsWord(itemCount)}
          </div>
          {collectingCount > 0 && (
            <div className="meta-line">
              <i className="bi bi-people" />
              Собирают {collectingCount} {peopleWord(collectingCount)}
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
import Link from "next/link";
import { CHAINS, chainName, isChainId } from "@/lib/chains";
import {
  STATUSES,
  formatDateRange,
  isStatusId,
  itemsWord,
} from "@/lib/format";

interface Props {
  slug: string;
  title: string;
  chain: string;
  status: string;
  coverImage: string;
  startDate: string;
  endDate: string | null;
  itemCount: number;
}

export default function CollectionCard({
  slug,
  title,
  chain,
  status,
  coverImage,
  startDate,
  endDate,
  itemCount,
}: Props) {
  const chainMeta = isChainId(chain) ? CHAINS[chain] : null;
  const statusMeta = isStatusId(status) ? STATUSES[status] : STATUSES.ended;

  return (
    <Link
      href={`/collections/${slug}`}
      className="card collection-card h-100 text-decoration-none"
    >
      <div className="cover-wrap">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={coverImage}
          alt={`Обложка коллекции «${title}» — ${chainName(chain)}`}
          loading="lazy"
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
        </div>
      </div>
    </Link>
  );
}
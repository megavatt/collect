import Link from "next/link";
import { CHAINS, isChainId } from "@/lib/chains";
import { STATUSES, formatDateRange, isStatusId } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { syncCollectionStatuses } from "@/lib/collection-status";
import DeleteButton from "@/components/admin/DeleteButton";

export default async function AdminPage() {
  await syncCollectionStatuses();
  const collections = await prisma.collection.findMany({
    include: { _count: { select: { items: true } } },
    orderBy: { startDate: "desc" },
  });

  return (
    <div className="card admin-card">
      <div className="card-body p-0">
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr>
                <th className="ps-3">Коллекция</th>
                <th>Сеть</th>
                <th>Статус</th>
                <th>Предметы</th>
                <th>Даты</th>
                <th className="text-end pe-3">Действия</th>
              </tr>
            </thead>
            <tbody>
              {collections.map((c) => {
                const chainMeta = isChainId(c.chain) ? CHAINS[c.chain] : null;
                const statusMeta = isStatusId(c.status)
                  ? STATUSES[c.status]
                  : STATUSES.ended;
                return (
                  <tr key={c.id}>
                    <td className="ps-3">
                      <div className="d-flex align-items-center gap-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          className="admin-thumb"
                          src={c.coverImage}
                          alt=""
                        />
                        <div>
                          <Link
                            href={`/collections/${c.slug}`}
                            className="fw-semibold text-decoration-none"
                          >
                            {c.title}
                          </Link>
                          <div className="text-secondary small">
                            /{c.slug}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      {chainMeta && (
                        <span
                          className="badge chain-badge"
                          style={{ backgroundColor: chainMeta.color }}
                        >
                          {chainMeta.name}
                        </span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${statusMeta.badgeClass}`}>
                        {statusMeta.label}
                      </span>
                    </td>
                    <td>{c._count.items}</td>
                    <td className="small text-secondary">
                      {formatDateRange(c.startDate, c.endDate)}
                    </td>
                    <td className="text-end pe-3">
                      <div className="d-inline-flex gap-2">
                        <Link
                          href={`/admin/${c.id}/edit`}
                          className="btn btn-sm btn-outline-dark"
                        >
                          <i className="bi bi-pencil" />
                        </Link>
                        <DeleteButton id={c.id} title={c.title} />
                      </div>
                    </td>
                  </tr>
                );
              })}
              {collections.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-secondary py-4">
                    Коллекций пока нет — создайте первую.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
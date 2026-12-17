import Link from "next/link";
import { itemsWord } from "@/lib/format";
import type { MyCollectionEntry } from "@/lib/collect";

export default function MyCollections({
  entries,
}: {
  entries: MyCollectionEntry[];
}) {
  return (
    <section className="mt-4" id="my-collections">
      <h2 className="h4 mb-3">
        <i className="bi bi-collection me-2" />
        Мои коллекции
      </h2>
      {entries.length === 0 ? (
        <div className="card admin-card">
          <div className="card-body text-secondary">
            Пока пусто. Откройте коллекцию в{" "}
            <Link href="/">каталоге</Link> и нажмите «Собираю» — прогресс
            появится здесь.
          </div>
        </div>
      ) : (
        <div className="card admin-card">
          <ul className="list-group list-group-flush">
            {entries.map((c) => {
              const percent =
                c.total > 0 ? Math.round((c.collected / c.total) * 100) : 0;
              const completed = c.status === "completed";
              return (
                <li key={c.slug} className="list-group-item my-collection-row">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="my-collection-thumb"
                    src={c.coverImage}
                    alt=""
                  />
                  <div className="flex-grow-1 min-w-0">
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <Link
                        href={`/collections/${c.slug}`}
                        className="my-collection-title"
                      >
                        {c.title}
                      </Link>
                      <span
                        className={`badge progress-badge${completed ? " progress-badge-completed" : ""}`}
                      >
                        <i
                          className={`bi ${completed ? "bi-trophy" : "bi-collection"} me-1`}
                        />
                        {completed ? "Собрал" : "Собираю"}
                      </span>
                    </div>
                    <div className="d-flex align-items-center gap-2 mt-1">
                      <div
                        className="progress collect-progress flex-grow-1"
                        role="progressbar"
                        aria-valuenow={c.collected}
                        aria-valuemin={0}
                        aria-valuemax={c.total}
                        aria-label={`Собрано ${c.collected} из ${c.total}`}
                      >
                        <div
                          className="progress-bar"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <span className="collect-progress-label text-nowrap">
                        {c.collected}/{c.total}
                      </span>
                    </div>
                    <div className="meta-line mt-1">
                      {c.total} {itemsWord(c.total)} в коллекции
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

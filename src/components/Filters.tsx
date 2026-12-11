"use client";

import { useRouter } from "next/navigation";
import { CHAINS, CHAIN_IDS, chainPath, isChainId } from "@/lib/chains";
import { STATUSES, STATUS_IDS } from "@/lib/format";

interface Props {
  chain: string;
  status: string;
  q: string;
}

export default function Filters({ chain, status, q }: Props) {
  const router = useRouter();

  function apply(next: Partial<Props>) {
    const merged = { chain, status, q, ...next };
    const params = new URLSearchParams();
    if (merged.status) params.set("status", merged.status);
    if (merged.q.trim()) params.set("q", merged.q.trim());
    const qs = params.toString();
    const base = isChainId(merged.chain) ? chainPath(merged.chain) : "/";
    router.push(qs ? `${base}?${qs}` : base);
  }

  const hasFilters = Boolean(chain || status || q);

  return (
    <form
      className="filters-bar"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        apply({ q: String(data.get("q") ?? "") });
      }}
    >
      <div className="row g-2 align-items-center">
        <div className="col-12 col-md">
          <div className="input-group">
            <span className="input-group-text bg-white border-end-0">
              <i className="bi bi-search" />
            </span>
            <input
              key={q}
              type="search"
              name="q"
              defaultValue={q}
              className="form-control border-start-0"
              placeholder="Поиск по названию, описанию или предмету…"
              aria-label="Поиск коллекций"
            />
          </div>
        </div>
        <div className="col-6 col-md-auto">
          <select
            className="form-select"
            value={chain}
            onChange={(e) => apply({ chain: e.target.value })}
            aria-label="Фильтр по сети"
          >
            <option value="">Все сети</option>
            {CHAIN_IDS.map((id) => (
              <option key={id} value={id}>
                {CHAINS[id].name}
              </option>
            ))}
          </select>
        </div>
        <div className="col-6 col-md-auto">
          <select
            className="form-select"
            value={status}
            onChange={(e) => apply({ status: e.target.value })}
            aria-label="Фильтр по статусу"
          >
            <option value="">Любой статус</option>
            {STATUS_IDS.map((id) => (
              <option key={id} value={id}>
                {STATUSES[id].label}
              </option>
            ))}
          </select>
        </div>
        {hasFilters && (
          <div className="col-12 col-md-auto">
            <button
              type="button"
              className="btn btn-outline-secondary w-100"
              onClick={() =>
                router.push(isChainId(chain) ? chainPath(chain) : "/")
              }
            >
              <i className="bi bi-x-lg me-1" />
              Сбросить
            </button>
          </div>
        )}
      </div>
    </form>
  );
}
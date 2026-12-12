"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { RequestStatus } from "@/lib/collection-request-input";
import { formatDate } from "@/lib/format";

export interface AdminRequestRow {
  id: string;
  title: string;
  sourceUrl: string;
  nickname: string;
  status: RequestStatus;
  createdAt: string;
  collectionTitle: string | null;
  collectionSlug: string | null;
  declineReason: string | null;
}

const STATE_META: Record<RequestStatus, { label: string; badge: string }> = {
  new: { label: "Новый", badge: "text-bg-warning" },
  added: { label: "Добавлена", badge: "text-bg-success" },
  declined: { label: "Отклонена", badge: "text-bg-danger" },
};

const STATE_ORDER: RequestStatus[] = ["new", "added", "declined"];

export default function RequestsDashboard({
  rows,
  collections,
}: {
  rows: AdminRequestRow[];
  collections: { id: string; title: string }[];
}) {
  const [filter, setFilter] = useState<RequestStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const counts = useMemo(() => {
    const c: Record<RequestStatus, number> = { new: 0, added: 0, declined: 0 };
    for (const r of rows) c[r.status]++;
    return c;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter !== "all" && r.status !== filter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.nickname.toLowerCase().includes(q)
      );
    });
  }, [rows, filter, search]);

  function toggleExpanded(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <>
      <div className="admin-stats mb-3">
        <button
          type="button"
          className={`admin-stat${filter === "all" ? " active" : ""}`}
          onClick={() => setFilter("all")}
          aria-pressed={filter === "all"}
        >
          <div className="admin-stat-value">{rows.length}</div>
          <div className="admin-stat-label">Всего</div>
        </button>
        {STATE_ORDER.map((state) => (
          <button
            key={state}
            type="button"
            className={`admin-stat${filter === state ? " active" : ""}`}
            onClick={() => setFilter(filter === state ? "all" : state)}
            aria-pressed={filter === state}
          >
            <div className="admin-stat-value">{counts[state]}</div>
            <div className="admin-stat-label">{STATE_META[state].label}</div>
          </button>
        ))}
      </div>
      <div className="card admin-card">
        <div className="card-body p-4">
          <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap mb-3">
            <h2 className="h5 mb-0">
              Запросы на добавление ({filtered.length}
              {filtered.length !== rows.length && ` из ${rows.length}`})
            </h2>
            <input
              type="search"
              className="form-control form-control-sm admin-exchange-search"
              placeholder="Поиск по названию или никнейму"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Поиск по названию или никнейму"
            />
          </div>
          {rows.length === 0 ? (
            <p className="text-secondary mb-0">Запросов пока не было.</p>
          ) : filtered.length === 0 ? (
            <p className="text-secondary mb-0">
              Под выбранный фильтр ничего не найдено.
            </p>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead>
                  <tr>
                    <th>Коллекция</th>
                    <th>Кто запросил</th>
                    <th>Отправлен</th>
                    <th>Статус</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row) => (
                    <RequestRow
                      key={row.id}
                      row={row}
                      collections={collections}
                      open={expanded.has(row.id)}
                      onToggle={() => toggleExpanded(row.id)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function RequestRow({
  row,
  collections,
  open,
  onToggle,
}: {
  row: AdminRequestRow;
  collections: { id: string; title: string }[];
  open: boolean;
  onToggle: () => void;
}) {
  const router = useRouter();
  const [collectionId, setCollectionId] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const meta = STATE_META[row.status];

  async function patch(body: Record<string, unknown>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/collection-requests/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? "Не удалось выполнить действие");
        return;
      }
      router.refresh();
    } catch {
      setError("Не удалось выполнить действие — проверьте соединение");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <tr>
        <td>
          <span className="fw-semibold">{row.title}</span>{" "}
          <a
            href={row.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Источник"
            aria-label="Источник"
            className="text-secondary"
          >
            <i className="bi bi-box-arrow-up-right" />
          </a>
        </td>
        <td>{row.nickname}</td>
        <td className="small text-secondary">{formatDate(row.createdAt)}</td>
        <td>
          <span className={`badge ${meta.badge}`}>{meta.label}</span>
        </td>
        <td className="text-end">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={onToggle}
            aria-expanded={open}
            aria-label={open ? "Свернуть детали" : "Показать детали"}
            title={open ? "Свернуть детали" : "Показать детали"}
          >
            <i className={`bi ${open ? "bi-chevron-up" : "bi-chevron-down"}`} />
          </button>
        </td>
      </tr>
      {open && (
        <tr>
          <td colSpan={5} className="admin-exchange-details">
            {row.status === "new" ? (
              <div className="d-flex flex-column gap-3">
                <div className="small">
                  <span className="fw-semibold">Источник:</span>{" "}
                  <a
                    href={row.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-break"
                  >
                    {row.sourceUrl}
                  </a>
                </div>
                <div className="d-flex flex-wrap gap-2 align-items-end">
                  <div className="admin-request-select">
                    <label
                      htmlFor={`added-collection-${row.id}`}
                      className="form-label small fw-semibold mb-1"
                    >
                      Какая коллекция добавлена
                    </label>
                    <select
                      id={`added-collection-${row.id}`}
                      className="form-select form-select-sm"
                      value={collectionId}
                      onChange={(e) => setCollectionId(e.target.value)}
                    >
                      <option value="">— выберите коллекцию —</option>
                      {collections.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-success"
                    disabled={!collectionId || busy}
                    onClick={() => patch({ action: "added", collectionId })}
                  >
                    <i className="bi bi-check-lg me-1" />
                    Добавлена
                  </button>
                </div>
                <div className="d-flex flex-wrap gap-2 align-items-end">
                  <div className="admin-request-reason">
                    <label
                      htmlFor={`decline-reason-${row.id}`}
                      className="form-label small fw-semibold mb-1"
                    >
                      Причина отказа (необязательно)
                    </label>
                    <input
                      id={`decline-reason-${row.id}`}
                      type="text"
                      className="form-control form-control-sm"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      maxLength={300}
                      placeholder="Например: акция ещё не началась"
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    disabled={busy}
                    onClick={() => patch({ action: "declined", reason })}
                  >
                    <i className="bi bi-x-lg me-1" />
                    Отклонить
                  </button>
                </div>
                {error && <div className="small text-danger">{error}</div>}
              </div>
            ) : (
              <div className="small">
                {row.status === "added" && row.collectionSlug && (
                  <>
                    Добавлена коллекция{" "}
                    <Link href={`/collections/${row.collectionSlug}`}>
                      «{row.collectionTitle}»
                    </Link>
                    . Пользователю отправлено уведомление.
                  </>
                )}
                {row.status === "declined" && (
                  <>
                    Запрос отклонён, пользователь уведомлён.
                    {row.declineReason && (
                      <span className="text-secondary">
                        {" "}
                        Причина: {row.declineReason}
                      </span>
                    )}
                  </>
                )}
              </div>
            )}
          </td>
        </tr>
      )}
    </>
  );
}
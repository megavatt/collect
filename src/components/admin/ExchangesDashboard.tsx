"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { formatDate } from "@/lib/format";

export type AdminExchangeState =
  | "pending"
  | "active"
  | "expired"
  | "completed"
  | "declined";

export interface AdminExchangeReview {
  value: number;
  text: string | null;
  createdAt: string;
}

export interface AdminExchangeRow {
  id: string;
  collectionTitle: string;
  collectionSlug: string;
  fromNickname: string;
  toNickname: string;
  state: AdminExchangeState;
  createdAt: string;
  acceptedAt: string | null;
  contactUntil: string | null;
  completedAt: string | null;
  declinedAt: string | null;
  fromConfirmed: boolean;
  toConfirmed: boolean;
  fromReview: AdminExchangeReview | null;
  toReview: AdminExchangeReview | null;
}

const STATE_META: Record<
  AdminExchangeState,
  { label: string; badge: string }
> = {
  pending: { label: "Ожидает ответа", badge: "text-bg-warning" },
  active: { label: "Активен", badge: "text-bg-success" },
  completed: { label: "Состоялся", badge: "text-bg-primary" },
  expired: { label: "Истёк", badge: "text-bg-secondary" },
  declined: { label: "Отклонён", badge: "text-bg-danger" },
};

const STATE_ORDER: AdminExchangeState[] = [
  "pending",
  "active",
  "completed",
  "expired",
  "declined",
];

const dateTimeFmt = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatDateTime(value: string): string {
  return dateTimeFmt.format(new Date(value));
}

function reviewIcon(value: number): string {
  if (value === 1) return "bi-hand-thumbs-up-fill text-success";
  if (value === -1) return "bi-hand-thumbs-down-fill text-danger";
  return "bi-chat-square-text text-secondary";
}

function reviewLabel(value: number): string {
  if (value === 1) return "Положительный";
  if (value === -1) return "Негативный";
  return "Нейтральный";
}

function ReviewSlot({
  nickname,
  review,
}: {
  nickname: string;
  review: AdminExchangeReview | null;
}) {
  return review ? (
    <i
      className={`bi ${reviewIcon(review.value)}`}
      title={`${nickname}: ${reviewLabel(review.value).toLowerCase()} отзыв`}
    />
  ) : (
    <i
      className="bi bi-chat-square-text admin-review-empty"
      title={`${nickname}: отзыва нет`}
    />
  );
}

function ReviewDetails({
  nickname,
  review,
}: {
  nickname: string;
  review: AdminExchangeReview | null;
}) {
  return (
    <div className="small">
      <span className="fw-semibold">{nickname}</span>{" "}
      {review ? (
        <>
          <i className={`bi ${reviewIcon(review.value)} ms-1`} />{" "}
          {reviewLabel(review.value)}
          <span className="text-secondary ms-1">
            ({formatDate(review.createdAt)})
          </span>
          {review.text && (
            <div className="user-review-text mt-1">{review.text}</div>
          )}
        </>
      ) : (
        <span className="text-secondary">— отзыв не оставлен</span>
      )}
    </div>
  );
}

export default function ExchangesDashboard({
  rows,
}: {
  rows: AdminExchangeRow[];
}) {
  const [filter, setFilter] = useState<AdminExchangeState | "all">("all");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const counts = useMemo(() => {
    const c: Record<AdminExchangeState, number> = {
      pending: 0,
      active: 0,
      completed: 0,
      expired: 0,
      declined: 0,
    };
    for (const r of rows) c[r.state]++;
    return c;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter !== "all" && r.state !== filter) return false;
      if (!q) return true;
      return (
        r.fromNickname.toLowerCase().includes(q) ||
        r.toNickname.toLowerCase().includes(q) ||
        r.collectionTitle.toLowerCase().includes(q)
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
              Обмены ({filtered.length}
              {filtered.length !== rows.length && ` из ${rows.length}`})
            </h2>
            <input
              type="search"
              className="form-control form-control-sm admin-exchange-search"
              placeholder="Поиск по никнейму или коллекции"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Поиск по никнейму или коллекции"
            />
          </div>
          {rows.length === 0 ? (
            <p className="text-secondary mb-0">Обменов пока не было.</p>
          ) : filtered.length === 0 ? (
            <p className="text-secondary mb-0">
              Под выбранный фильтр ничего не найдено.
            </p>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead>
                  <tr>
                    <th>Кто → Кому</th>
                    <th>Коллекция</th>
                    <th>Отправлен</th>
                    <th>Состояние</th>
                    <th title="Отзыв отправителя и отзыв получателя">
                      Отзывы
                    </th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row) => {
                    const meta = STATE_META[row.state];
                    const open = expanded.has(row.id);
                    return (
                      <FragmentRow
                        key={row.id}
                        row={row}
                        meta={meta}
                        open={open}
                        onToggle={() => toggleExpanded(row.id)}
                      />
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function FragmentRow({
  row,
  meta,
  open,
  onToggle,
}: {
  row: AdminExchangeRow;
  meta: { label: string; badge: string };
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <tr>
        <td>
          <span className="fw-semibold">{row.fromNickname}</span>
          <i className="bi bi-arrow-right mx-1 text-secondary" />
          <span className="fw-semibold">{row.toNickname}</span>
        </td>
        <td>
          <Link
            href={`/collections/${row.collectionSlug}`}
            className="text-decoration-none"
          >
            {row.collectionTitle}
          </Link>
        </td>
        <td className="small text-secondary">{formatDate(row.createdAt)}</td>
        <td>
          <span className={`badge ${meta.badge}`}>{meta.label}</span>
          {row.state === "active" && row.contactUntil && (
            <div className="small text-secondary mt-1">
              контакт до {formatDate(row.contactUntil)}
            </div>
          )}
          {row.state === "expired" && row.contactUntil && (
            <div className="small text-secondary mt-1">
              истёк {formatDate(row.contactUntil)}
            </div>
          )}
          {row.state === "expired" && !row.contactUntil && (
            <div className="small text-secondary mt-1">без ответа 7 дней</div>
          )}
          {row.state === "completed" && row.completedAt && (
            <div className="small text-secondary mt-1">
              {formatDate(row.completedAt)}
            </div>
          )}
        </td>
        <td>
          <div className="d-inline-flex gap-2">
            <ReviewSlot nickname={row.fromNickname} review={row.fromReview} />
            <ReviewSlot nickname={row.toNickname} review={row.toReview} />
          </div>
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
          <td colSpan={6} className="admin-exchange-details">
            <div className="d-flex flex-wrap gap-4">
              <div>
                <div className="fw-semibold small mb-1">Хронология</div>
                <ul className="list-unstyled small mb-0">
                  <li>Отправлен: {formatDateTime(row.createdAt)}</li>
                  {row.acceptedAt && (
                    <li>Принят: {formatDateTime(row.acceptedAt)}</li>
                  )}
                  {row.state === "active" && row.contactUntil && (
                    <li>Контакт открыт до: {formatDateTime(row.contactUntil)}</li>
                  )}
                  {row.state === "expired" && row.contactUntil && (
                    <li>Контакт закрылся: {formatDateTime(row.contactUntil)}</li>
                  )}
                  {row.state === "expired" && !row.contactUntil && (
                    <li>Истёк без ответа через 7 дней</li>
                  )}
                  {row.completedAt && (
                    <li>Состоялся: {formatDateTime(row.completedAt)}</li>
                  )}
                  {row.state === "declined" && row.declinedAt && (
                    <li>Отклонён: {formatDateTime(row.declinedAt)}</li>
                  )}
                </ul>
              </div>
              {row.acceptedAt && (
                <div>
                  <div className="fw-semibold small mb-1">
                    «Обмен состоялся»
                  </div>
                  <ul className="list-unstyled small mb-0">
                    <li>
                      {row.fromNickname}:{" "}
                      {row.fromConfirmed ? (
                        <span className="text-success">подтвердил</span>
                      ) : (
                        <span className="text-secondary">не подтвердил</span>
                      )}
                    </li>
                    <li>
                      {row.toNickname}:{" "}
                      {row.toConfirmed ? (
                        <span className="text-success">подтвердил</span>
                      ) : (
                        <span className="text-secondary">не подтвердил</span>
                      )}
                    </li>
                  </ul>
                </div>
              )}
              {row.state === "completed" && (
                <div>
                  <div className="fw-semibold small mb-1">Отзывы</div>
                  <ReviewDetails
                    nickname={row.fromNickname}
                    review={row.fromReview}
                  />
                  <ReviewDetails
                    nickname={row.toNickname}
                    review={row.toReview}
                  />
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

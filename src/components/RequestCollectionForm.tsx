"use client";

import { useState } from "react";
import Link from "next/link";
import {
  MAX_OPEN_REQUESTS,
  type RequestStatus,
} from "@/lib/collection-request-input";
import { formatDate } from "@/lib/format";

export interface RequestRow {
  id: string;
  title: string;
  status: RequestStatus;
  createdAt: string;
  collection: { title: string; slug: string } | null;
  declineReason: string | null;
}

const STATUS_META: Record<RequestStatus, { label: string; badge: string }> = {
  new: { label: "Новый", badge: "text-bg-warning" },
  added: { label: "Добавлена", badge: "text-bg-success" },
  declined: { label: "Отклонена", badge: "text-bg-danger" },
};

export default function RequestCollectionForm({
  initialRequests,
}: {
  initialRequests: RequestRow[];
}) {
  const [requests, setRequests] = useState(initialRequests);
  const [title, setTitle] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const openCount = requests.filter((r) => r.status === "new").length;
  const limitReached = openCount >= MAX_OPEN_REQUESTS;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setSuccess(false);
    try {
      const res = await fetch("/api/collection-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, sourceUrl }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? "Не удалось отправить запрос");
        return;
      }
      setRequests((prev) => [
        {
          id: data.id,
          title: data.title,
          status: "new",
          createdAt: data.createdAt,
          collection: null,
          declineReason: null,
        },
        ...prev,
      ]);
      setTitle("");
      setSourceUrl("");
      setSuccess(true);
    } catch {
      setError("Не удалось отправить запрос — проверьте соединение");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className="text-secondary">
        Не нашли коллекцию в каталоге? Отправьте запрос — администратор
        рассмотрит его и добавит коллекцию на сайт. Когда она появится, вы
        получите уведомление.
      </p>

      {limitReached ? (
        <div className="alert exchange-alert d-flex align-items-start gap-2">
          <i className="bi bi-info-circle mt-1" />
          <span>
            У вас уже {MAX_OPEN_REQUESTS} открытых запроса. Дождитесь, пока
            администратор их рассмотрит, — после этого можно отправить новый.
          </span>
        </div>
      ) : (
        <div className="card admin-card mb-4">
          <div className="card-body p-4">
            <form onSubmit={submit}>
              <div className="mb-3">
                <label htmlFor="request-title" className="form-label fw-semibold">
                  Название коллекции
                </label>
                <input
                  id="request-title"
                  type="text"
                  className="form-control"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Например: Снежные шары"
                  required
                  minLength={2}
                  maxLength={120}
                />
              </div>
              <div className="mb-3">
                <label htmlFor="request-source" className="form-label fw-semibold">
                  Ссылка на источник
                </label>
                <input
                  id="request-source"
                  type="url"
                  className="form-control"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://…"
                  required
                  maxLength={500}
                />
                <div className="form-text">
                  Новость или каталог в сети фастфуда — откуда мы сможем взять
                  информацию о коллекции
                </div>
              </div>
              {error && (
                <div className="alert alert-danger py-2">{error}</div>
              )}
              {success && (
                <div className="alert alert-success py-2">
                  Запрос отправлен! Вы получите уведомление, когда коллекция
                  появится на сайте.
                </div>
              )}
              <button
                type="submit"
                className="btn btn-accent"
                disabled={busy}
              >
                {busy ? "Отправка…" : "Отправить запрос"}
              </button>
            </form>
          </div>
        </div>
      )}

      {requests.length > 0 && (
        <div className="card admin-card">
          <div className="card-body p-4">
            <h2 className="h5 mb-3">Мои запросы ({requests.length})</h2>
            <ul className="list-group list-group-flush">
              {requests.map((r) => {
                const meta = STATUS_META[r.status];
                return (
                  <li key={r.id} className="list-group-item px-0">
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <span className="fw-semibold">{r.title}</span>
                      <span className={`badge ${meta.badge}`}>{meta.label}</span>
                      <span className="meta-line">
                        {formatDate(r.createdAt)}
                      </span>
                    </div>
                    {r.status === "added" && r.collection && (
                      <div className="mt-1">
                        <Link
                          href={`/collections/${r.collection.slug}`}
                          className="small"
                        >
                          Открыть коллекцию «{r.collection.title}»
                        </Link>
                      </div>
                    )}
                    {r.status === "declined" && r.declineReason && (
                      <div className="meta-line mt-1">
                        Причина: {r.declineReason}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
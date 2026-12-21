"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { ExchangeMatch } from "@/lib/exchanges";
import { reachGoal } from "@/components/YandexMetrica";
import { reachVkGoal } from "@/components/TopMailRu";

const MAX_MESSAGE_LENGTH = 300;

export default function ProposeButton({
  collectionId,
  toUserId,
  compact = false,
  match,
  partnerName,
}: {
  collectionId: string;
  toUserId: string;
  compact?: boolean;
  match?: ExchangeMatch;
  partnerName?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  function close() {
    if (busy) return;
    setOpen(false);
    setError(null);
  }

  async function propose() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/exchanges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          collectionId,
          toUserId,
          message: message.trim(),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Не удалось отправить предложение");
      }
      reachGoal("exchange_propose");
      reachVkGoal("exchange_propose");
      setOpen(false);
      setMessage("");
      router.refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Не удалось отправить предложение"
      );
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={`btn btn-sm btn-accent${compact ? " exchange-action-compact" : " w-100"}`}
        onClick={() => setOpen(true)}
        disabled={busy}
        title={compact ? "Предложить обмен" : undefined}
        aria-label="Предложить обмен"
      >
        <i className="bi bi-arrow-left-right exchange-action-icon" />
        <span className="exchange-action-label">
          {busy ? "Отправка…" : compact ? "Обмен" : "Предложить обмен"}
        </span>
      </button>
      {open && (
        <div
          className="item-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Предложить обмен"
          onClick={close}
        >
          <div
            className="item-modal card"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="btn-close item-modal-close"
              aria-label="Закрыть"
              onClick={close}
            />
            <div className="card-body">
              <h3 className="h5 mb-1">Предложить обмен</h3>
              {partnerName && (
                <div className="meta-line mb-3">Партнёр: {partnerName}</div>
              )}
              <div className="exchange-propose-summary mb-2">
                {match && match.give + match.get > 0 ? (
                  <>
                    По отметкам: вы отдаёте <b>{match.give}</b>, получаете{" "}
                    <b>{match.get}</b>
                  </>
                ) : (
                  <>
                    Совпадений по отметкам нет — предложение по коллекции
                    целиком
                  </>
                )}
              </div>
              <textarea
                className="form-control form-control-sm"
                rows={3}
                maxLength={MAX_MESSAGE_LENGTH}
                placeholder="Сообщение (необязательно): что предлагаете, условия…"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                aria-label="Сообщение к предложению обмена"
                autoFocus
              />
              <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap mt-2">
                <span className="small text-secondary">
                  {message.length}/{MAX_MESSAGE_LENGTH}
                </span>
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    onClick={close}
                    disabled={busy}
                  >
                    Отмена
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-accent"
                    onClick={propose}
                    disabled={busy}
                  >
                    {busy ? "Отправка…" : "Отправить"}
                  </button>
                </div>
              </div>
              {error && <div className="small text-danger mt-2">{error}</div>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
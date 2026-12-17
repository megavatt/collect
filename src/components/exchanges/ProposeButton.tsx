"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ExchangeMatch } from "@/lib/exchanges";

const MAX_MESSAGE_LENGTH = 300;

export default function ProposeButton({
  collectionId,
  toUserId,
  compact = false,
  match,
}: {
  collectionId: string;
  toUserId: string;
  compact?: boolean;
  match?: ExchangeMatch;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  if (!open) {
    return (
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
          {compact ? "Обмен" : "Предложить обмен"}
        </span>
      </button>
    );
  }

  return (
    <div className="exchange-propose-form">
      <div className="exchange-propose-summary">
        {match && match.give + match.get > 0 ? (
          <>
            По отметкам: вы отдаёте <b>{match.give}</b>, получаете{" "}
            <b>{match.get}</b>
          </>
        ) : (
          <>Совпадений по отметкам нет — предложение по коллекции целиком</>
        )}
      </div>
      <textarea
        className="form-control form-control-sm"
        rows={2}
        maxLength={MAX_MESSAGE_LENGTH}
        placeholder="Сообщение (необязательно): что предлагаете, условия…"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        aria-label="Сообщение к предложению обмена"
      />
      <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
        <span className="small text-secondary">
          {message.length}/{MAX_MESSAGE_LENGTH}
        </span>
        <div className="d-flex gap-2">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => {
              setOpen(false);
              setError(null);
            }}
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
      {error && <div className="small text-danger">{error}</div>}
    </div>
  );
}
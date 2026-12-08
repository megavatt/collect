"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// «Обмен состоялся» с предупреждением: после подтверждения обоими
// обмен уйдёт в архив и контакт закроется
export default function ConfirmExchangeButton({
  exchangeId,
  compact = false,
}: {
  exchangeId: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setAsk(false);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/exchanges/${exchangeId}/confirm`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Не удалось подтвердить обмен");
      }
      router.refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Не удалось подтвердить обмен"
      );
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        className={`btn btn-sm btn-outline-success${compact ? "" : " w-100"}`}
        onClick={() => setAsk(true)}
        disabled={busy}
      >
        <i className="bi bi-check2-circle me-1" />
        {busy ? "Подтверждаем…" : "Обмен состоялся"}
      </button>
      {error && <div className="small text-danger mt-1">{error}</div>}
      {ask && (
        <div
          className="item-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Подтверждение обмена"
          onClick={() => setAsk(false)}
        >
          <div
            className="item-modal card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-body">
              <h3 className="h5 mb-2">Обмен состоялся?</h3>
              <p className="text-secondary">
                Когда оба участника подтвердят, обмен уйдёт в архив, контакт
                закроется, и вы сможете оставить отзыв друг о друге. Если
                обмен ещё не завершён — отмените и подтвердите позже.
              </p>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-accent"
                  onClick={confirm}
                >
                  Да, обмен состоялся
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setAsk(false)}
                >
                  Отмена
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
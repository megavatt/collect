"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { REVIEW_TEXT_MAX } from "@/lib/reviews";

const OPTIONS: { value: 1 | 0 | -1; label: string; icon: string }[] = [
  { value: 1, label: "Положительный", icon: "bi-hand-thumbs-up" },
  { value: 0, label: "Нейтральный", icon: "bi-chat-square-text" },
  { value: -1, label: "Негативный", icon: "bi-hand-thumbs-down" },
];

// Отзыв о партнёре по состоявшемуся обмену; один отзыв, можно редактировать
export default function ReviewButton({
  exchangeId,
  existing,
  compact = false,
}: {
  exchangeId: string;
  existing: { value: number; text: string | null } | null;
  compact?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<1 | 0 | -1>(
    existing?.value === 0 || existing?.value === -1 ? existing.value : 1
  );
  const [text, setText] = useState(existing?.text ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function show() {
    setValue(
      existing?.value === 0 || existing?.value === -1 ? existing.value : 1
    );
    setText(existing?.text ?? "");
    setError(null);
    setOpen(true);
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/exchanges/${exchangeId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value, text }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Не удалось сохранить отзыв");
      }
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сохранить отзыв");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        className={`btn btn-sm ${existing ? "btn-outline-secondary" : "btn-accent"}${compact ? "" : " w-100"}`}
        onClick={show}
      >
        <i className={`bi ${existing ? "bi-pencil" : "bi-chat-square-text"} me-1`} />
        {existing ? "Изменить отзыв" : "Оставить отзыв"}
      </button>
      {open && (
        <div
          className="item-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Отзыв об обмене"
          onClick={() => setOpen(false)}
        >
          <div
            className="item-modal card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-body">
              <h3 className="h5 mb-2">Отзыв об обмене</h3>
              <div className="exchange-review-options mb-3">
                {OPTIONS.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    className={`btn btn-sm exchange-review-option${value === o.value ? " active" : ""}`}
                    onClick={() => setValue(o.value)}
                    aria-pressed={value === o.value}
                  >
                    <i className={`bi ${o.icon} me-1`} />
                    {o.label}
                  </button>
                ))}
              </div>
              <textarea
                className="form-control mb-1"
                rows={3}
                maxLength={REVIEW_TEXT_MAX}
                placeholder="Пара слов о том, как прошёл обмен (необязательно)"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <div className="meta-line mb-3">
                {text.length} / {REVIEW_TEXT_MAX}
              </div>
              {error && <div className="small text-danger mb-2">{error}</div>}
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-accent"
                  onClick={submit}
                  disabled={busy}
                >
                  {busy ? "Сохраняем…" : existing ? "Сохранить" : "Опубликовать"}
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setOpen(false)}
                  disabled={busy}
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
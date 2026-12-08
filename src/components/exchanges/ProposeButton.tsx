"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ProposeButton({
  collectionId,
  toUserId,
  compact = false,
}: {
  collectionId: string;
  toUserId: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function propose() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/exchanges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ collectionId, toUserId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Не удалось отправить предложение");
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось отправить предложение");
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        className={`btn btn-sm btn-accent${compact ? " exchange-action-compact" : " w-100"}`}
        onClick={propose}
        disabled={busy}
        title={compact ? "Предложить обмен" : undefined}
        aria-label="Предложить обмен"
      >
        <i className="bi bi-arrow-left-right exchange-action-icon" />
        <span className="exchange-action-label">
          {busy ? "Отправка…" : compact ? "Обмен" : "Предложить обмен"}
        </span>
      </button>
      {error && <div className="small text-danger mt-1">{error}</div>}
    </div>
  );
}
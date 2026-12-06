"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RespondButtons({ exchangeId }: { exchangeId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function respond(action: "accept" | "decline") {
    setBusy(action);
    setError(null);
    try {
      const res = await fetch(`/api/exchanges/${exchangeId}/${action}`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Не удалось обработать предложение");
      }
      router.refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Не удалось обработать предложение"
      );
      setBusy(null);
    }
  }

  return (
    <div className="mt-2">
      <div className="d-flex gap-2">
        <button
          type="button"
          className="btn btn-sm btn-accent"
          onClick={() => respond("accept")}
          disabled={busy !== null}
        >
          <i className="bi bi-check-lg me-1" />
          {busy === "accept" ? "Принимаем…" : "Принять"}
        </button>
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          onClick={() => respond("decline")}
          disabled={busy !== null}
        >
          <i className="bi bi-x-lg me-1" />
          {busy === "decline" ? "Отклоняем…" : "Отклонить"}
        </button>
      </div>
      {error && <div className="small text-danger mt-1">{error}</div>}
    </div>
  );
}
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function DeleteAccount() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/profile", { method: "DELETE" }).catch(
      () => null
    );
    if (res?.ok) {
      router.push("/");
      router.refresh();
      return;
    }
    const body = res ? await res.json().catch(() => null) : null;
    setError(body?.error ?? "Не удалось удалить аккаунт. Попробуйте ещё раз.");
    setBusy(false);
  };

  return (
    <div className="card admin-card mt-4">
      <div className="card-body p-4">
        <h2 className="h5 mb-2">Удаление аккаунта</h2>
        {!confirming ? (
          <>
            <p className="text-secondary small mb-3">
              Вы можете в любой момент удалить аккаунт и все его данные.
            </p>
            <button
              type="button"
              className="btn btn-outline-danger btn-sm"
              onClick={() => setConfirming(true)}
            >
              Удалить аккаунт
            </button>
          </>
        ) : (
          <>
            <div className="alert alert-warning py-2">
              Удалятся навсегда: профиль, контакт, отметки предметов, собираемые
              коллекции, обмены, отзывы и уведомления. Восстановить аккаунт
              будет нельзя.
            </div>
            {error && <div className="alert alert-danger py-2">{error}</div>}
            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={busy}
                onClick={remove}
              >
                {busy ? "Удаляем…" : "Да, удалить навсегда"}
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                disabled={busy}
                onClick={() => setConfirming(false)}
              >
                Отмена
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

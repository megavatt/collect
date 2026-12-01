"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function DeleteButton({
  id,
  title,
}: {
  id: string;
  title: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (!window.confirm(`Удалить коллекцию «${title}» и все её предметы?`)) {
      return;
    }
    setBusy(true);
    const res = await fetch(`/api/admin/collections/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      router.refresh();
    } else {
      const data = await res.json().catch(() => null);
      window.alert(data?.error ?? "Не удалось удалить коллекцию");
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      className="btn btn-sm btn-outline-danger"
      onClick={remove}
      disabled={busy}
      aria-label={`Удалить ${title}`}
    >
      <i className="bi bi-trash" />
    </button>
  );
}
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminLoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      router.push("/admin");
      router.refresh();
    } else {
      const data = await res.json().catch(() => null);
      setError(data?.error ?? "Ошибка входа");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="mb-3">
        <label htmlFor="admin-password" className="form-label">
          Пароль
        </label>
        <input
          id="admin-password"
          type="password"
          className="form-control"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>
      {error && <div className="alert alert-danger py-2">{error}</div>}
      <button type="submit" className="btn btn-dark w-100" disabled={busy}>
        {busy ? "Входим…" : "Войти"}
      </button>
    </form>
  );
}
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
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
    <div className="container">
      <div className="card login-card">
        <div className="card-body p-4">
          <div className="text-center mb-3">
            <span className="display-6">🔐</span>
            <h1 className="h4 mt-2 mb-1">Вход в админку</h1>
            <p className="text-secondary small mb-0">
              Управление коллекциями и предметами
            </p>
          </div>
          <form onSubmit={submit}>
            <div className="mb-3">
              <label htmlFor="password" className="form-label">
                Пароль
              </label>
              <input
                id="password"
                type="password"
                className="form-control"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
                required
              />
            </div>
            {error && <div className="alert alert-danger py-2">{error}</div>}
            <button
              type="submit"
              className="btn btn-dark w-100"
              disabled={busy}
            >
              {busy ? "Входим…" : "Войти"}
            </button>
          </form>
          <p className="text-secondary small mt-3 mb-0 text-center">
            Пароль задаётся переменной <code>ADMIN_PASSWORD</code> в файле{" "}
            <code>.env</code>
          </p>
        </div>
      </div>
    </div>
  );
}
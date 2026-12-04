"use client";

import { useRouter } from "next/navigation";

export default function LogoutButton() {
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      className="btn btn-outline-secondary btn-sm"
      onClick={logout}
    >
      <i className="bi bi-box-arrow-right me-1" />
      Выйти
    </button>
  );
}
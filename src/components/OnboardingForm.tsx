"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import CitySelect from "@/components/CitySelect";
import { reachGoal } from "@/components/YandexMetrica";
import { reachVkGoal } from "@/components/TopMailRu";

export default function OnboardingForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (searchParams.get("registered") !== "1") return;
    reachGoal("registration");
    reachVkGoal("registration");
    router.replace("/onboarding");
  }, [searchParams, router]);
  const [nickname, setNickname] = useState("");
  const [city, setCity] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/profile/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nickname, city }),
    });
    if (res.ok) {
      router.push("/profile");
      router.refresh();
    } else {
      const data = await res.json().catch(() => null);
      setError(data?.error ?? "Не удалось сохранить профиль");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="mb-3">
        <label htmlFor="nickname" className="form-label">
          Никнейм
        </label>
        <input
          id="nickname"
          type="text"
          className="form-control"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          minLength={3}
          maxLength={30}
          placeholder="Как вас называть на сайте"
          required
          autoFocus
        />
        <div className="form-text">
          От 3 до 30 символов: буквы, цифры, дефис, подчёркивание, точка
        </div>
      </div>
      <div className="mb-4">
        <label htmlFor="city" className="form-label">
          Город
        </label>
        <CitySelect id="city" value={city} onChange={setCity} />
        <div className="form-text">Пригодится для обменов из рук в руки</div>
      </div>
      {error && <div className="alert alert-danger py-2">{error}</div>}
      <button type="submit" className="btn btn-accent w-100" disabled={busy}>
        {busy ? "Сохраняем…" : "Продолжить"}
      </button>
    </form>
  );
}
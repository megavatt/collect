"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CitySelect from "@/components/CitySelect";
import { DELIVERY_SERVICES, DELIVERY_SERVICE_IDS } from "@/lib/delivery";

const MAX_AVATAR_SIZE = 5 * 1024 * 1024;

export interface ProfileData {
  nickname: string;
  city: string;
  avatar: string | null;
  delivery: boolean;
  deliveryServices: string[];
  contact: string;
  publicProfile: boolean;
  provider: string;
}

export default function ProfileForm({ initial }: { initial: ProfileData }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [nickname, setNickname] = useState(initial.nickname);
  const [city, setCity] = useState(initial.city);
  const [avatar, setAvatar] = useState(initial.avatar);
  const [delivery, setDelivery] = useState(initial.delivery);
  const [services, setServices] = useState<string[]>(initial.deliveryServices);
  const [contact, setContact] = useState(initial.contact);
  const [publicProfile, setPublicProfile] = useState(initial.publicProfile);

  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState("");

  function toggleService(id: string) {
    setServices((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  }

  async function uploadAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setAvatarError("");
    if (file.size > MAX_AVATAR_SIZE) {
      setAvatarError("Файл больше 5 МБ — выберите картинку поменьше");
      return;
    }
    setAvatarBusy(true);
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/profile/avatar", {
      method: "POST",
      body: form,
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.url) {
      setAvatar(data.url);
      router.refresh();
    } else {
      setAvatarError(data?.error ?? "Не удалось загрузить аватар");
    }
    setAvatarBusy(false);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSaved(false);
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nickname,
        city,
        delivery,
        deliveryServices: services,
        contact,
        publicProfile,
      }),
    });
    if (res.ok) {
      setSaved(true);
      router.refresh();
    } else {
      const data = await res.json().catch(() => null);
      setError(data?.error ?? "Не удалось сохранить профиль");
    }
    setBusy(false);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="profile-layout">
      <div className="card admin-card">
        <div className="card-body p-4">
          <h2 className="h5 mb-3">Аватар</h2>
          <div className="d-flex align-items-center gap-3 flex-wrap">
            {avatar ? (
              <img src={avatar} alt="Аватар" className="avatar-preview" />
            ) : (
              <div className="avatar-preview avatar-placeholder">
                <i className="bi bi-person" />
              </div>
            )}
            <div>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                className="d-none"
                onChange={uploadAvatar}
              />
              <button
                type="button"
                className="btn btn-outline-dark btn-sm"
                disabled={avatarBusy}
                onClick={() => fileRef.current?.click()}
              >
                {avatarBusy ? "Загружаем…" : "Выбрать фото"}
              </button>
              <div className="form-text">
                JPG, PNG, WebP, AVIF или GIF, до 5 МБ.
              </div>
            </div>
          </div>
          {avatarError && (
            <div className="alert alert-danger py-2 mt-3 mb-0">{avatarError}</div>
          )}
        </div>
      </div>

      <form onSubmit={save} className="card admin-card">
        <div className="card-body p-4">
          <h2 className="h5 mb-3">Профиль</h2>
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
              required
            />
          </div>
          <div className="mb-3">
            <label htmlFor="city" className="form-label">
              Город для обмена
            </label>
            <CitySelect id="city" value={city} onChange={setCity} />
          </div>

          <div className="form-check form-switch mb-2">
            <input
              id="delivery"
              type="checkbox"
              className="form-check-input"
              checked={delivery}
              onChange={(e) => setDelivery(e.target.checked)}
            />
            <label htmlFor="delivery" className="form-check-label fw-semibold">
              Меняюсь доставкой
            </label>
          </div>
          {delivery && (
            <div className="delivery-services mb-3">
              {DELIVERY_SERVICE_IDS.map((id) => (
                <div key={id} className="form-check">
                  <input
                    id={`service-${id}`}
                    type="checkbox"
                    className="form-check-input"
                    checked={services.includes(id)}
                    onChange={() => toggleService(id)}
                  />
                  <label
                    htmlFor={`service-${id}`}
                    className="form-check-label"
                  >
                    {DELIVERY_SERVICES[id]}
                  </label>
                </div>
              ))}
            </div>
          )}

          <div className="mb-3">
            <label htmlFor="contact" className="form-label">
              Как со мной связаться
            </label>
            <textarea
              id="contact"
              className="form-control"
              rows={2}
              maxLength={500}
              placeholder="Телеграм, телефон, почта — что удобно для связи"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
            />
            <div className="form-text">
              <i className="bi bi-lock me-1" />
              Видно только вам
            </div>
          </div>

          <div className="form-check form-switch mb-2">
            <input
              id="public-profile"
              type="checkbox"
              className="form-check-input"
              checked={publicProfile}
              onChange={(e) => setPublicProfile(e.target.checked)}
            />
            <label
              htmlFor="public-profile"
              className="form-check-label fw-semibold"
            >
              Публичный профиль
            </label>
          </div>
          <div className="form-text mb-3">
            Показывать другим вошедшим участникам вашу страницу профиля:
            город, число завершённых обменов, отзывы и коллекции
            «Собираю/Собрал». Контакт не показывается никогда. Выключив
            тумблер, вы сразу закрываете профиль.
            {publicProfile && nickname.trim().length >= 3 && (
              <>
                {" "}
                <Link href={`/u/${encodeURIComponent(nickname.trim())}`}>
                  Открыть мой профиль
                </Link>
              </>
            )}
          </div>

          {error && <div className="alert alert-danger py-2">{error}</div>}
          {saved && (
            <div className="alert alert-success py-2">Профиль сохранён</div>
          )}
          <button type="submit" className="btn btn-accent" disabled={busy}>
            {busy ? "Сохраняем…" : "Сохранить"}
          </button>
        </div>
      </form>

      <div className="card admin-card">
        <div className="card-body p-4">
          <h2 className="h5 mb-3">Аккаунт</h2>
          <p className="text-secondary small mb-3">
            Вы вошли через{" "}
            {initial.provider === "vk" ? "VK ID" : "Telegram"}.
          </p>
          <button
            type="button"
            className="btn btn-outline-danger btn-sm"
            onClick={logout}
          >
            Выйти
          </button>
        </div>
      </div>
    </div>
  );
}
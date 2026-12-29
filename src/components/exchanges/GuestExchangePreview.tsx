"use client";

import type { ExchangePartner } from "@/lib/exchanges";
import PartnerCard from "@/components/exchanges/PartnerCard";
import LoginConsentNote from "@/components/LoginConsentNote";

// Гостевое превью обменов: реальные карточки размыты, ники скрыты на сервере,
// поверх — диалог входа. inert не даёт фокуса и кликов по размытому содержимому
export default function GuestExchangePreview({
  partners,
  collectionTitle,
  vkEnabled,
}: {
  partners: ExchangePartner[];
  collectionTitle: string | null;
  vkEnabled: boolean;
}) {
  const loginButtons = (
    <>
      <div className="d-grid gap-2">
        {vkEnabled && (
          <form action="/api/auth/vk" method="GET">
            <button type="submit" className="btn btn-vk w-100">
              Войти через VK ID
            </button>
          </form>
        )}
        {!vkEnabled && (
          <p className="text-secondary small text-center mb-0">
            Вход через соцсети скоро откроется
          </p>
        )}
      </div>
      <LoginConsentNote />
    </>
  );

  if (partners.length === 0) {
    return (
      <div className="card guest-login-card mx-auto">
        <div className="card-body p-4 text-center">
          <i className="bi bi-arrow-left-right display-6 text-secondary" />
          <p className="fw-semibold mt-2 mb-3">
            Для того, чтобы начать меняться, пожалуйста, авторизуйтесь
          </p>
          {loginButtons}
        </div>
      </div>
    );
  }

  return (
    <div className="guest-preview-wrap">
      <div className="guest-preview-blur" aria-hidden inert>
        {collectionTitle && (
          <div className="meta-line mb-2">
            Коллекция «{collectionTitle}» — участники обмена
          </div>
        )}
        <div className="partner-grid">
          {partners.map((p) => (
            <PartnerCard
              key={p.user.id}
              partner={p}
              collectionId=""
              canPropose={false}
            />
          ))}
        </div>
      </div>
      <div className="guest-preview-overlay">
        <div className="card guest-login-card">
          <div className="card-body p-4 text-center">
            <i className="bi bi-lock display-6 text-secondary" />
            <p className="fw-semibold mt-2 mb-3">
              Для того, чтобы начать меняться, пожалуйста, авторизуйтесь
            </p>
            {loginButtons}
          </div>
        </div>
      </div>
    </div>
  );
}
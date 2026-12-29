"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import {
  getCookieConsent,
  onCookieConsent,
  setCookieConsent,
  type CookieConsent,
} from "@/lib/cookie-consent";

function subscribe(callback: () => void) {
  return onCookieConsent(() => callback());
}

export default function CookieConsent() {
  const consent = useSyncExternalStore(
    subscribe,
    getCookieConsent,
    () => null
  );

  if (consent) return null;

  const choose = (value: CookieConsent) => {
    setCookieConsent(value);
  };

  return (
    <div
      className="position-fixed bottom-0 start-0 end-0 p-3"
      style={{ zIndex: 1080 }}
      role="region"
      aria-label="Согласие на использование cookie"
    >
      <div className="container">
        <div className="card shadow">
          <div className="card-body p-3 d-flex flex-wrap align-items-center gap-3">
            <p className="mb-0 small flex-grow-1">
              Мы используем cookie: обязательные — для входа и оценок коллекций,
              аналитические (Яндекс.Метрика и VK) — только с вашего согласия.{" "}
              <Link href="/privacy">Подробнее</Link>
            </p>
            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-dark btn-sm"
                onClick={() => choose("accepted")}
              >
                Принять
              </button>
              <button
                type="button"
                className="btn btn-outline-dark btn-sm"
                onClick={() => choose("declined")}
              >
                Отклонить
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

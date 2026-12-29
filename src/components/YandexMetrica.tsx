"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { getCookieConsent, onCookieConsent } from "@/lib/cookie-consent";

const COUNTER_ID = 114958706;

type YmFunction = {
  (...args: unknown[]): void;
  a?: unknown[][];
  l?: number;
};

declare global {
  interface Window {
    ym?: YmFunction;
  }
}

function loadCounter() {
  if (window.ym) return;
  const ym: YmFunction = (...args) => {
    (ym.a = ym.a ?? []).push(args);
  };
  ym.l = Date.now();
  window.ym = ym;

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://mc.yandex.ru/metrika/tag.js?id=${COUNTER_ID}`;
  document.head.appendChild(script);

  // defer отключает автохит при инициализации: просмотры шлём вручную при смене
  // маршрута, иначе первая страница считается дважды (ssr:true сам по себе её не отключает).
  ym(COUNTER_ID, "init", {
    ssr: true,
    defer: true,
    webvisor: true,
    clickmap: true,
    ecommerce: "dataLayer",
    accurateTrackBounce: true,
    trackLinks: true,
  });
}

export function reachGoal(name: string) {
  if (typeof window === "undefined") return;
  if (getCookieConsent() !== "accepted") return;
  loadCounter();
  window.ym?.(COUNTER_ID, "reachGoal", name);
}

function MetricaHits() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastUrl = useRef<string | null>(null);

  useEffect(() => {
    const sendHit = () => {
      loadCounter();
      const query = searchParams.toString();
      const url = `${window.location.origin}${pathname}${query ? `?${query}` : ""}`;
      if (lastUrl.current === url) return;
      const referer = lastUrl.current ?? document.referrer;
      lastUrl.current = url;
      window.ym?.(COUNTER_ID, "hit", url, { referer });
    };
    // аналитика грузится только после согласия на cookie-баннере
    if (getCookieConsent() === "accepted") sendHit();
    return onCookieConsent((value) => {
      if (value === "accepted") sendHit();
    });
  }, [pathname, searchParams]);

  return null;
}

export default function YandexMetrica() {
  return (
    <Suspense fallback={null}>
      <MetricaHits />
    </Suspense>
  );
}

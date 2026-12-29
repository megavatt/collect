"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { getCookieConsent, onCookieConsent } from "@/lib/cookie-consent";

const COUNTER_ID = "3827218";
const SCRIPT_ID = "tmr-code";

type TmrEvent = { id: string; type: string; start?: number; goal?: string };

declare global {
  interface Window {
    _tmr?: TmrEvent[];
  }
}

function loadCounter() {
  if (document.getElementById(SCRIPT_ID)) return;
  window._tmr = window._tmr ?? [];

  const script = document.createElement("script");
  script.type = "text/javascript";
  script.async = true;
  script.id = SCRIPT_ID;
  script.src = "https://top-fwz1.mail.ru/js/code.js";
  document.head.appendChild(script);
}

export function reachVkGoal(goal: string) {
  if (typeof window === "undefined") return;
  if (getCookieConsent() !== "accepted") return;
  loadCounter();
  (window._tmr = window._tmr ?? []).push({
    id: COUNTER_ID,
    type: "reachGoal",
    goal,
  });
}

function TopMailRuHits() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastUrl = useRef<string | null>(null);

  useEffect(() => {
    const sendHit = () => {
      loadCounter();
      const query = searchParams.toString();
      const url = `${window.location.origin}${pathname}${query ? `?${query}` : ""}`;
      if (lastUrl.current === url) return;
      // SPA: без pageView при каждой смене маршрута счётчик видит только первую страницу.
      const firstHit = lastUrl.current === null;
      lastUrl.current = url;
      (window._tmr = window._tmr ?? []).push(
        firstHit
          ? { id: COUNTER_ID, type: "pageView", start: Date.now() }
          : { id: COUNTER_ID, type: "pageView" },
      );
    };
    // аналитика грузится только после согласия на cookie-баннере
    if (getCookieConsent() === "accepted") sendHit();
    return onCookieConsent((value) => {
      if (value === "accepted") sendHit();
    });
  }, [pathname, searchParams]);

  return null;
}

export default function TopMailRu() {
  return (
    <Suspense fallback={null}>
      <TopMailRuHits />
    </Suspense>
  );
}

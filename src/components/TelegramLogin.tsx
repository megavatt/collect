"use client";

import { useEffect, useRef } from "react";
import { SITE_URL } from "@/lib/site";

export default function TelegramLogin({
  botUsername,
}: {
  botUsername: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = ref.current;
    if (!container) return;
    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.async = true;
    script.setAttribute("data-telegram-login", botUsername);
    script.setAttribute("data-size", "large");
    script.setAttribute(
      "data-auth-url",
      `${SITE_URL}/api/auth/telegram/callback`
    );
    script.setAttribute("data-request-access", "write");
    container.appendChild(script);
    return () => {
      container.replaceChildren();
    };
  }, [botUsername]);

  return <div ref={ref} className="telegram-login-widget" />;
}
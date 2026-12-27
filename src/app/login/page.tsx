import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import TelegramLogin from "@/components/TelegramLogin";
import { getSessionUser, isProfileComplete } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Вход — Собирушка",
  robots: { index: false, follow: false },
};

const ERROR_MESSAGES: Record<string, string> = {
  vk: "Не удалось войти через VK. Попробуйте ещё раз.",
  telegram: "Не удалось войти через Telegram. Попробуйте ещё раз.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getSessionUser();
  if (user) {
    redirect(isProfileComplete(user) ? "/profile" : "/onboarding");
  }

  const { error } = await searchParams;
  const errorMessage = error ? ERROR_MESSAGES[error] : undefined;
  const vkEnabled = !!process.env.VK_CLIENT_ID;
  const telegramUsername = process.env.TELEGRAM_BOT_USERNAME || "";

  return (
    <div className="container">
      <div className="card login-card">
        <div className="card-body p-4">
          <div className="text-center mb-3">
            <img src="/img/brand-mascot.svg" alt="" className="page-logo" />
            <h1 className="h4 mt-2 mb-1">Вход в Собирушку</h1>
          </div>

          {errorMessage && (
            <div className="alert alert-danger py-2">{errorMessage}</div>
          )}

          <div className="d-grid gap-2 mb-2">
            {vkEnabled && (
              <form action="/api/auth/vk" method="GET">
                <button type="submit" className="btn btn-vk w-100">
                  Войти через VK ID
                </button>
              </form>
            )}
            {telegramUsername && <TelegramLogin botUsername={telegramUsername} />}
            {!vkEnabled && !telegramUsername && (
              <p className="text-secondary small text-center mb-0">
                Вход через соцсети скоро откроется
              </p>
            )}
          </div>

          <p className="text-secondary small text-center mt-3 mb-0">
            Входя на сайт, вы соглашаетесь с{" "}
            <Link href="/terms">Пользовательским соглашением</Link> и{" "}
            <Link href="/privacy">
              Политикой обработки персональных данных
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
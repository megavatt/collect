import type { Metadata } from "next";
import { redirect } from "next/navigation";
import TelegramLogin from "@/components/TelegramLogin";
import RequestCollectionForm from "@/components/RequestCollectionForm";
import { getSessionUser, isProfileComplete } from "@/lib/auth";
import { getMyCollectionRequests } from "@/lib/collection-requests";

export const metadata: Metadata = {
  title: "Добавить коллекцию — Собирушка",
  robots: { index: false, follow: false },
};

export default async function RequestCollectionPage() {
  const user = await getSessionUser();
  if (user && !isProfileComplete(user)) redirect("/onboarding");

  if (!user) {
    const vkEnabled = !!process.env.VK_CLIENT_ID;
    const telegramUsername = process.env.TELEGRAM_BOT_USERNAME || "";
    return (
      <div className="container">
        <div className="card login-card">
          <div className="card-body p-4">
            <div className="text-center mb-3">
              <img src="/img/brand-mascot.svg" alt="" className="page-logo" />
              <h1 className="h4 mt-2 mb-1">Добавить коллекцию</h1>
            </div>
            <p className="text-center text-secondary">
              Чтобы запросить добавление коллекции, пожалуйста, авторизуйтесь
            </p>
            <div className="d-grid gap-2 mb-2">
              {vkEnabled && (
                <form action="/api/auth/vk" method="GET">
                  <button type="submit" className="btn btn-vk w-100">
                    Войти через VK ID
                  </button>
                </form>
              )}
              {telegramUsername && (
                <TelegramLogin botUsername={telegramUsername} />
              )}
              {!vkEnabled && !telegramUsername && (
                <p className="text-secondary small text-center mb-0">
                  Вход через соцсети скоро откроется
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const requests = await getMyCollectionRequests(user.id);
  const initial = requests.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
  }));

  return (
    <div className="container request-shell">
      <h1 className="h3 mb-3">
        <i className="bi bi-plus-circle me-2" />
        Добавить коллекцию
      </h1>
      <RequestCollectionForm initialRequests={initial} />
    </div>
  );
}
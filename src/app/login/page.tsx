import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoginConsentForm from "@/components/LoginConsentForm";
import { getSessionUser, isProfileComplete } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Вход — Собирушка",
  robots: { index: false, follow: false },
};

const ERROR_MESSAGES: Record<string, string> = {
  vk: "Не удалось войти через VK. Попробуйте ещё раз.",
  consent:
    "Для входа нужно отметить согласие на обработку персональных данных.",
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

          <LoginConsentForm vkEnabled={vkEnabled} />
        </div>
      </div>
    </div>
  );
}
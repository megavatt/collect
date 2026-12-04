import type { Metadata } from "next";
import { redirect } from "next/navigation";
import OnboardingForm from "@/components/OnboardingForm";
import { getSessionUser, isProfileComplete } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Заполнение профиля — Собирушка",
  robots: { index: false, follow: false },
};

export default async function OnboardingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (isProfileComplete(user)) redirect("/profile");

  return (
    <div className="container">
      <div className="card login-card">
        <div className="card-body p-4">
          <div className="text-center mb-3">
            <span className="display-6">👋</span>
            <h1 className="h4 mt-2 mb-1">Почти готово</h1>
            <p className="text-secondary small mb-0">
              Выберите никнейм и город — это обязательно для участия в обменах
            </p>
          </div>
          <OnboardingForm />
        </div>
      </div>
    </div>
  );
}
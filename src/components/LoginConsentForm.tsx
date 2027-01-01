import Link from "next/link";
import LoginConsentNote from "@/components/LoginConsentNote";

// Вход с отдельной отметкой согласия на обработку ПДн (ч. 1 ст. 9 152-ФЗ:
// согласие оформляется отдельно от акцепта соглашения). Чекбокс не отмечен
// по умолчанию; required не даёт отправить форму без отметки, сервер
// перепроверяет параметр consent в /api/auth/vk
export default function LoginConsentForm({ vkEnabled }: { vkEnabled: boolean }) {
  return (
    <>
      <div className="d-grid gap-2 mb-2">
        {vkEnabled && (
          <form action="/api/auth/vk" method="GET">
            <div className="form-check text-start mb-2">
              <input
                className="form-check-input"
                type="checkbox"
                name="consent"
                value="1"
                id="login-consent"
                required
              />
              <label
                className="form-check-label small"
                htmlFor="login-consent"
              >
                Я даю{" "}
                <Link href="/consent">
                  согласие на обработку персональных данных
                </Link>
              </label>
            </div>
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
}
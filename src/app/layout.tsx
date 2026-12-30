import type { Metadata } from "next";
import Link from "next/link";
import {
  SITE_NAME,
  SITE_URL,
  SITE_TITLE,
  SITE_DESCRIPTION,
  VK_GROUP_URL,
  TG_CHANNEL_URL,
} from "@/lib/site";
import { getSessionUser } from "@/lib/auth";
import VkIcon from "@/components/VkIcon";
import TelegramIcon from "@/components/TelegramIcon";
import MarksSync from "@/components/collect/MarksSync";
import NotificationBell from "@/components/exchanges/NotificationBell";
import YandexMetrica from "@/components/YandexMetrica";
import TopMailRu from "@/components/TopMailRu";
import CookieConsent from "@/components/CookieConsent";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  verification: {
    google: "kKhrViMxIkb_o3qki4bYKEzL8zHy2bQP-aiTVTPLNX8",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getSessionUser();
  return (
    <html lang="ru">
      <body>
        <YandexMetrica />
        <TopMailRu />
        <MarksSync loggedIn={!!user} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: SITE_NAME,
              url: SITE_URL,
              inLanguage: "ru",
              potentialAction: {
                "@type": "SearchAction",
                target: {
                  "@type": "EntryPoint",
                  urlTemplate: `${SITE_URL}/?q={search_term_string}`,
                },
                "query-input": "required name=search_term_string",
              },
            }),
          }}
        />
        <nav className="navbar site-navbar sticky-top">
          <div className="container">
            <Link href="/" className="navbar-brand fw-bold">
              <img src="/img/brand-mascot.svg" alt="" className="brand-logo" /> Собирушка
            </Link>
            <div className="ms-auto d-flex align-items-center header-actions">
              <a
                href={VK_GROUP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="vk-link vk-link-header"
                title="Группа Собирушки ВКонтакте"
                aria-label="Группа Собирушки ВКонтакте"
              >
                <VkIcon />
              </a>
              <a
                href={TG_CHANNEL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="tg-link tg-link-header"
                title="Канал Собирушки в Telegram"
                aria-label="Канал Собирушки в Telegram"
              >
                <TelegramIcon />
              </a>
              <Link href="/" className="btn btn-sm btn-link nav-link-custom">
                Каталог
              </Link>
              <Link
                href="/exchanges"
                className="btn btn-sm btn-link nav-link-custom"
              >
                Обмены
              </Link>
              <Link
                href="/request-collection"
                className="btn btn-sm btn-link nav-link-custom"
              >
                <span className="d-none d-sm-inline">Добавить коллекцию</span>
                <span className="d-sm-none">Добавить</span>
              </Link>
              {user?.isAdmin && (
                <Link
                  href="/admin"
                  className="btn btn-sm btn-link nav-link-custom"
                >
                  Админка
                </Link>
              )}
              {user && <NotificationBell />}
              {user ? (
                <Link
                  href="/profile"
                  className="btn btn-sm btn-link nav-link-custom header-user"
                >
                  {user.avatar ? (
                    <img
                      src={user.avatar}
                      alt=""
                      className="header-avatar"
                    />
                  ) : (
                    <i className="bi bi-person-circle" />
                  )}
                  <span className="header-nickname">
                    {user.nickname ?? "Профиль"}
                  </span>
                </Link>
              ) : (
                <Link
                  href="/login"
                  className="btn btn-sm btn-outline-dark header-login-btn"
                >
                  Войти
                </Link>
              )}
            </div>
          </div>
        </nav>
        <main className="site-main">{children}</main>
        <CookieConsent />
        <footer className="site-footer">
          <div className="container d-flex flex-wrap justify-content-between gap-2">
            <span>Собирушка — каталог коллекционного мерча</span>
            <a
              href={VK_GROUP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="vk-link"
            >
              <VkIcon />
              Группа ВКонтакте
            </a>
            <a
              href={TG_CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="tg-link"
            >
              <TelegramIcon />
              Канал в Telegram
            </a>
            <span className="text-secondary">
              Данные об акциях приведены по открытым источникам
            </span>
          </div>
          <div className="container d-flex flex-wrap gap-3 mt-2 footer-legal-links">
            <Link href="/privacy">Политика обработки персональных данных</Link>
            <Link href="/consent">Согласие на обработку персональных данных</Link>
            <Link href="/rules">Правила сайта</Link>
            <Link href="/terms">Пользовательское соглашение</Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
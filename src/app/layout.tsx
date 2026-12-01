import type { Metadata } from "next";
import Link from "next/link";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Фастфуд Коллекции — мерч из фастфуда",
  description:
    "Каталог коллекционных игрушек и мерча из Вкусно — и точка, ROSTIC'S, Бургер Кинг и Додо Пицца: текущие и завершённые коллекции, предметы, даты акций.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>
        <nav className="navbar site-navbar sticky-top">
          <div className="container">
            <Link href="/" className="navbar-brand fw-bold">
              <span className="brand-emoji">🍔</span> Фастфуд Коллекции
            </Link>
            <div className="ms-auto d-flex align-items-center gap-2">
              <Link href="/" className="btn btn-sm btn-link nav-link-custom">
                Каталог
              </Link>
              <Link href="/admin" className="btn btn-sm btn-outline-dark">
                <i className="bi bi-gear me-1" />
                Админка
              </Link>
            </div>
          </div>
        </nav>
        <main className="site-main">{children}</main>
        <footer className="site-footer">
          <div className="container d-flex flex-wrap justify-content-between gap-2">
            <span>Фастфуд Коллекции — каталог коллекционного мерча</span>
            <span className="text-secondary">
              Данные об акциях приведены по открытым источникам
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
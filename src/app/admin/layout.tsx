import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import LogoutButton from "@/components/admin/LogoutButton";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await isAdmin())) redirect("/login");

  return (
    <div className="container admin-shell">
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <h1 className="h3 mb-0">
          <i className="bi bi-gear me-2" />
          Админка
        </h1>
        <div className="d-flex gap-2 flex-wrap">
          <Link href="/admin" className="btn btn-outline-dark btn-sm">
            <i className="bi bi-list-ul me-1" />
            Коллекции
          </Link>
          <Link href="/admin/new" className="btn btn-dark btn-sm">
            <i className="bi bi-plus-lg me-1" />
            Новая коллекция
          </Link>
          <Link href="/admin/users" className="btn btn-outline-dark btn-sm">
            <i className="bi bi-people me-1" />
            Пользователи
          </Link>
          <Link href="/admin/exchanges" className="btn btn-outline-dark btn-sm">
            <i className="bi bi-arrow-left-right me-1" />
            Обмены
          </Link>
          <Link href="/admin/requests" className="btn btn-outline-dark btn-sm">
            <i className="bi bi-inbox me-1" />
            Запросы
          </Link>
          <LogoutButton />
        </div>
      </div>
      {children}
    </div>
  );
}
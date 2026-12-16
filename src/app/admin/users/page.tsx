import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { deliveryLabels } from "@/lib/delivery";
import { formatDate, formatDateTime } from "@/lib/format";

export const metadata: Metadata = {
  title: "Пользователи — Админка — Собирушка",
  robots: { index: false, follow: false },
};

export default async function AdminUsersPage() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="card admin-card">
      <div className="card-body p-4">
        <h2 className="h5 mb-3">Пользователи ({users.length})</h2>
        {users.length === 0 ? (
          <p className="text-secondary mb-0">Пока никто не зарегистрировался.</p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead>
                <tr>
                  <th></th>
                  <th>Никнейм</th>
                  <th>Город</th>
                  <th>Вход</th>
                  <th>Доставка</th>
                  <th>Регистрация</th>
                  <th>Был на сайте</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>
                      {user.avatar ? (
                        <img
                          src={user.avatar}
                          alt=""
                          className="admin-avatar-thumb"
                        />
                      ) : (
                        <div className="admin-avatar-thumb avatar-placeholder">
                          <i className="bi bi-person" />
                        </div>
                      )}
                    </td>
                    <td>
                      {user.nickname ?? (
                        <span className="text-secondary">не заполнен</span>
                      )}
                      {user.isAdmin && (
                        <span className="badge text-bg-dark ms-2">админ</span>
                      )}
                    </td>
                    <td>{user.city ?? "—"}</td>
                    <td>{user.provider === "vk" ? "VK ID" : "Telegram"}</td>
                    <td>
                      {user.delivery
                        ? deliveryLabels(user.deliveryServices) || "да"
                        : "нет"}
                    </td>
                    <td className="text-secondary">
                      {formatDate(user.createdAt)}
                    </td>
                    <td className="text-secondary">
                      {user.lastSeenAt ? formatDateTime(user.lastSeenAt) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-secondary small mt-3 mb-0">
          <i className="bi bi-lock me-1" />
          Контакты пользователей здесь не показываются — они доступны только
          владельцам.
        </p>
      </div>
    </div>
  );
}
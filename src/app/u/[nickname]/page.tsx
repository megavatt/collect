import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionUser, isProfileComplete } from "@/lib/auth";
import {
  findUserByNickname,
  getPublicProfileStats,
} from "@/lib/public-profile";
import { formatDate, itemsWord } from "@/lib/format";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ nickname: string }>;
}): Promise<Metadata> {
  const { nickname } = await params;
  return {
    title: `${nickname} — профиль коллекционера — Собирушка`,
    robots: { index: false, follow: false },
  };
}

function reviewIcon(value: number): string {
  if (value === 1) return "bi-hand-thumbs-up-fill text-success";
  if (value === -1) return "bi-hand-thumbs-down-fill text-danger";
  return "bi-chat-square-text text-secondary";
}

function reviewLabel(value: number): string {
  if (value === 1) return "Положительный";
  if (value === -1) return "Негативный";
  return "Нейтральный";
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ nickname: string }>;
}) {
  const viewer = await getSessionUser();
  if (!viewer) redirect("/login");
  if (!isProfileComplete(viewer)) redirect("/onboarding");

  const { nickname } = await params;
  const user = await findUserByNickname(nickname);
  if (!user || !user.nickname) notFound();
  const isSelf = viewer.id === user.id;

  if (!user.publicProfile) {
    return (
      <div className="container profile-shell">
        <div className="card admin-card">
          <div className="card-body p-4 text-center">
            {user.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="avatar-preview mb-3"
                src={user.avatar}
                alt=""
              />
            ) : (
              <div className="avatar-preview avatar-placeholder mb-3 mx-auto">
                <i className="bi bi-person" />
              </div>
            )}
            <h1 className="h4 mb-2">{user.nickname}</h1>
            <p className="text-secondary mb-1">
              <i className="bi bi-eye-slash me-1" />
              Пользователь скрыл профиль
            </p>
            <p className="meta-line mb-0">
              Статистика обменов, отзывы и коллекции видны только после того,
              как участник откроет профиль в кабинете.
            </p>
            {isSelf && (
              <Link href="/profile" className="btn btn-accent btn-sm mt-3">
                Настроить показ в кабинете
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  const stats = await getPublicProfileStats(user.id);

  return (
    <div className="container profile-shell">
      {isSelf && (
        <div className="alert exchange-alert d-flex align-items-start gap-2">
          <i className="bi bi-info-circle mt-1" />
          <span>
            Это ваш профиль. Настроить показ —{" "}
            <Link href="/profile" className="alert-link">
              в кабинете
            </Link>
            .
          </span>
        </div>
      )}
      <div className="card admin-card mb-3">
        <div className="card-body p-4 d-flex align-items-center gap-3 flex-wrap">
          {user.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="avatar-preview" src={user.avatar} alt="" />
          ) : (
            <div className="avatar-preview avatar-placeholder">
              <i className="bi bi-person" />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="h4 mb-1">{user.nickname}</h1>
            <div className="meta-line d-flex align-items-center gap-2 flex-wrap">
              {user.city && (
                <span>
                  <i className="bi bi-geo-alt me-1" />
                  {user.city}
                </span>
              )}
              <span>На сайте с {formatDate(user.createdAt)}</span>
              <span className="user-rating" title="Рейтинг по отзывам">
                (<span className="user-rating-plus">+{stats.rating.plus}</span>
                <span className="user-rating-sep">/</span>
                <span className="user-rating-neutral">
                  {stats.rating.neutral}
                </span>
                <span className="user-rating-sep">/</span>
                <span className="user-rating-minus">-{stats.rating.minus}</span>
                )
              </span>
            </div>
            <div className="public-profile-exchanges mt-2">
              <i className="bi bi-arrow-left-right me-1" />
              Завершённых обменов:{" "}
              <strong>{stats.completedExchanges}</strong>
            </div>
          </div>
        </div>
      </div>

      <section className="mb-3">
        <h2 className="h5 mb-2">
          <i className="bi bi-chat-square-text me-2" />
          Отзывы
        </h2>
        <div className="card admin-card">
          <div className="card-body">
            {stats.reviews.length === 0 ? (
              <div className="text-secondary">Отзывов пока нет.</div>
            ) : (
              <ul className="list-group list-group-flush user-review-list">
                {stats.reviews.map((r) => (
                  <li key={r.id} className="list-group-item px-0">
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <i
                        className={`bi ${reviewIcon(r.value)} user-review-icon`}
                        title={reviewLabel(r.value)}
                      />
                      {r.author.nickname ? (
                        <Link
                          href={`/u/${encodeURIComponent(r.author.nickname)}`}
                          className="fw-semibold partner-nickname-link"
                        >
                          {r.author.nickname}
                        </Link>
                      ) : (
                        <span className="fw-semibold">Пользователь</span>
                      )}
                      <span className="meta-line">
                        {formatDate(r.createdAt)}
                      </span>
                    </div>
                    <div className="meta-line">
                      Обмен:{" "}
                      <Link href={`/collections/${r.collection.slug}`}>
                        «{r.collection.title}»
                      </Link>
                    </div>
                    {r.text && <div className="user-review-text">{r.text}</div>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section>
        <h2 className="h5 mb-2">
          <i className="bi bi-collection me-2" />
          Коллекции
        </h2>
        {stats.collections.length === 0 ? (
          <div className="card admin-card">
            <div className="card-body text-secondary">
              Пока ничего не собирает.
            </div>
          </div>
        ) : (
          <div className="card admin-card">
            <ul className="list-group list-group-flush">
              {stats.collections.map((c) => {
                const percent =
                  c.total > 0 ? Math.round((c.collected / c.total) * 100) : 0;
                const completed = c.status === "completed";
                return (
                  <li key={c.slug} className="list-group-item my-collection-row">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      className="my-collection-thumb"
                      src={c.coverImage}
                      alt=""
                    />
                    <div className="flex-grow-1 min-w-0">
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <Link
                          href={`/collections/${c.slug}`}
                          className="my-collection-title"
                        >
                          {c.title}
                        </Link>
                        <span
                          className={`badge progress-badge${completed ? " progress-badge-completed" : ""}`}
                        >
                          <i
                            className={`bi ${completed ? "bi-trophy" : "bi-collection"} me-1`}
                          />
                          {completed ? "Собрал" : "Собираю"}
                        </span>
                      </div>
                      <div className="d-flex align-items-center gap-2 mt-1">
                        <div
                          className="progress collect-progress flex-grow-1"
                          role="progressbar"
                          aria-valuenow={c.collected}
                          aria-valuemin={0}
                          aria-valuemax={c.total}
                          aria-label={`Собрано ${c.collected} из ${c.total}`}
                        >
                          <div
                            className="progress-bar"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <span className="collect-progress-label text-nowrap">
                          {c.collected}/{c.total}
                        </span>
                      </div>
                      <div className="meta-line mt-1">
                        {c.total} {itemsWord(c.total)} в коллекции
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
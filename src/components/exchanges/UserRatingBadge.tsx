"use client";

import { useState } from "react";
import Link from "next/link";
import type { UserRatingCounts } from "@/lib/reviews";
import { formatDate } from "@/lib/format";

interface ReviewInfo {
  id: string;
  value: number;
  text: string | null;
  createdAt: string;
  author: { nickname: string | null; avatar: string | null };
  exchange: { collection: { title: string; slug: string } };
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

// Рейтинг (+x / y / -z) возле ника; клик открывает окно с отзывами
export default function UserRatingBadge({
  userId,
  nickname,
  rating,
}: {
  userId: string;
  nickname: string;
  rating: UserRatingCounts;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reviews, setReviews] = useState<ReviewInfo[] | null>(null);

  const hasReviews = rating.plus + rating.neutral + rating.minus > 0;

  async function show() {
    setOpen(true);
    if (reviews !== null || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/users/${userId}/reviews`);
      if (!res.ok) throw new Error("Не удалось загрузить отзывы");
      const data = await res.json();
      setReviews(data.reviews ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось загрузить отзывы");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {hasReviews ? (
        <button
          type="button"
          className="user-rating"
          onClick={show}
          title={`Отзывы о ${nickname}`}
        >
          (<span className="user-rating-plus">+{rating.plus}</span>
          <span className="user-rating-sep">/</span>
          <span className="user-rating-neutral">{rating.neutral}</span>
          <span className="user-rating-sep">/</span>
          <span className="user-rating-minus">-{rating.minus}</span>)
        </button>
      ) : (
        <span className="user-rating user-rating-empty">нет отзывов</span>
      )}
      {open && (
        <div
          className="item-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Отзывы о ${nickname}`}
          onClick={() => setOpen(false)}
        >
          <div
            className="item-modal card user-rating-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="btn-close item-modal-close"
              aria-label="Закрыть"
              onClick={() => setOpen(false)}
            />
            <div className="card-body">
              <h3 className="h5 mb-1">Отзывы о {nickname}</h3>
              <div className="meta-line mb-3">
                <span className="user-rating-plus">
                  +{rating.plus} положительных
                </span>{" "}
                · {rating.neutral} нейтральных ·{" "}
                <span className="user-rating-minus">
                  -{rating.minus} негативных
                </span>
              </div>
              {loading && <div className="text-secondary">Загрузка…</div>}
              {error && <div className="small text-danger">{error}</div>}
              {reviews && reviews.length === 0 && (
                <div className="text-secondary">Отзывов пока нет.</div>
              )}
              {reviews && reviews.length > 0 && (
                <ul className="list-group list-group-flush user-review-list">
                  {reviews.map((r) => (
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
                        Обмен: «{r.exchange.collection.title}»
                      </div>
                      {r.text && (
                        <div className="user-review-text">{r.text}</div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
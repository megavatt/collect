"use client";

import { useState } from "react";

interface Props {
  slug: string;
  likes: number;
  dislikes: number;
  userVote: number;
}

export default function CollectionRating({
  slug,
  likes: initialLikes,
  dislikes: initialDislikes,
  userVote: initialVote,
}: Props) {
  const [likes, setLikes] = useState(initialLikes);
  const [dislikes, setDislikes] = useState(initialDislikes);
  const [userVote, setUserVote] = useState(initialVote);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function vote(value: number) {
    const next = userVote === value ? 0 : value;
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/collections/${slug}/rating`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value: next }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Не удалось сохранить оценку");
      }
      setLikes(data.likes);
      setDislikes(data.dislikes);
      setUserVote(data.userVote);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сохранить оценку");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="collection-rating">
      <span className="rating-label">Оцените коллекцию:</span>
      <button
        type="button"
        className={`rating-btn${userVote === 1 ? " active-like" : ""}`}
        onClick={() => vote(1)}
        disabled={pending}
        aria-pressed={userVote === 1}
        title="Нравится"
      >
        <i className="bi bi-hand-thumbs-up" />
        {likes}
      </button>
      <button
        type="button"
        className={`rating-btn${userVote === -1 ? " active-dislike" : ""}`}
        onClick={() => vote(-1)}
        disabled={pending}
        aria-pressed={userVote === -1}
        title="Не нравится"
      >
        <i className="bi bi-hand-thumbs-down" />
        {dislikes}
      </button>
      {error && <span className="small text-danger">{error}</span>}
    </div>
  );
}
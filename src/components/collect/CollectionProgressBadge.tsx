"use client";

import { useSyncExternalStore } from "react";
import {
  countCollected,
  getMarksSnapshot,
  getServerMarksSnapshot,
  subscribeMarks,
  type TrackStatus,
} from "@/lib/marks";

interface Props {
  collectionId: string;
  loggedIn: boolean;
  initial: { status: TrackStatus; collected: number } | null;
  total: number;
}

export default function CollectionProgressBadge({
  collectionId,
  loggedIn,
  initial,
  total,
}: Props) {
  const localMarks = useSyncExternalStore(
    subscribeMarks,
    getMarksSnapshot,
    getServerMarksSnapshot
  );

  let progress = initial;
  if (!loggedIn) {
    const entry = localMarks[collectionId];
    progress = entry?.status
      ? { status: entry.status, collected: countCollected(entry.items) }
      : null;
  }

  if (!progress) return null;

  const completed = progress.status === "completed";
  return (
    <span
      className={`badge progress-badge${completed ? " progress-badge-completed" : ""}`}
    >
      <i className={`bi ${completed ? "bi-trophy" : "bi-collection"} me-1`} />
      {completed ? "Собрана" : "Собираю"} · {progress.collected}/{total}
    </span>
  );
}

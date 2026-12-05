"use client";

import Link from "next/link";
import { countCollected, TRACK_STATUSES } from "@/lib/marks";
import { useCollectionMarks } from "@/components/collect/MarksProvider";

export default function CollectionTracker({ total }: { total: number }) {
  const { loggedIn, status, marks, error, setTrackStatus } =
    useCollectionMarks();
  const collected = countCollected(marks);
  const hasData = status !== null || Object.keys(marks).length > 0;
  const percent = total > 0 ? Math.round((collected / total) * 100) : 0;

  return (
    <div className="collection-tracker mt-3">
      <div
        className="track-buttons"
        role="group"
        aria-label="Статус сбора коллекции"
      >
        <button
          type="button"
          className={`track-btn${status === "collecting" ? " active-collecting" : ""}`}
          onClick={() => setTrackStatus("collecting")}
          aria-pressed={status === "collecting"}
        >
          <i className={`bi ${TRACK_STATUSES.collecting.icon}`} />
          Собираю
        </button>
        <button
          type="button"
          className={`track-btn${status === null ? " active-none" : ""}`}
          onClick={() => setTrackStatus(null)}
          aria-pressed={status === null}
        >
          <i className="bi bi-x-circle" />
          Не собираю
        </button>
        <button
          type="button"
          className={`track-btn${status === "completed" ? " active-completed" : ""}`}
          onClick={() => setTrackStatus("completed")}
          aria-pressed={status === "completed"}
        >
          <i className={`bi ${TRACK_STATUSES.completed.icon}`} />
          Собрал
        </button>
      </div>

      {status && (
        <div className="collect-progress-wrap mt-2">
          <span className="collect-progress-label">
            Собрано{" "}
            <b>
              {collected}/{total}
            </b>
          </span>
          <div
            className="progress collect-progress"
            role="progressbar"
            aria-valuenow={collected}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-label={`Собрано ${collected} из ${total}`}
          >
            <div
              className="progress-bar"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      )}

      {!loggedIn && hasData && (
        <div className="collect-hint mt-2">
          <i className="bi bi-info-circle me-1" />
          Отметки хранятся только в этом браузере.{" "}
          <Link href="/login">Войдите</Link>, чтобы они сохранились в профиле
          и не потерялись.
        </div>
      )}

      {error && <div className="small text-danger mt-1">{error}</div>}
    </div>
  );
}

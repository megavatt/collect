"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  getMarksSnapshot,
  getServerMarksSnapshot,
  isTrackStatus,
  setLocalCollection,
  subscribeMarks,
  type ItemMark,
  type TrackStatus,
} from "@/lib/marks";

interface MarksContextValue {
  loggedIn: boolean;
  status: TrackStatus | null;
  marks: Record<string, ItemMark>;
  error: string | null;
  setTrackStatus: (next: TrackStatus | null) => void;
  toggleItemMark: (itemId: string, mark: ItemMark) => void;
}

const MarksContext = createContext<MarksContextValue | null>(null);

export function useCollectionMarks(): MarksContextValue {
  const ctx = useContext(MarksContext);
  if (!ctx) {
    throw new Error("useCollectionMarks must be used within MarksProvider");
  }
  return ctx;
}

const NO_MARKS: Record<string, ItemMark> = {};

interface Props {
  collectionId: string;
  slug: string;
  loggedIn: boolean;
  initialStatus: TrackStatus | null;
  initialMarks: Record<string, ItemMark>;
  children: ReactNode;
}

export default function MarksProvider({
  collectionId,
  slug,
  loggedIn,
  initialStatus,
  initialMarks,
  children,
}: Props) {
  const localMarks = useSyncExternalStore(
    subscribeMarks,
    getMarksSnapshot,
    getServerMarksSnapshot
  );
  const [serverStatus, setServerStatus] =
    useState<TrackStatus | null>(initialStatus);
  const [serverMarks, setServerMarks] =
    useState<Record<string, ItemMark>>(initialMarks);
  const [error, setError] = useState<string | null>(null);

  const localEntry = loggedIn ? undefined : localMarks[collectionId];
  const status = loggedIn ? serverStatus : localEntry?.status ?? null;
  const marks = loggedIn ? serverMarks : localEntry?.items ?? NO_MARKS;

  const persist = useCallback(
    async (
      url: string,
      body: { status: string },
      revert: () => void
    ): Promise<Record<string, unknown> | null> => {
      setError(null);
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => null);
          throw new Error(data?.error || "Не удалось сохранить");
        }
        return await res.json().catch(() => null);
      } catch (e) {
        revert();
        setError(e instanceof Error ? e.message : "Не удалось сохранить");
        return null;
      }
    },
    []
  );

  const setTrackStatus = useCallback(
    (next: TrackStatus | null) => {
      if (loggedIn) {
        const prev = serverStatus;
        setServerStatus(next);
        void persist(
          `/api/collections/${slug}/track`,
          { status: next ?? "none" },
          () => setServerStatus(prev)
        );
      } else {
        setLocalCollection(collectionId, {
          ...(next ? { status: next } : {}),
          items: marks,
        });
      }
    },
    [loggedIn, serverStatus, marks, slug, collectionId, persist]
  );

  const toggleItemMark = useCallback(
    (itemId: string, mark: ItemMark) => {
      const next = { ...marks };
      if (next[itemId] === mark) {
        delete next[itemId];
      } else {
        next[itemId] = mark;
      }
      if (loggedIn) {
        const prev = serverMarks;
        setServerMarks(next);
        void persist(
          `/api/items/${itemId}/mark`,
          { status: next[itemId] ?? "none" },
          () => setServerMarks(prev)
        ).then((data) => {
          // Сервер мог автоматически включить «Собираю» — заполняем пустой статус
          if (data && isTrackStatus(data.trackStatus)) {
            const trackStatus = data.trackStatus;
            setServerStatus((prevStatus) => prevStatus ?? trackStatus);
          }
        });
      } else {
        // «Ищу»/«Меняю» автоматически включают «Собираю», если статус ещё не выбран
        const nextStatus =
          !status && (next[itemId] === "want" || next[itemId] === "trade")
            ? "collecting"
            : status;
        setLocalCollection(collectionId, {
          ...(nextStatus ? { status: nextStatus } : {}),
          items: next,
        });
      }
    },
    [loggedIn, marks, serverMarks, status, collectionId, persist]
  );

  return (
    <MarksContext.Provider
      value={{
        loggedIn,
        status,
        marks,
        error,
        setTrackStatus,
        toggleItemMark,
      }}
    >
      {children}
    </MarksContext.Provider>
  );
}

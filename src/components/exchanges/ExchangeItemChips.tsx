"use client";

import { useState } from "react";
import type { ExchangeItemInfo } from "@/lib/exchanges";

// Без совпадений показываем первые предметы, чтобы карточка не была пустой
const PREVIEW_COUNT = 3;

export default function ExchangeItemChips({
  items,
  matchedIds = [],
  collapse = false,
}: {
  items: ExchangeItemInfo[];
  matchedIds?: string[];
  collapse?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const matchedSet = new Set(matchedIds);
  const matched = items.filter((it) => matchedSet.has(it.id));
  const rest = items.filter((it) => !matchedSet.has(it.id));
  const sorted = [...matched, ...rest];
  const collapsedCount =
    matched.length > 0 ? matched.length : Math.min(PREVIEW_COUNT, rest.length);
  const visible =
    collapse && !expanded ? sorted.slice(0, collapsedCount) : sorted;
  const hiddenCount = sorted.length - collapsedCount;

  return (
    <div className="exchange-items-list">
      {visible.map((it) => {
        const isMatch = matchedSet.has(it.id);
        return (
          <span
            key={it.id}
            className={`exchange-item-chip${isMatch ? " exchange-item-chip-matched" : ""}`}
            title={it.name}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={it.image} alt="" />
            <span className="exchange-item-name">{it.name}</span>
            {isMatch && (
              <i
                className="bi bi-check-circle-fill exchange-item-match-icon"
                title="Совпадает с вашими отметками"
              />
            )}
          </span>
        );
      })}
      {collapse && !expanded && hiddenCount > 0 && (
        <button
          type="button"
          className="exchange-items-more"
          onClick={() => setExpanded(true)}
        >
          + ещё {hiddenCount}
        </button>
      )}
      {collapse && expanded && hiddenCount > 0 && (
        <button
          type="button"
          className="exchange-items-more"
          onClick={() => setExpanded(false)}
        >
          Свернуть
        </button>
      )}
    </div>
  );
}
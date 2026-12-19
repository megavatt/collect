"use client";

import { useCollectionMarks } from "@/components/collect/MarksProvider";
import { itemsWord, peopleWord } from "@/lib/format";
import type { DemandItem } from "@/lib/exchanges";

const MAX_THUMBS = 6;

export default function DemandHint({ items }: { items: DemandItem[] }) {
  const { marks } = useCollectionMarks();
  const remaining = items.filter(
    (it) => marks[it.id]?.have && !marks[it.id]?.trade
  );
  if (remaining.length === 0) return null;

  const seekers = new Set(remaining.flatMap((it) => it.seekerIds)).size;
  const shown = remaining.slice(0, MAX_THUMBS);
  const rest = remaining.length - shown.length;

  return (
    <div className="alert exchange-alert demand-hint d-flex align-items-start gap-2 mt-4">
      <i className="bi bi-lightbulb mt-1" />
      <div>
        <div>
          Эти предметы ищут другие участники: {seekers} {peopleWord(seekers)}{" "}
          {seekers === 1 ? "ищет" : "ищут"} {remaining.length}{" "}
          {itemsWord(remaining.length)}, которые у вас отмечены «Есть». Если у
          вас есть лишние экземпляры — отметьте «Меняю», и вас найдут в подборе
          обменов.
        </div>
        <div className="demand-hint-thumbs">
          {shown.map((it) => (
            <span
              key={it.id}
              className="demand-hint-thumb"
              title={`${it.name} — ${it.seekerIds.length === 1 ? "ищет" : "ищут"} ${it.seekerIds.length} ${peopleWord(it.seekerIds.length)}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.image} alt={it.name} loading="lazy" />
              <span className="badge demand-hint-count">
                <i className="bi bi-person-fill" />
                {it.seekerIds.length}
              </span>
            </span>
          ))}
          {rest > 0 && <span className="demand-hint-more">+ ещё {rest}</span>}
        </div>
      </div>
    </div>
  );
}
"use client";

import { useEffect, useState } from "react";
import { ITEM_MARKS, ITEM_MARK_IDS } from "@/lib/marks";
import { ITEM_SIZES, srcSetFor } from "@/lib/image-variants";
import { useCollectionMarks } from "@/components/collect/MarksProvider";

export interface ItemView {
  id: string;
  name: string;
  description: string;
  image: string;
  isSecret: boolean;
  isRare: boolean;
}

interface Props {
  items: ItemView[];
  collectionTitle: string;
  chainName: string;
}

function MarkButtons({ itemId, large }: { itemId: string; large?: boolean }) {
  const { marks, toggleItemMark } = useCollectionMarks();
  return (
    <div
      className={`item-mark-row${large ? " item-mark-row-large" : ""}`}
      role="group"
      aria-label="Отметка предмета"
    >
      {ITEM_MARK_IDS.map((id) => (
        <button
          key={id}
          type="button"
          className={`mark-btn${marks[itemId] === id ? ` active-${id}` : ""}`}
          onClick={() => toggleItemMark(itemId, id)}
          aria-pressed={marks[itemId] === id}
          title={ITEM_MARKS[id].title}
        >
          <i className={`bi ${ITEM_MARKS[id].icon}`} />
          {ITEM_MARKS[id].label}
        </button>
      ))}
    </div>
  );
}

export default function ItemGrid({ items, collectionTitle, chainName }: Props) {
  const [active, setActive] = useState<ItemView | null>(null);

  const altFor = (it: ItemView) =>
    `${it.name} — коллекция «${collectionTitle}», ${chainName}`;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setActive(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    document.body.style.overflow = active ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [active]);

  return (
    <>
      <div className="row row-cols-2 row-cols-md-3 row-cols-lg-4 g-3 g-md-4">
        {items.map((it) => (
          <div className="col" key={it.id}>
            <div className="card item-card h-100">
              <button
                type="button"
                className="item-card-open"
                onClick={() => setActive(it)}
              >
                <div className="item-img-wrap">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={it.image}
                    srcSet={srcSetFor(it.image)}
                    sizes={ITEM_SIZES}
                    width={800}
                    height={800}
                    alt={altFor(it)}
                    loading="lazy"
                  />
                  {it.isSecret && (
                    <span className="badge secret-badge">Секретная</span>
                  )}
                  {it.isRare && (
                    <span
                      className="badge rare-badge"
                      title="Этот предмет ищут многие, а есть у немногих"
                    >
                      Редкий
                    </span>
                  )}
                </div>
                <div className="card-body">
                  <h3 className="h6 mb-1">{it.name}</h3>
                  <p className="item-desc small mb-0">{it.description}</p>
                </div>
              </button>
              <MarkButtons itemId={it.id} />
            </div>
          </div>
        ))}
      </div>

      {active && (
        <div
          className="item-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={active.name}
          onClick={() => setActive(null)}
        >
          <div className="item-modal card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="btn-close item-modal-close"
              aria-label="Закрыть"
              onClick={() => setActive(null)}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={active.image} alt={altFor(active)} />
            <div className="card-body">
              <h3 className="h5 d-flex align-items-center gap-2 flex-wrap">
                {active.name}
                {active.isSecret && (
                  <span className="badge secret-badge position-static">
                    Секретная
                  </span>
                )}
              </h3>
              <p className="mb-0 text-secondary">{active.description}</p>
              <MarkButtons itemId={active.id} large />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

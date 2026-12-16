"use client";

import { useEffect, useState } from "react";
import { ITEM_MARKS, ITEM_MARK_IDS } from "@/lib/marks";
import { useCollectionMarks } from "@/components/collect/MarksProvider";

export interface ItemView {
  id: string;
  name: string;
  description: string;
  image: string;
  imageBack: string | null;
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
  const flags = marks[itemId];
  return (
    <div
      className={`item-mark-row${large ? " item-mark-row-large" : ""}`}
      role="group"
      aria-label="Отметки предмета"
    >
      {ITEM_MARK_IDS.map((id) => (
        <button
          key={id}
          type="button"
          className={`mark-btn${flags?.[id] ? ` active-${id}` : ""}`}
          onClick={() => toggleItemMark(itemId, id)}
          aria-pressed={!!flags?.[id]}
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
  const [side, setSide] = useState<"front" | "back">("front");

  const altFor = (it: ItemView, back = false) =>
    `${it.name}${back ? " — оборотная сторона" : ""} — коллекция «${collectionTitle}», ${chainName}`;

  function openItem(it: ItemView) {
    setSide("front");
    setActive(it);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setActive(null);
      if (active?.imageBack) {
        if (e.key === "ArrowLeft") setSide("front");
        if (e.key === "ArrowRight") setSide("back");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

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
                onClick={() => openItem(it)}
              >
                <div className="item-img-wrap">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={it.image} alt={altFor(it)} loading="lazy" />
                  {it.imageBack && (
                    <span
                      className="badge sides-badge"
                      title="Двухсторонний предмет — есть оборотная сторона"
                    >
                      <i className="bi bi-arrow-repeat" />
                    </span>
                  )}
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
            <img
              src={
                side === "back" && active.imageBack
                  ? active.imageBack
                  : active.image
              }
              alt={altFor(active, side === "back")}
            />
            {active.imageBack && (
              <div
                className="item-side-switch"
                role="group"
                aria-label="Сторона предмета"
              >
                <button
                  type="button"
                  className={`item-side-btn${side === "front" ? " active" : ""}`}
                  onClick={() => setSide("front")}
                  aria-pressed={side === "front"}
                >
                  Лицевая
                </button>
                <button
                  type="button"
                  className={`item-side-btn${side === "back" ? " active" : ""}`}
                  onClick={() => setSide("back")}
                  aria-pressed={side === "back"}
                >
                  Оборотная
                </button>
              </div>
            )}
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
              <p className="small text-secondary mt-2 mb-0">
                Отметки независимы и могут сочетаться: «Есть» — предмет в
                вашей коллекции, «Меняю» — есть экземпляр на обмен (не
                обязательно для себя), «Ищу» — хотите получить.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

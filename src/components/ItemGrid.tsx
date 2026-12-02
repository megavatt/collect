"use client";

import { useEffect, useState } from "react";

export interface ItemView {
  id: string;
  name: string;
  description: string;
  image: string;
  isSecret: boolean;
}

interface Props {
  items: ItemView[];
  collectionTitle: string;
  chainName: string;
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
            <button
              type="button"
              className="card item-card h-100 w-100 text-start"
              onClick={() => setActive(it)}
            >
              <div className="item-img-wrap">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.image} alt={altFor(it)} loading="lazy" />
                {it.isSecret && (
                  <span className="badge secret-badge">Секретная</span>
                )}
              </div>
              <div className="card-body">
                <h3 className="h6 mb-1">{it.name}</h3>
                <p className="item-desc small mb-0">{it.description}</p>
              </div>
            </button>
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
            </div>
          </div>
        </div>
      )}
    </>
  );
}
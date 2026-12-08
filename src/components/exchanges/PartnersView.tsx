"use client";

import { useSyncExternalStore } from "react";
import type { ExchangePartner } from "@/lib/exchanges";
import {
  getExchangeViewSnapshot,
  getServerExchangeViewSnapshot,
  setExchangeView,
  subscribeExchangeView,
} from "@/lib/exchange-view";
import PartnerCard from "@/components/exchanges/PartnerCard";
import PartnerTable from "@/components/exchanges/PartnerTable";

export default function PartnersView({
  partners,
  collectionId,
  collectionTitle,
  canPropose,
}: {
  partners: ExchangePartner[];
  collectionId: string;
  collectionTitle: string;
  canPropose: boolean;
}) {
  const view = useSyncExternalStore(
    subscribeExchangeView,
    getExchangeViewSnapshot,
    getServerExchangeViewSnapshot
  );

  return (
    <>
      <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap mb-2">
        <div className="meta-line">
          Пользователи, которые ищут предметы коллекции «{collectionTitle}»:
        </div>
        <div
          className="btn-group btn-group-sm exchange-view-toggle"
          role="group"
          aria-label="Вид списка партнёров"
        >
          <button
            type="button"
            className={`btn ${view === "cards" ? "btn-accent" : "btn-outline-secondary"}`}
            onClick={() => setExchangeView("cards")}
            aria-pressed={view === "cards"}
          >
            <i className="bi bi-grid-3x3-gap me-1" />
            Карточки
          </button>
          <button
            type="button"
            className={`btn ${view === "table" ? "btn-accent" : "btn-outline-secondary"}`}
            onClick={() => setExchangeView("table")}
            aria-pressed={view === "table"}
          >
            <i className="bi bi-table me-1" />
            Таблица
          </button>
        </div>
      </div>
      {view === "cards" ? (
        <div className="partner-scroller">
          {partners.map((p) => (
            <PartnerCard
              key={p.user.id}
              partner={p}
              collectionId={collectionId}
              canPropose={canPropose}
            />
          ))}
        </div>
      ) : (
        <PartnerTable
          partners={partners}
          collectionId={collectionId}
          canPropose={canPropose}
        />
      )}
    </>
  );
}
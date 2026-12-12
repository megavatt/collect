"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import type { ExchangePartner } from "@/lib/exchanges";
import {
  getExchangeViewSnapshot,
  getServerExchangeViewSnapshot,
  setExchangeView,
  subscribeExchangeView,
} from "@/lib/exchange-view";
import { DELIVERY_SERVICES, DELIVERY_SERVICE_IDS } from "@/lib/delivery";
import PartnerCard from "@/components/exchanges/PartnerCard";
import PartnerTable from "@/components/exchanges/PartnerTable";

const NO_DELIVERY = "none";

export default function PartnersView({
  partners,
  collectionId,
  collectionSlug,
  collectionTitle,
  canPropose,
  myMarks,
}: {
  partners: ExchangePartner[];
  collectionId: string;
  collectionSlug: string;
  collectionTitle: string;
  canPropose: boolean;
  myMarks: { want: number; trade: number };
}) {
  const view = useSyncExternalStore(
    subscribeExchangeView,
    getExchangeViewSnapshot,
    getServerExchangeViewSnapshot
  );
  const [city, setCity] = useState("");
  const [services, setServices] = useState<string[]>([]);
  const [onlyMatches, setOnlyMatches] = useState(false);

  const cities = useMemo(
    () =>
      [...new Set(partners.map((p) => p.user.city))]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, "ru")),
    [partners]
  );

  const filtered = useMemo(
    () =>
      partners.filter((p) => {
        if (city && p.user.city !== city) return false;
        if (onlyMatches && p.match.give + p.match.get === 0) return false;
        if (services.length === 0) return true;
        return services.some((s) =>
          s === NO_DELIVERY
            ? p.user.deliveryServices.length === 0
            : p.user.deliveryServices.includes(s)
        );
      }),
    [partners, city, services, onlyMatches]
  );

  const filtersActive = city !== "" || services.length > 0 || onlyMatches;

  function toggleService(id: string) {
    setServices((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  }

  function resetFilters() {
    setCity("");
    setServices([]);
    setOnlyMatches(false);
  }

  const hasMyMarks = myMarks.want + myMarks.trade > 0;

  return (
    <>
      {!hasMyMarks && (
        <div className="alert exchange-alert d-flex align-items-start gap-2 mb-3">
          <i className="bi bi-info-circle mt-1" />
          <span>
            У вас нет отметок «Ищу»/«Меняю» по этой коллекции, поэтому
            совпадения с партнёрами не показываются. Отметьте предметы на{" "}
            <Link href={`/collections/${collectionSlug}`} className="alert-link">
              странице коллекции
            </Link>{" "}
            — и здесь появится, что вы можете отдать и получить.
          </span>
        </div>
      )}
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
      <div className="exchange-filters mb-3">
        <select
          className="form-select form-select-sm exchange-filter-city"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          aria-label="Фильтр по городу"
        >
          <option value="">Все города</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <div className="exchange-filter-delivery" role="group" aria-label="Фильтр по доставке">
          {DELIVERY_SERVICE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className={`btn btn-sm exchange-filter-chip${services.includes(id) ? " active" : ""}`}
              onClick={() => toggleService(id)}
              aria-pressed={services.includes(id)}
            >
              {DELIVERY_SERVICES[id]}
            </button>
          ))}
          <button
            type="button"
            className={`btn btn-sm exchange-filter-chip${services.includes(NO_DELIVERY) ? " active" : ""}`}
            onClick={() => toggleService(NO_DELIVERY)}
            aria-pressed={services.includes(NO_DELIVERY)}
          >
            Не указано
          </button>
          <button
            type="button"
            className={`btn btn-sm exchange-filter-chip${onlyMatches ? " active" : ""}`}
            onClick={() => setOnlyMatches((v) => !v)}
            aria-pressed={onlyMatches}
            disabled={!hasMyMarks}
            title={
              hasMyMarks
                ? "Показать только партнёров, с которыми есть совпадения"
                : "Сначала отметьте «Ищу»/«Меняю» в коллекции"
            }
          >
            <i className="bi bi-arrow-left-right me-1" />С совпадениями
          </button>
        </div>
        {filtersActive && (
          <button
            type="button"
            className="btn btn-sm btn-link exchange-filter-reset"
            onClick={resetFilters}
          >
            Сбросить
          </button>
        )}
      </div>
      {filtersActive && (
        <div className="meta-line mb-2">
          Показано {filtered.length} из {partners.length}
        </div>
      )}
      {filtered.length === 0 ? (
        <div className="card admin-card">
          <div className="card-body text-secondary">
            Никто не подходит под выбранные фильтры.{" "}
            <button
              type="button"
              className="btn btn-link btn-sm p-0 align-baseline"
              onClick={resetFilters}
            >
              Сбросить фильтры
            </button>
          </div>
        </div>
      ) : view === "cards" ? (
        <div className="partner-grid">
          {filtered.map((p) => (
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
          partners={filtered}
          collectionId={collectionId}
          canPropose={canPropose}
        />
      )}
    </>
  );
}
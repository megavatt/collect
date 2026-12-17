"use client";

import Link from "next/link";

export interface ReadinessState {
  contact: boolean;
  delivery: boolean;
  collection: boolean;
  trade: boolean;
}

function scrollToTarget(id: string, block: ScrollLogicalPosition) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block });
  el.focus({ preventScroll: true });
}

export default function ProfileReadiness({
  contact,
  delivery,
  collection,
  trade,
}: ReadinessState) {
  const items = [
    {
      done: contact,
      title: "Контакт для связи",
      hint: "Без контакта вы не видны в подборе и не можете предлагать обмен",
      action: (
        <button
          type="button"
          className="btn btn-outline-dark btn-sm readiness-action"
          onClick={() => scrollToTarget("contact", "center")}
        >
          Заполнить
        </button>
      ),
    },
    {
      done: delivery,
      title: "Доставка",
      hint: "Укажите, меняетесь ли доставкой и какими службами — по ним фильтруют партнёры из других городов",
      action: (
        <button
          type="button"
          className="btn btn-outline-dark btn-sm readiness-action"
          onClick={() => scrollToTarget("delivery", "center")}
        >
          Настроить
        </button>
      ),
    },
    {
      done: collection,
      title: "Коллекция для обмена",
      hint: "Нажмите „Собираю“ или „Собрал“ на странице коллекции — по ней подбираются партнёры",
      action: (
        <Link href="/" className="btn btn-outline-dark btn-sm readiness-action">
          В каталог
        </Link>
      ),
    },
    {
      done: trade,
      title: "Предметы на обмен",
      hint: "Отметьте „Ищу“ и „Меняю“: по „Ищу“ вас находят в подборе, „Меняю“ показывает, что вы готовы отдать",
      action: (
        <button
          type="button"
          className="btn btn-outline-dark btn-sm readiness-action"
          onClick={() => scrollToTarget("my-collections", "start")}
        >
          К моим коллекциям
        </button>
      ),
    },
  ];
  const doneCount = items.filter((i) => i.done).length;

  if (doneCount === items.length) {
    return (
      <div className="readiness-ready" role="status">
        <i className="bi bi-check-circle-fill" />
        Профиль готов к обмену
      </div>
    );
  }

  return (
    <div className="card admin-card readiness-card">
      <div className="card-body p-4">
        <div className="readiness-head">
          <h2 className="h5 mb-0">Готовность к обмену</h2>
          <span className="readiness-count">
            Заполнено: {doneCount} из {items.length}
          </span>
        </div>
        <div
          className="progress readiness-progress"
          role="progressbar"
          aria-valuenow={doneCount}
          aria-valuemin={0}
          aria-valuemax={items.length}
          aria-label={`Заполнено ${doneCount} из ${items.length}`}
        >
          <div
            className="progress-bar"
            style={{ width: `${(doneCount / items.length) * 100}%` }}
          />
        </div>
        <div className="readiness-list">
          {items.map((item) => (
            <div key={item.title} className="readiness-item">
              <i
                className={`bi readiness-item-icon ${
                  item.done
                    ? "bi-check-circle-fill readiness-done-icon"
                    : "bi-circle readiness-todo-icon"
                }`}
              />
              <div className="readiness-item-body">
                <div className="readiness-item-title">{item.title}</div>
                {!item.done && (
                  <div className="readiness-item-hint">{item.hint}</div>
                )}
              </div>
              {!item.done && item.action}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
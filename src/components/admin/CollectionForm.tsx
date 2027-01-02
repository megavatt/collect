"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CHAINS, CHAIN_IDS } from "@/lib/chains";
import { STATUSES, STATUS_IDS } from "@/lib/format";
import { transliterate } from "@/lib/slug";

interface ItemRow {
  key: string;
  id?: string;
  name: string;
  description: string;
  synonyms: string;
  image: string;
  imageBack: string;
  isSecret: boolean;
}

interface InitialData {
  id: string;
  title: string;
  slug: string;
  chain: string;
  description: string;
  coverImage: string;
  startDate: string;
  endDate: string;
  status: string;
  sourceUrl: string;
  itemTypes: string;
  items: {
    id: string;
    name: string;
    description: string;
    synonyms: string;
    image: string;
    imageBack: string;
    isSecret: boolean;
  }[];
}

let keyCounter = 0;
function newKey(): string {
  keyCounter += 1;
  return `row-${Date.now()}-${keyCounter}`;
}

function ImageField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setError("");
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.url) {
      onChange(data.url);
    } else {
      setError(data?.error ?? "Не удалось загрузить файл");
    }
    setBusy(false);
  }

  return (
    <div>
      <span className="form-label d-block">{label}</span>
      <div className="d-flex gap-2 align-items-start">
        {value && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="image-field-preview" src={value} alt="" />
        )}
        <div className="flex-grow-1">
          <div className="input-group">
            <input
              className="form-control"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="URL картинки или загрузите файл"
            />
            <label
              htmlFor={inputId}
              className={`btn btn-outline-dark mb-0 ${busy ? "disabled" : ""}`}
            >
              {busy ? (
                <span className="spinner-border spinner-border-sm" />
              ) : (
                <i className="bi bi-upload" />
              )}
            </label>
            <input
              id={inputId}
              type="file"
              accept="image/*"
              className="d-none"
              onChange={upload}
            />
          </div>
          {error && <div className="text-danger small mt-1">{error}</div>}
        </div>
      </div>
    </div>
  );
}

export default function CollectionForm({ initial }: { initial?: InitialData }) {
  const router = useRouter();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [chain, setChain] = useState(initial?.chain ?? "vkusno");
  const [status, setStatus] = useState(initial?.status ?? "active");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [coverImage, setCoverImage] = useState(initial?.coverImage ?? "");
  const [startDate, setStartDate] = useState(initial?.startDate ?? "");
  const [endDate, setEndDate] = useState(initial?.endDate ?? "");
  const [sourceUrl, setSourceUrl] = useState(initial?.sourceUrl ?? "");
  const [itemTypes, setItemTypes] = useState(initial?.itemTypes ?? "");
  const [items, setItems] = useState<ItemRow[]>(
    initial?.items.map((it) => ({ key: newKey(), ...it })) ?? []
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function updateItem(key: string, patch: Partial<ItemRow>) {
    setItems((rows) =>
      rows.map((r) => (r.key === key ? { ...r, ...patch } : r))
    );
  }

  function moveItem(index: number, dir: -1 | 1) {
    setItems((rows) => {
      const next = [...rows];
      const target = index + dir;
      if (target < 0 || target >= next.length) return rows;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!title.trim()) return setError("Укажите название коллекции");
    if (!slug.trim()) return setError("Укажите slug (адрес страницы)");
    if (!startDate) return setError("Укажите дату начала акции");
    if (items.some((it) => !it.name.trim())) {
      return setError("У каждого предмета должно быть название");
    }

    setBusy(true);
    const payload = {
      title,
      slug,
      chain,
      status,
      description,
      coverImage,
      startDate,
      endDate: endDate || null,
      sourceUrl: sourceUrl || null,
      itemTypes: itemTypes || null,
      items: items.map((it) => ({
        ...(it.id ? { id: it.id } : {}),
        name: it.name,
        description: it.description,
        synonyms: it.synonyms,
        image: it.image,
        imageBack: it.imageBack,
        isSecret: it.isSecret,
      })),
    };
    const res = await fetch(
      initial ? `/api/admin/collections/${initial.id}` : "/api/admin/collections",
      {
        method: initial ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    if (res.ok) {
      router.push("/admin");
      router.refresh();
    } else {
      const data = await res.json().catch(() => null);
      setError(data?.error ?? "Не удалось сохранить коллекцию");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="row g-3">
        <div className="col-md-8">
          <label className="form-label" htmlFor="cf-title">
            Название коллекции
          </label>
          <input
            id="cf-title"
            className="form-control"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) setSlug(transliterate(e.target.value));
            }}
            placeholder="Например: Союзмультфильм. 90 лет"
            required
          />
        </div>
        <div className="col-md-4">
          <label className="form-label" htmlFor="cf-slug">
            Slug (адрес страницы)
          </label>
          <input
            id="cf-slug"
            className="form-control"
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              setSlugTouched(true);
            }}
            placeholder="rostics-soyuzmultfilm"
            required
          />
        </div>
        <div className="col-md-4">
          <label className="form-label" htmlFor="cf-chain">
            Сеть
          </label>
          <select
            id="cf-chain"
            className="form-select"
            value={chain}
            onChange={(e) => setChain(e.target.value)}
          >
            {CHAIN_IDS.map((id) => (
              <option key={id} value={id}>
                {CHAINS[id].name}
              </option>
            ))}
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label" htmlFor="cf-status">
            Статус
          </label>
          <select
            id="cf-status"
            className="form-select"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            {STATUS_IDS.map((id) => (
              <option key={id} value={id}>
                {STATUSES[id].label}
              </option>
            ))}
          </select>
          <div className="form-text">
            Обновляется автоматически по датам: до начала — «Скоро», после
            окончания — «Завершена». Выбранная вручную «Завершена» сохраняется.
          </div>
        </div>
        <div className="col-md-2 col-6">
          <label className="form-label" htmlFor="cf-start">
            Начало
          </label>
          <input
            id="cf-start"
            type="date"
            className="form-control"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            required
          />
        </div>
        <div className="col-md-2 col-6">
          <label className="form-label" htmlFor="cf-end">
            Окончание
          </label>
          <input
            id="cf-end"
            type="date"
            className="form-control"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
        <div className="col-12">
          <label className="form-label" htmlFor="cf-desc">
            Описание
          </label>
          <textarea
            id="cf-desc"
            className="form-control"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Условия акции, особенности игрушек, состав комбо…"
          />
        </div>
        <div className="col-12">
          <label className="form-label" htmlFor="cf-item-types">
            Виды предметов (для заголовка страницы)
          </label>
          <input
            id="cf-item-types"
            className="form-control"
            value={itemTypes}
            onChange={(e) => setItemTypes(e.target.value)}
            placeholder="Например: браслеты и брелоки"
          />
          <div className="form-text">
            Подставляется в заголовок страницы: «Коллекция … — все N
            предметов: браслеты и брелоки, список и фото».
          </div>
        </div>
        <div className="col-md-8">
          <ImageField
            label="Обложка коллекции"
            value={coverImage}
            onChange={setCoverImage}
          />
        </div>
        <div className="col-md-4">
          <label className="form-label" htmlFor="cf-source">
            Ссылка на источник
          </label>
          <input
            id="cf-source"
            className="form-control"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://…"
          />
        </div>
      </div>

      <hr className="my-4" />

      <div className="d-flex justify-content-between align-items-center mb-3">
        <h3 className="h6 mb-0">
          Предметы коллекции{" "}
          <span className="text-secondary fw-normal">({items.length})</span>
        </h3>
        <button
          type="button"
          className="btn btn-sm btn-outline-dark"
          onClick={() =>
            setItems((rows) => [
              ...rows,
              {
                key: newKey(),
                name: "",
                description: "",
                synonyms: "",
                image: "",
                imageBack: "",
                isSecret: false,
              },
            ])
          }
        >
          <i className="bi bi-plus-lg me-1" />
          Добавить предмет
        </button>
      </div>

      <div className="d-flex flex-column gap-3">
        {items.map((it, index) => (
          <div className="item-editor-row" key={it.key}>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="badge text-bg-light">#{index + 1}</span>
              <div className="d-flex gap-1">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => moveItem(index, -1)}
                  disabled={index === 0}
                  aria-label="Вверх"
                >
                  <i className="bi bi-arrow-up" />
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => moveItem(index, 1)}
                  disabled={index === items.length - 1}
                  aria-label="Вниз"
                >
                  <i className="bi bi-arrow-down" />
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger"
                  onClick={() =>
                    setItems((rows) => rows.filter((r) => r.key !== it.key))
                  }
                  aria-label="Удалить предмет"
                >
                  <i className="bi bi-trash" />
                </button>
              </div>
            </div>
            <div className="row g-2">
              <div className="col-md-4">
                <input
                  className="form-control"
                  value={it.name}
                  onChange={(e) => updateItem(it.key, { name: e.target.value })}
                  placeholder="Название предмета"
                />
                <div className="form-check mt-2">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id={`secret-${it.key}`}
                    checked={it.isSecret}
                    onChange={(e) =>
                      updateItem(it.key, { isSecret: e.target.checked })
                    }
                  />
                  <label
                    className="form-check-label small"
                    htmlFor={`secret-${it.key}`}
                  >
                    Секретный предмет
                  </label>
                </div>
              </div>
              <div className="col-md-4">
                <textarea
                  className="form-control"
                  rows={2}
                  value={it.description}
                  onChange={(e) =>
                    updateItem(it.key, { description: e.target.value })
                  }
                  placeholder="Краткое описание"
                />
                <input
                  className="form-control mt-2"
                  value={it.synonyms}
                  onChange={(e) =>
                    updateItem(it.key, { synonyms: e.target.value })
                  }
                  placeholder="Синонимы через запятую (необязательно)"
                  title="Народные названия предмета — показываются на странице предмета и участвуют в поиске"
                />
              </div>
              <div className="col-md-4">
                <ImageField
                  label="Картинка (лицевая сторона)"
                  value={it.image}
                  onChange={(v) => updateItem(it.key, { image: v })}
                />
                <div className="mt-2">
                  <ImageField
                    label="Оборотная сторона (необязательно)"
                    value={it.imageBack}
                    onChange={(v) => updateItem(it.key, { imageBack: v })}
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <p className="text-secondary small mb-0">
            Предметов пока нет. Добавьте их кнопкой выше — без картинок
            подставятся плейсхолдеры.
          </p>
        )}
      </div>

      {error && <div className="alert alert-danger mt-4 mb-0">{error}</div>}

      <div className="d-flex gap-2 mt-4">
        <button type="submit" className="btn btn-dark" disabled={busy}>
          {busy ? "Сохраняем…" : initial ? "Сохранить изменения" : "Создать коллекцию"}
        </button>
        <Link href="/admin" className="btn btn-outline-secondary">
          Отмена
        </Link>
      </div>
    </form>
  );
}
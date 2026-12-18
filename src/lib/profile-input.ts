import { isDeliveryServiceId } from "@/lib/delivery";

export interface OnboardingInput {
  nickname: string;
  city: string;
}

export interface ProfileInput extends OnboardingInput {
  delivery: boolean;
  deliveryServices: string[];
  contact: string;
  publicProfile: boolean;
}

type ParseResult<T> = { ok: true; data: T } | { ok: false; error: string };

const NICKNAME_RE = /^[A-Za-zА-Яа-яЁё0-9_.-]+$/;

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function parseNickname(value: unknown): ParseResult<string> {
  const nickname = str(value);
  if (nickname.length < 3 || nickname.length > 30) {
    return { ok: false, error: "Никнейм — от 3 до 30 символов" };
  }
  if (!NICKNAME_RE.test(nickname)) {
    return {
      ok: false,
      error: "Никнейм: только буквы, цифры, дефис, подчёркивание и точка",
    };
  }
  return { ok: true, data: nickname };
}

function parseCity(value: unknown): ParseResult<string> {
  const city = str(value);
  if (!city) return { ok: false, error: "Укажите город" };
  if (city.length > 60) {
    return { ok: false, error: "Название города слишком длинное" };
  }
  return { ok: true, data: city };
}

export function parseOnboardingBody(body: unknown): ParseResult<OnboardingInput> {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "Некорректный запрос" };
  }
  const b = body as Record<string, unknown>;
  const nickname = parseNickname(b.nickname);
  if (!nickname.ok) return nickname;
  const city = parseCity(b.city);
  if (!city.ok) return city;
  return { ok: true, data: { nickname: nickname.data, city: city.data } };
}

export function parseProfileBody(body: unknown): ParseResult<ProfileInput> {
  const base = parseOnboardingBody(body);
  if (!base.ok) return base;
  const b = body as Record<string, unknown>;

  const delivery = b.delivery === true;
  const services: string[] = [];
  if (Array.isArray(b.deliveryServices)) {
    for (const raw of b.deliveryServices) {
      const id = str(raw);
      if (!isDeliveryServiceId(id)) {
        return { ok: false, error: "Неизвестная служба доставки" };
      }
      if (!services.includes(id)) services.push(id);
    }
  }
  if (delivery && services.length === 0) {
    return { ok: false, error: "Выберите хотя бы одну службу доставки" };
  }

  const contact = str(b.contact);
  if (contact.length > 500) {
    return { ok: false, error: "Контакт — не длиннее 500 символов" };
  }

  return {
    ok: true,
    data: {
      ...base.data,
      delivery,
      deliveryServices: delivery ? services : [],
      contact,
      publicProfile: b.publicProfile === true,
    },
  };
}
export const STATUSES = {
  active: { label: "Идёт сейчас", badgeClass: "badge-status-active" },
  upcoming: { label: "Скоро", badgeClass: "badge-status-upcoming" },
  ended: { label: "Завершена", badgeClass: "badge-status-ended" },
} as const;

export type StatusId = keyof typeof STATUSES;

export const STATUS_IDS = Object.keys(STATUSES) as StatusId[];

export function isStatusId(value: string): value is StatusId {
  return STATUS_IDS.includes(value as StatusId);
}

export function statusLabel(value: string): string {
  return isStatusId(value) ? STATUSES[value].label : value;
}

const dateFmt = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function formatDate(value: Date | string): string {
  return dateFmt.format(new Date(value));
}

export function formatDateRange(
  start: Date | string,
  end: Date | string | null
): string {
  return end
    ? `${formatDate(start)} — ${formatDate(end)}`
    : `с ${formatDate(start)}`;
}

export function statusWeight(status: string): number {
  if (status === "active") return 0;
  if (status === "upcoming") return 1;
  return 2;
}

export function itemsWord(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "предмет";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "предмета";
  return "предметов";
}
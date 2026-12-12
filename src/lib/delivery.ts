export const DELIVERY_SERVICES = {
  pochta: "Почта России",
  ozon: "Ozon",
  cdek: "СДЭК",
  yandex: "Яндекс Доставка",
} as const;

export type DeliveryServiceId = keyof typeof DELIVERY_SERVICES;

export const DELIVERY_SERVICE_ICONS: Record<DeliveryServiceId, string> = {
  pochta: "/img/delivery/pochta.png",
  ozon: "/img/delivery/ozon.svg",
  cdek: "/img/delivery/cdek.svg",
  yandex: "/img/delivery/yandex.png",
};

export const DELIVERY_SERVICE_IDS = Object.keys(
  DELIVERY_SERVICES
) as DeliveryServiceId[];

export function isDeliveryServiceId(value: string): value is DeliveryServiceId {
  return DELIVERY_SERVICE_IDS.includes(value as DeliveryServiceId);
}

export function parseDeliveryServices(value: string | null): string[] {
  if (!value) return [];
  return value.split(",").filter(isDeliveryServiceId);
}

export function deliveryServiceLabels(ids: string[]): string {
  return ids
    .filter(isDeliveryServiceId)
    .map((id) => DELIVERY_SERVICES[id])
    .join(", ");
}

export function deliveryLabels(value: string | null): string {
  return deliveryServiceLabels(parseDeliveryServices(value));
}
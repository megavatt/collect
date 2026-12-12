import {
  DELIVERY_SERVICES,
  DELIVERY_SERVICE_ICONS,
  isDeliveryServiceId,
} from "@/lib/delivery";

export default function DeliveryIcons({ services }: { services: string[] }) {
  const ids = services.filter(isDeliveryServiceId);
  if (ids.length === 0) {
    return <span className="text-secondary">Не указано</span>;
  }
  const labels = ids.map((id) => DELIVERY_SERVICES[id]).join(", ");
  return (
    <span className="delivery-icons" role="img" aria-label={`Меняется через: ${labels}`}>
      {ids.map((id) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={id}
          className="delivery-icon"
          src={DELIVERY_SERVICE_ICONS[id]}
          alt=""
          title={DELIVERY_SERVICES[id]}
        />
      ))}
    </span>
  );
}
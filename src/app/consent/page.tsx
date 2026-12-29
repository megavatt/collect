import type { Metadata } from "next";
import LegalDocument from "@/components/LegalDocument";

export const metadata: Metadata = {
  title: "Согласие на обработку персональных данных — Собирушка",
  description:
    "Согласие на обработку персональных данных сайта sobirushka.ru: цели, состав данных, действия, срок и порядок отзыва.",
  alternates: { canonical: "/consent" },
};

export default function ConsentPage() {
  return <LegalDocument doc="consent" />;
}

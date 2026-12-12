import type { Metadata } from "next";
import LegalDocument from "@/components/LegalDocument";

export const metadata: Metadata = {
  title: "Правила сайта — Собирушка",
  description:
    "Правила обмена на сайте sobirushka.ru: как предложить обмен, способы доставки, состояние предметов, отзывы и спорные ситуации.",
  alternates: { canonical: "/rules" },
};

export default function RulesPage() {
  return <LegalDocument doc="rules" />;
}
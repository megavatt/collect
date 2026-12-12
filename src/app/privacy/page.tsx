import type { Metadata } from "next";
import LegalDocument from "@/components/LegalDocument";

export const metadata: Metadata = {
  title: "Политика обработки персональных данных — Собирушка",
  description:
    "Политика обработки персональных данных сайта sobirushka.ru: какие данные собираются, как хранятся, кому передаются и какие права есть у пользователя.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return <LegalDocument doc="privacy" />;
}
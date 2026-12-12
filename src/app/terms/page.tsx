import type { Metadata } from "next";
import LegalDocument from "@/components/LegalDocument";

export const metadata: Metadata = {
  title: "Пользовательское соглашение — Собирушка",
  description:
    "Пользовательское соглашение сайта sobirushka.ru: регистрация через ВКонтакте и Telegram, обмены между пользователями, ответственность сторон.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return <LegalDocument doc="terms" />;
}
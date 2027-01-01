import Link from "next/link";

export default function LoginConsentNote() {
  return (
    <p className="text-secondary small text-center mt-3 mb-0">
      Нажимая кнопку входа, вы принимаете{" "}
      <Link href="/terms">Пользовательское соглашение</Link> и подтверждаете,
      что ознакомлены с{" "}
      <Link href="/privacy">Политикой обработки персональных данных</Link>.
    </p>
  );
}

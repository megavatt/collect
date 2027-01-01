// Удаление аккаунта по запросу субъекта (письмо на admin@sobirushka.ru):
// тот же механизм, что кнопка в кабинете, акт и журнал формируются автоматически.
// Перед удалением делает копию prisma/dev.db (правило работы с базой).
// Запуск: npx tsx --env-file=.env scripts/delete-account.mts <никнейм|id> [причина]
import { copyFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const key = process.argv[2];
if (!key) {
  console.error("Укажите никнейм или id пользователя");
  process.exit(1);
}

const { prisma } = await import("../src/lib/prisma");
const { deleteAccount } = await import("../src/lib/account-delete");

const user = await prisma.user.findFirst({
  where: { OR: [{ id: key }, { nickname: key }] },
});
if (!user) {
  console.error("Пользователь не найден:", key);
  process.exit(1);
}
if (user.isAdmin) {
  console.error("Админский аккаунт скриптом не удаляется");
  process.exit(1);
}

const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
copyFileSync(
  resolve(root, "prisma", "dev.db"),
  resolve(root, "prisma", `dev.db.backup-${stamp}-delete`)
);

const reason =
  process.argv[3] ??
  "Запрос на удаление письмом на admin@sobirushka.ru — отзыв согласия (ч. 5 ст. 21 Федерального закона № 152-ФЗ)";
await deleteAccount(user.id, reason);
console.log(
  `Удалён: ${user.nickname ?? user.id}. Акт и журнал — в pdn-acts/, копия базы — dev.db.backup-${stamp}-delete`
);
await prisma.$disconnect();
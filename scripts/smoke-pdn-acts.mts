// Смоук-тест подтверждения уничтожения ПДн (приказ РКН № 179):
// акт + журнал при удалении аккаунта (копия prisma/dev.db, акты в scratch-каталоге).
// Запуск: npx tsx --env-file=.env scripts/smoke-pdn-acts.mts
import assert from "node:assert/strict";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-pdn-acts.db");
const actsScratch = resolve(root, "prisma", "smoke-pdn-acts-dir");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-pdn-acts.db";
process.env.PDN_ACTS_DIR = actsScratch;

const { prisma } = await import("../src/lib/prisma");
const { deleteAccount } = await import("../src/lib/account-delete");

const stamp = Date.now();
const avatarName = `avatar-smoke-acts-${stamp}.webp`;
const avatarPath = resolve(root, "uploads", avatarName);

try {
  mkdirSync(resolve(root, "uploads"), { recursive: true });
  writeFileSync(avatarPath, "smoke");

  const user = await prisma.user.create({
    data: {
      provider: "smoke",
      providerId: `acts-${stamp}`,
      nickname: `smoke-acts-${stamp}`,
      city: "Москва",
      avatar: `/api/uploads/${avatarName}`,
    },
  });

  await deleteAccount(user.id);

  assert.equal(await prisma.user.findUnique({ where: { id: user.id } }), null);
  assert.ok(!existsSync(avatarPath), "аватар удалён");

  const files = readdirSync(actsScratch);
  const actFile = files.find((f) => f.startsWith("akt-") && f.endsWith(".md"));
  assert.ok(actFile, "акт создан");
  const act = readFileSync(resolve(actsScratch, actFile), "utf8");
  for (const fragment of [
    "Сарханов Юрий Николаевич",
    "Свердловская область",
    `«${user.nickname}»`,
    user.id,
    user.providerId,
    "Категории уничтоженных данных",
    "Информационная система",
    "Способ уничтожения",
    "Причина уничтожения",
    "Дата уничтожения",
    "ч. 5 ст. 21",
    "Подпись оператора",
  ]) {
    assert.ok(act.includes(fragment), `акт содержит: ${fragment}`);
  }

  const journalPath = resolve(actsScratch, "journal.jsonl");
  const lines = readFileSync(journalPath, "utf8").trim().split("\n");
  assert.equal(lines.length, 1);
  const entry = JSON.parse(lines[0]);
  assert.equal(entry.subject.userId, user.id);
  assert.equal(entry.subject.nickname, user.nickname);
  assert.equal(entry.subject.vkId, user.providerId);
  assert.ok(entry.categories && entry.system && entry.reason && entry.date);

  // удаление по письму: своя причина попадает в акт и журнал
  const user2 = await prisma.user.create({
    data: { provider: "smoke", providerId: `acts-mail-${stamp}` },
  });
  const mailReason = `Запрос на удаление письмом на admin@sobirushka.ru от 01.01.2027`;
  await deleteAccount(user2.id, mailReason);
  const files2 = readdirSync(actsScratch).filter((f) => f.startsWith("akt-"));
  assert.equal(files2.length, 2, "второй акт создан");
  const act2 = readFileSync(
    resolve(actsScratch, files2.find((f) => f.includes(user2.id))!),
    "utf8"
  );
  assert.ok(act2.includes(mailReason), "причина из письма в акте");
  assert.ok(act2.includes("(не указан)"), "никнейм не указан — так и записано");
  const lines2 = readFileSync(journalPath, "utf8").trim().split("\n");
  assert.equal(lines2.length, 2);
  assert.equal(JSON.parse(lines2[1]).reason, mailReason);

  // повторное удаление несуществующего — без ошибок и без новых актов
  await deleteAccount(user.id);
  assert.equal(
    readdirSync(actsScratch).filter((f) => f.startsWith("akt-")).length,
    2
  );

  console.log(
    "SMOKE OK: акт и журнал по приказу №179 создаются при удалении, реквизиты на месте, причина передаётся"
  );
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
  rmSync(actsScratch, { recursive: true, force: true });
  rmSync(avatarPath, { force: true });
}
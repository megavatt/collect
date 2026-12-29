// Ротация резервных копий: удаляет копии старше 30 дней (обещание в политике, §9).
// Запуск: node scripts/rotate-backups.mjs [--dry]
// На сервере вызывается ежедневным cron пользователя collect.
import { readdirSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const dry = process.argv.includes("--dry");
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const cutoff = Date.now() - MAX_AGE_MS;

const targets = [
  { dir: join(root, "prisma"), re: /^dev\.db\.(backup|bak)-/ },
  { dir: root, re: /^uploads\.backup-/ },
];

let removed = 0;
let kept = 0;
for (const { dir, re } of targets) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    continue;
  }
  for (const name of entries) {
    if (!re.test(name)) continue;
    const full = join(dir, name);
    const { mtimeMs } = statSync(full);
    if (mtimeMs >= cutoff) {
      kept++;
      continue;
    }
    console.log(`${dry ? "[dry] удалил бы" : "удаляю"}: ${full}`);
    if (!dry) rmSync(full, { recursive: true, force: true });
    removed++;
  }
}
console.log(
  `rotate-backups: ${dry ? "[dry] " : ""}удалено ${removed}, оставлено ${kept} (срок хранения 30 дней)`
);

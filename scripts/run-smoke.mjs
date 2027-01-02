// Запуск всех смоук-тестов подряд: npm run smoke
// Каждый скрипт работает на своей копии prisma/dev.db (данные не трогаются).
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const tsxCli = createRequire(import.meta.url).resolve("tsx/cli");
const scriptsDir = resolve(root, "scripts");
const files = readdirSync(scriptsDir)
  .filter((f) => /^smoke-.*\.mts$/.test(f))
  .sort();

// smoke-seo ходит HTTP на запущенный сервер (npm run dev / npm start);
// без сервера пропускаем, а не валим прогон
const SERVER_SCRIPTS = new Set(["smoke-seo.mts", "smoke-item-pages.mts"]);
let serverUp = false;
try {
  await fetch("http://localhost:3000/", { signal: AbortSignal.timeout(1500) });
  serverUp = true;
} catch {
  serverUp = false;
}

const failed = [];
const skipped = [];
for (const f of files) {
  if (SERVER_SCRIPTS.has(f) && !serverUp) {
    console.log(`\n=== ${f} — SKIP (нужен запущенный сервер на localhost:3000)`);
    skipped.push(f);
    continue;
  }
  console.log(`\n=== ${f}`);
  const r = spawnSync(
    process.execPath,
    [tsxCli, "--env-file=.env", `scripts/${f}`],
    { cwd: root, stdio: "inherit" }
  );
  if (r.status !== 0) failed.push(f);
}

const ran = files.length - skipped.length;
console.log(
  `\nИтог: ${ran - failed.length}/${ran} успешно` +
    (skipped.length > 0 ? `, пропущено ${skipped.length} (${skipped.join(", ")})` : "")
);
if (failed.length > 0) {
  console.log("Упали: " + failed.join(", "));
  process.exit(1);
}

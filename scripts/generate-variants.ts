import fs from "fs/promises";
import path from "path";
import { generateVariants } from "../src/lib/image";

const UPLOADS_DIR = path.join(process.cwd(), "uploads");

async function exists(p: string): Promise<boolean> {
  return fs
    .stat(p)
    .then(() => true)
    .catch(() => false);
}

async function main() {
  const files = (await fs.readdir(UPLOADS_DIR)).filter(
    (f) =>
      f.endsWith(".webp") &&
      !/-(400|800)\.webp$/.test(f) &&
      !f.startsWith("avatar-")
  );

  let created = 0;
  let already = 0;
  let failed = 0;

  for (const file of files) {
    const stem = path.basename(file, ".webp");
    try {
      const input = await fs.readFile(path.join(UPLOADS_DIR, file));
      for (const variant of await generateVariants(input)) {
        const target = path.join(UPLOADS_DIR, `${stem}-${variant.width}.webp`);
        if (await exists(target)) {
          already++;
          continue;
        }
        await fs.writeFile(target, variant.buffer);
        created++;
      }
    } catch {
      console.log(`ОШИБКА обработки: ${file}`);
      failed++;
    }
  }

  console.log(
    `Итог: файлов обработано ${files.length}, вариантов создано ${created}, уже существовало ${already}, ошибок ${failed}`
  );
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
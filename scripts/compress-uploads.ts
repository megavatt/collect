import fs from "fs/promises";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { compressToWebp } from "../src/lib/image";

const prisma = new PrismaClient();

const UPLOADS_DIR = path.join(process.cwd(), "uploads");
const DB_PATH = path.join(process.cwd(), "prisma", "dev.db");
const RASTER_EXT = new Set([".png", ".jpg", ".jpeg", ".webp", ".avif"]);

function kb(bytes: number): string {
  return (bytes / 1024).toFixed(1);
}

async function backupDb(): Promise<string> {
  const stamp = new Date()
    .toISOString()
    .slice(0, 16)
    .replace(/[-:T]/g, "");
  const backup = `${DB_PATH}.bak-${stamp}`;
  await fs.copyFile(DB_PATH, backup, fs.constants.COPYFILE_EXCL);
  return backup;
}

async function main() {
  const backup = await backupDb();
  console.log(`Бэкап базы: ${backup}`);

  const files = (await fs.readdir(UPLOADS_DIR)).filter((f) =>
    RASTER_EXT.has(path.extname(f).toLowerCase())
  );

  let converted = 0;
  let skipped = 0;
  let failed = 0;
  let bytesBefore = 0;
  let bytesAfter = 0;

  for (const file of files) {
    const src = path.join(UPLOADS_DIR, file);
    const original = await fs.readFile(src);
    if (original.length === 0) {
      console.log(`пропуск (пустой файл): ${file}`);
      skipped++;
      continue;
    }

    let compressed: Buffer;
    try {
      compressed = await compressToWebp(original);
    } catch {
      console.log(`ОШИБКА обработки: ${file}`);
      failed++;
      continue;
    }

    if (compressed.length >= original.length) {
      skipped++;
      continue;
    }

    const newName = `${path.basename(file, path.extname(file))}.webp`;
    const target = path.join(UPLOADS_DIR, newName);

    if (newName === file) {
      await fs.writeFile(target, compressed);
      console.log(
        `${file}: ${kb(original.length)} -> ${kb(compressed.length)} КБ (формат уже webp)`
      );
    } else {
      const targetExists = await fs
        .stat(target)
        .then(() => true)
        .catch(() => false);
      if (targetExists) {
        console.log(`пропуск (целевой файл уже существует): ${newName}`);
        skipped++;
        continue;
      }
      await fs.writeFile(target, compressed);
      const oldUrl = `/api/uploads/${file}`;
      const newUrl = `/api/uploads/${newName}`;
      const [items, collections] = await Promise.all([
        prisma.item.updateMany({
          where: { image: oldUrl },
          data: { image: newUrl },
        }),
        prisma.collection.updateMany({
          where: { coverImage: oldUrl },
          data: { coverImage: newUrl },
        }),
      ]);
      await fs.unlink(src);
      console.log(
        `${file} -> ${newName}: ${kb(original.length)} -> ${kb(compressed.length)} КБ, ссылок обновлено: ${items.count + collections.count}`
      );
    }

    converted++;
    bytesBefore += original.length;
    bytesAfter += compressed.length;
  }

  console.log(
    `\nИтог: сжато ${converted}, пропущено ${skipped}, ошибок ${failed}. ` +
      `Размер: ${kb(bytesBefore)} -> ${kb(bytesAfter)} КБ ` +
      `(-${kb(bytesBefore - bytesAfter)} КБ)`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

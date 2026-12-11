import { randomUUID } from "crypto";
import fs from "fs/promises";
import path from "path";
import { isAdmin } from "@/lib/auth";
import { compressToWebp, generateVariants } from "@/lib/image";

const MAX_SIZE = 15 * 1024 * 1024;

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/svg+xml": "svg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

const COMPRESSIBLE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

export async function POST(req: Request) {
  if (!(await isAdmin())) {
    return Response.json({ error: "Требуется вход" }, { status: 401 });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "Файл не передан" }, { status: 400 });
  }
  const ext = EXT_BY_TYPE[file.type];
  if (!ext) {
    return Response.json(
      { error: "Поддерживаются JPG, PNG, SVG, WebP, GIF, AVIF" },
      { status: 400 }
    );
  }
  if (file.size > MAX_SIZE) {
    return Response.json({ error: "Файл больше 15 МБ" }, { status: 400 });
  }

  const dir = path.join(process.cwd(), "uploads");
  await fs.mkdir(dir, { recursive: true });
  const input = Buffer.from(await file.arrayBuffer());

  if (COMPRESSIBLE_TYPES.has(file.type)) {
    let compressed: Buffer;
    try {
      compressed = await compressToWebp(input);
    } catch {
      return Response.json(
        { error: "Не удалось обработать изображение" },
        { status: 400 }
      );
    }
    const stem = `${Date.now()}-${randomUUID().slice(0, 8)}`;
    await fs.writeFile(path.join(dir, `${stem}.webp`), compressed);
    for (const variant of await generateVariants(compressed)) {
      await fs.writeFile(
        path.join(dir, `${stem}-${variant.width}.webp`),
        variant.buffer
      );
    }
    return Response.json({ url: `/api/uploads/${stem}.webp` });
  }

  const name = `${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
  await fs.writeFile(path.join(dir, name), input);
  return Response.json({ url: `/api/uploads/${name}` });
}

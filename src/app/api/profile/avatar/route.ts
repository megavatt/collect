import { randomUUID } from "crypto";
import fs from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { compressToWebp } from "@/lib/image";

const MAX_SIZE = 5 * 1024 * 1024;
const AVATAR_DIMENSION = 512;

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Требуется вход" }, { status: 401 });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "Файл не передан" }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    return Response.json(
      { error: "Поддерживаются JPG, PNG, WebP, AVIF, GIF" },
      { status: 400 }
    );
  }
  if (file.size > MAX_SIZE) {
    return Response.json({ error: "Аватар больше 5 МБ" }, { status: 400 });
  }

  let compressed: Buffer;
  try {
    compressed = await compressToWebp(
      Buffer.from(await file.arrayBuffer()),
      AVATAR_DIMENSION
    );
  } catch {
    return Response.json(
      { error: "Не удалось обработать изображение" },
      { status: 400 }
    );
  }

  const dir = path.join(process.cwd(), "uploads");
  await fs.mkdir(dir, { recursive: true });
  const name = `avatar-${Date.now()}-${randomUUID().slice(0, 8)}.webp`;
  await fs.writeFile(path.join(dir, name), compressed);

  const oldName = user.avatar?.split("/").pop();
  if (oldName && /^avatar-[A-Za-z0-9.-]+$/.test(oldName)) {
    await fs.unlink(path.join(dir, oldName)).catch(() => {});
  }

  const url = `/api/uploads/${name}`;
  await prisma.user.update({ where: { id: user.id }, data: { avatar: url } });
  return Response.json({ url });
}
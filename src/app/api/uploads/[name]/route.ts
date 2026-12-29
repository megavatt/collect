import fs from "fs/promises";
import path from "path";
import { getSessionUser } from "@/lib/auth";

const TYPE_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  svg: "image/svg+xml",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  const { name } = await params;
  if (!/^[A-Za-z0-9._-]+$/.test(name) || name.includes("..")) {
    return new Response("Not found", { status: 404 });
  }

  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const contentType = TYPE_BY_EXT[ext];
  if (!contentType) {
    return new Response("Not found", { status: 404 });
  }

  // аватары — персональные данные: отдаём только вошедшим
  const isAvatar = name.startsWith("avatar-");
  if (isAvatar && !(await getSessionUser())) {
    return new Response("Not found", { status: 404 });
  }

  let buf: Buffer;
  let isFallback = false;
  try {
    buf = await fs.readFile(path.join(process.cwd(), "uploads", name));
  } catch {
    // варианта может не быть (маленький оригинал или до прогона бэкфилла) — отдаём оригинал
    const base = /^(.+)-(400|800)\.webp$/.exec(name)?.[1];
    if (!base) return new Response("Not found", { status: 404 });
    try {
      buf = await fs.readFile(path.join(process.cwd(), "uploads", `${base}.webp`));
      isFallback = true;
    } catch {
      return new Response("Not found", { status: 404 });
    }
  }

  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": contentType,
      // фолбэк кэшируем ненадолго: после бэкфилла по этому URL появится настоящий вариант
      "Cache-Control": isFallback
        ? "public, max-age=300"
        : isAvatar
          ? "private, max-age=31536000, immutable"
          : "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}
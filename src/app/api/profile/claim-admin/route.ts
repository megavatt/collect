import { prisma } from "@/lib/prisma";
import { adminPassword, getSessionUser } from "@/lib/auth";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Требуется вход" }, { status: 401 });
  }
  if (user.isAdmin) {
    return Response.json({ ok: true });
  }

  const body = await req.json().catch(() => null);
  const password =
    typeof body === "object" && body !== null && "password" in body
      ? String((body as { password: unknown }).password ?? "")
      : "";
  if (!password || password !== adminPassword()) {
    return Response.json({ error: "Неверный пароль" }, { status: 401 });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { isAdmin: true },
  });
  return Response.json({ ok: true });
}
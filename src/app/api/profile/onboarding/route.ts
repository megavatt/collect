import { prisma } from "@/lib/prisma";
import { getSessionUser, isProfileComplete } from "@/lib/auth";
import { parseOnboardingBody } from "@/lib/profile-input";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Требуется вход" }, { status: 401 });
  }
  if (isProfileComplete(user)) {
    return Response.json({ error: "Профиль уже заполнен" }, { status: 400 });
  }

  const parsed = parseOnboardingBody(await req.json().catch(() => null));
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }
  const { nickname, city } = parsed.data;

  const existing = await prisma.user.findMany({
    where: { nickname: { not: null } },
    select: { id: true, nickname: true },
  });
  if (
    existing.some(
      (u) =>
        u.id !== user.id &&
        u.nickname?.toLowerCase() === nickname.toLowerCase()
    )
  ) {
    return Response.json({ error: "Этот никнейм уже занят" }, { status: 400 });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { nickname, city },
  });
  return Response.json({ ok: true });
}
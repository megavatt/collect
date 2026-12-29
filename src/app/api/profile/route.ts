import { prisma } from "@/lib/prisma";
import {
  clearSessionCookie,
  getSessionUser,
  isProfileComplete,
} from "@/lib/auth";
import { deleteAccount } from "@/lib/account-delete";
import { encryptContact } from "@/lib/crypto";
import { parseProfileBody } from "@/lib/profile-input";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Требуется вход" }, { status: 401 });
  }
  if (!isProfileComplete(user)) {
    return Response.json(
      { error: "Сначала заполните никнейм и город" },
      { status: 400 }
    );
  }

  const parsed = parseProfileBody(await req.json().catch(() => null));
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }
  const { nickname, city, delivery, deliveryServices, contact, publicProfile } =
    parsed.data;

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
    data: {
      nickname,
      city,
      delivery,
      deliveryServices: deliveryServices.join(",") || null,
      contactEnc: contact ? encryptContact(contact) : null,
      publicProfile,
    },
  });
  return Response.json({ ok: true });
}

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Требуется вход" }, { status: 401 });
  }
  if (user.isAdmin) {
    return Response.json(
      { error: "Админский аккаунт нельзя удалить из кабинета" },
      { status: 403 }
    );
  }
  await deleteAccount(user.id);
  await clearSessionCookie();
  return Response.json({ ok: true });
}
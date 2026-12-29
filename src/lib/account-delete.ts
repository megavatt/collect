import fs from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";

// Удаление аккаунта со всеми данными пользователя (право по 152-ФЗ).
// CollectionRequest удаляется явно: у связи с User нет каскада в схеме.
// Остальное (отметки, обмены, отзывы, уведомления) уходит каскадом схемы.
export async function deleteAccount(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { avatar: true },
  });
  if (!user) return;

  await prisma.$transaction([
    prisma.collectionRequest.deleteMany({ where: { userId } }),
    prisma.user.delete({ where: { id: userId } }),
  ]);

  const avatarName = user.avatar?.split("/").pop();
  if (avatarName && /^avatar-[A-Za-z0-9.-]+$/.test(avatarName)) {
    await fs
      .unlink(path.join(process.cwd(), "uploads", avatarName))
      .catch(() => {});
  }
}

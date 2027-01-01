import fs from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { recordDestruction } from "@/lib/pdn-acts";

const DEFAULT_REASON =
  "Отзыв согласия на обработку персональных данных — удаление аккаунта по инициативе субъекта (ч. 5 ст. 21 Федерального закона № 152-ФЗ)";

// Удаление аккаунта со всеми данными пользователя (право по 152-ФЗ).
// CollectionRequest удаляется явно: у связи с User нет каскада в схеме.
// Остальное (отметки, обмены, отзывы, уведомления) уходит каскадом схемы.
// reason — для актов уничтожения; по письму субъекта передаётся своя причина.
export async function deleteAccount(
  userId: string,
  reason: string = DEFAULT_REASON
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { avatar: true, nickname: true, providerId: true },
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

  // Акт и журнал (приказ РКН № 179). Ошибка записи не должна отменять
  // уже выполненное уничтожение — она логируется для ручного восстановления
  try {
    await recordDestruction(
      { userId, nickname: user.nickname, providerId: user.providerId },
      reason
    );
  } catch (e) {
    console.error("pdn-acts: не удалось записать акт уничтожения", userId, e);
  }
}

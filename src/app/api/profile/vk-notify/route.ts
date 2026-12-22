import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { tryEnableVkNotify } from "@/lib/vk-notify";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Требуется вход" }, { status: 401 });
  }
  return Response.json({ enabled: user.vkNotify });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Требуется вход" }, { status: 401 });
  }
  if (user.provider !== "vk") {
    return Response.json(
      { error: "Доступно только для входа через VK" },
      { status: 400 }
    );
  }
  const body = (await req.json().catch(() => null)) as {
    enabled?: unknown;
  } | null;
  if (body?.enabled === false) {
    await prisma.user.update({
      where: { id: user.id },
      data: { vkNotify: false },
    });
    return Response.json({ enabled: false });
  }
  if (body?.enabled === true) {
    const result = await tryEnableVkNotify(user.id);
    if (result.error) {
      return Response.json({ error: result.error }, { status: 502 });
    }
    return Response.json({ enabled: result.enabled });
  }
  return Response.json({ error: "Некорректный запрос" }, { status: 400 });
}
import { getSessionUser, isProfileComplete } from "@/lib/auth";
import {
  MAX_OPEN_REQUESTS,
  parseCollectionRequestBody,
} from "@/lib/collection-request-input";
import { countOpenRequests } from "@/lib/collection-requests";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Нужно войти" }, { status: 401 });
  }
  if (!isProfileComplete(user)) {
    return Response.json(
      { error: "Заполните никнейм и город в кабинете" },
      { status: 400 }
    );
  }

  const parsed = parseCollectionRequestBody(await req.json().catch(() => null));
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  const open = await countOpenRequests(user.id);
  if (open >= MAX_OPEN_REQUESTS) {
    return Response.json(
      {
        error: `У вас уже ${MAX_OPEN_REQUESTS} открытых запроса — дождитесь, пока администратор их рассмотрит`,
      },
      { status: 400 }
    );
  }

  const request = await prisma.collectionRequest.create({
    data: { userId: user.id, ...parsed.data },
  });
  return Response.json(
    {
      id: request.id,
      title: request.title,
      status: request.status,
      createdAt: request.createdAt,
    },
    { status: 201 }
  );
}
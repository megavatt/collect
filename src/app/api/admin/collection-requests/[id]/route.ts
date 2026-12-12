import { isAdmin } from "@/lib/auth";
import { resolveCollectionRequest } from "@/lib/collection-requests";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAdmin())) {
    return Response.json({ error: "Требуется вход" }, { status: 401 });
  }
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (typeof body !== "object" || body === null) {
    return Response.json({ error: "Некорректный запрос" }, { status: 400 });
  }
  const b = body as Record<string, unknown>;

  let action:
    | { type: "added"; collectionId: string }
    | { type: "declined"; reason: string | null };
  if (b.action === "added") {
    const collectionId =
      typeof b.collectionId === "string" ? b.collectionId : "";
    if (!collectionId) {
      return Response.json(
        { error: "Выберите коллекцию, которая добавлена на сайт" },
        { status: 400 }
      );
    }
    action = { type: "added", collectionId };
  } else if (b.action === "declined") {
    const reason = typeof b.reason === "string" ? b.reason.trim() : "";
    if (reason.length > 300) {
      return Response.json(
        { error: "Причина отказа не длиннее 300 символов" },
        { status: 400 }
      );
    }
    action = { type: "declined", reason: reason || null };
  } else {
    return Response.json({ error: "Неизвестное действие" }, { status: 400 });
  }

  const result = await resolveCollectionRequest(id, action);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }
  return Response.json({ ok: true });
}
import { getSessionUser } from "@/lib/auth";
import { mergeLocalMarks } from "@/lib/marks-write";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Нужно войти" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const result = await mergeLocalMarks(user.id, body?.collections);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json({ ok: true });
}

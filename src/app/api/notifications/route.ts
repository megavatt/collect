import { getSessionUser } from "@/lib/auth";
import { getNotifications } from "@/lib/exchanges";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Нужно войти" }, { status: 401 });
  }
  const data = await getNotifications(user.id);
  return Response.json(data);
}
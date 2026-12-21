import { createHash, createHmac, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";
import { isProfileComplete, setSessionCookie } from "@/lib/auth";
import { requestOrigin } from "@/lib/site";

const MAX_AUTH_AGE_SECONDS = 86400;

function verifyTelegramHash(
  params: URLSearchParams,
  botToken: string
): boolean {
  const hash = params.get("hash");
  if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) return false;
  const checkString = [...params.entries()]
    .filter(([key]) => key !== "hash")
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secret = createHash("sha256").update(botToken).digest();
  const expected = createHmac("sha256", secret)
    .update(checkString)
    .digest("hex");
  return timingSafeEqual(Buffer.from(expected), Buffer.from(hash.toLowerCase()));
}

export async function GET(req: Request) {
  const origin = requestOrigin(req);
  const fail = () => Response.redirect(`${origin}/login?error=telegram`, 302);

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) return fail();

  const params = new URL(req.url).searchParams;
  if (!verifyTelegramHash(params, botToken)) return fail();

  const authDate = Number(params.get("auth_date"));
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(authDate) || now - authDate > MAX_AUTH_AGE_SECONDS) {
    return fail();
  }

  const providerId = params.get("id");
  if (!providerId || !/^\d+$/.test(providerId)) return fail();

  const existing = await prisma.user.findUnique({
    where: { provider_providerId: { provider: "telegram", providerId } },
    select: { id: true },
  });
  const user = await prisma.user.upsert({
    where: { provider_providerId: { provider: "telegram", providerId } },
    update: {},
    create: { provider: "telegram", providerId },
  });
  await setSessionCookie(user.id);
  const target = isProfileComplete(user) ? "/profile" : "/onboarding";
  return Response.redirect(
    `${origin}${target}${existing ? "" : "?registered=1"}`,
    302
  );
}
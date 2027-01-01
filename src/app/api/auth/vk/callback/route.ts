import { cookies } from "next/headers";
import {
  VK_STATE_COOKIE,
  isProfileComplete,
  setSessionCookie,
  upsertVkUser,
} from "@/lib/auth";
import { requestOrigin } from "@/lib/site";

interface VkTokenResponse {
  access_token?: string;
  user_id?: number | string;
  error?: string;
}

interface VkUserInfoResponse {
  user?: { user_id?: number | string };
}

export async function GET(req: Request) {
  const origin = requestOrigin(req);
  const fail = () => Response.redirect(`${origin}/login?error=vk`, 302);

  const clientId = process.env.VK_CLIENT_ID;
  if (!clientId) return fail();

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || url.searchParams.get("error")) return fail();

  const store = await cookies();
  const stateCookie = store.get(VK_STATE_COOKIE)?.value;
  store.delete(VK_STATE_COOKIE);
  let saved: { state?: string; verifier?: string; consentAt?: string } = {};
  try {
    saved = JSON.parse(stateCookie ?? "");
  } catch {
    return fail();
  }
  if (!saved.state || saved.state !== state || !saved.verifier) return fail();

  // Согласие на обработку ПДн фиксируется при старте входа (чекбокс формы);
  // без него вход не завершаем — например, флоу начат до появления чекбокса
  const consentAt = saved.consentAt ? new Date(saved.consentAt) : null;
  if (!consentAt || Number.isNaN(consentAt.getTime())) {
    return Response.redirect(`${origin}/login?error=consent`, 302);
  }

  const redirectUri = `${origin}/api/auth/vk/callback`;
  const tokenBody = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    client_id: clientId,
    redirect_uri: redirectUri,
    state,
    code_verifier: saved.verifier,
  });
  if (process.env.VK_CLIENT_SECRET) {
    tokenBody.set("client_secret", process.env.VK_CLIENT_SECRET);
  }

  let token: VkTokenResponse;
  try {
    const res = await fetch("https://id.vk.com/oauth2/auth", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: tokenBody,
      signal: AbortSignal.timeout(15000),
    });
    token = (await res.json()) as VkTokenResponse;
  } catch {
    return fail();
  }
  if (!token.access_token) return fail();

  let providerId = token.user_id ? String(token.user_id) : null;
  if (!providerId) {
    try {
      const res = await fetch("https://id.vk.com/oauth2/user_info", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          access_token: token.access_token,
        }),
        signal: AbortSignal.timeout(15000),
      });
      const info = (await res.json()) as VkUserInfoResponse;
      if (info.user?.user_id) providerId = String(info.user.user_id);
    } catch {
      return fail();
    }
  }
  if (!providerId) return fail();

  const { user, existing } = await upsertVkUser(providerId, consentAt);
  await setSessionCookie(user.id);
  const target = isProfileComplete(user) ? "/profile" : "/onboarding";
  return Response.redirect(
    `${origin}${target}${existing ? "" : "?registered=1"}`,
    302
  );
}
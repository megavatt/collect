import { createHash, randomBytes } from "crypto";
import { cookies } from "next/headers";
import { VK_STATE_COOKIE } from "@/lib/auth";
import { requestOrigin } from "@/lib/site";

export async function GET(req: Request) {
  const clientId = process.env.VK_CLIENT_ID;
  const origin = requestOrigin(req);
  if (!clientId) {
    return Response.redirect(`${origin}/login`, 302);
  }

  // Вход только с отметкой чекбокса согласия на обработку ПДн (форма входа)
  if (new URL(req.url).searchParams.get("consent") !== "1") {
    return Response.redirect(`${origin}/login?error=consent`, 302);
  }

  const state = randomBytes(16).toString("hex");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");

  const store = await cookies();
  store.set(VK_STATE_COOKIE, JSON.stringify({ state, verifier, consentAt: new Date().toISOString() }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });

  const url = new URL("https://id.vk.com/authorize");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", `${origin}/api/auth/vk/callback`);
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  return Response.redirect(url.toString(), 302);
}
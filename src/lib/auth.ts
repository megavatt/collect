import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import type { User } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const SESSION_COOKIE = "collect_session";
export const VK_STATE_COOKIE = "collect_vk_state";

const SESSION_MAX_AGE = 60 * 60 * 24 * 30;
const LAST_SEEN_THROTTLE_MS = 5 * 60 * 1000;

export function authSecret(): string {
  return process.env.AUTH_SECRET || "";
}

function sessionSignature(userId: string, expiresAt: number): string {
  return createHmac("sha256", authSecret())
    .update(`collect-session:${userId}:${expiresAt}`)
    .digest("hex");
}

export function sessionToken(userId: string, now: number = Date.now()): string {
  const expiresAt = now + SESSION_MAX_AGE * 1000;
  return `${userId}.${expiresAt}.${sessionSignature(userId, expiresAt)}`;
}

function verifySessionToken(
  token: string,
  now: number = Date.now()
): string | null {
  if (!authSecret()) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userId, expiresRaw, signature] = parts;
  const expiresAt = Number(expiresRaw);
  if (!userId || !Number.isFinite(expiresAt) || expiresAt <= now) return null;
  const expected = sessionSignature(userId, expiresAt);
  if (signature.length !== expected.length) return null;
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    return null;
  }
  return userId;
}

export async function getSessionUser(): Promise<User | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const userId = verifySessionToken(token);
  if (!userId) return null;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (user) await touchLastSeen(user);
  return user;
}

export async function touchLastSeen(user: User): Promise<void> {
  if (
    !user.lastSeenAt ||
    Date.now() - user.lastSeenAt.getTime() > LAST_SEEN_THROTTLE_MS
  ) {
    await prisma.user.update({
      where: { id: user.id },
      data: { lastSeenAt: new Date() },
    });
  }
}

export async function setSessionCookie(userId: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, sessionToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

// Вход через VK: создаёт пользователя или возвращает существующего.
// consentAt — момент отметки чекбокса согласия на обработку ПДн;
// у существующего пользователя фиксируется только один раз, при первом входе
export async function upsertVkUser(
  providerId: string,
  consentAt: Date
): Promise<{ user: User; existing: boolean }> {
  const existing = await prisma.user.findUnique({
    where: { provider_providerId: { provider: "vk", providerId } },
    select: { id: true, consentAt: true },
  });
  const user = await prisma.user.upsert({
    where: { provider_providerId: { provider: "vk", providerId } },
    update: existing?.consentAt ? {} : { consentAt },
    create: { provider: "vk", providerId, consentAt },
  });
  return { user, existing: !!existing };
}

export function isProfileComplete(
  user: User
): user is User & { nickname: string; city: string } {
  return !!user.nickname && !!user.city;
}

export async function isAdmin(): Promise<boolean> {
  const user = await getSessionUser();
  return !!user?.isAdmin;
}
import { createHash, createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import type { User } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const ADMIN_COOKIE = "collect_admin";
export const SESSION_COOKIE = "collect_session";
export const VK_STATE_COOKIE = "collect_vk_state";

const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

export function adminPassword(): string {
  return process.env.ADMIN_PASSWORD || "admin123";
}

export function authSecret(): string {
  return process.env.AUTH_SECRET || "";
}

export function adminToken(): string {
  return createHash("sha256")
    .update(`collect-admin:${adminPassword()}`)
    .digest("hex");
}

function sessionSignature(userId: string): string {
  return createHmac("sha256", authSecret())
    .update(`collect-session:${userId}`)
    .digest("hex");
}

export function sessionToken(userId: string): string {
  return `${userId}.${sessionSignature(userId)}`;
}

function verifySessionToken(token: string): string | null {
  if (!authSecret()) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const userId = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expected = sessionSignature(userId);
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
  return prisma.user.findUnique({ where: { id: userId } });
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

export function isProfileComplete(
  user: User
): user is User & { nickname: string; city: string } {
  return !!user.nickname && !!user.city;
}

export async function isAdmin(): Promise<boolean> {
  const store = await cookies();
  if (store.get(ADMIN_COOKIE)?.value === adminToken()) return true;
  const user = await getSessionUser();
  return !!user?.isAdmin;
}
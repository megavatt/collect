import { createHash } from "crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "collect_admin";

export function adminPassword(): string {
  return process.env.ADMIN_PASSWORD || "admin123";
}

export function adminToken(): string {
  return createHash("sha256")
    .update(`collect-admin:${adminPassword()}`)
    .digest("hex");
}

export async function isAdmin(): Promise<boolean> {
  const store = await cookies();
  return store.get(ADMIN_COOKIE)?.value === adminToken();
}
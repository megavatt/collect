// Смоук-тест согласия на обработку ПДн при входе: серверный гейт /api/auth/vk
// и фиксация consentAt (копия prisma/dev.db, данные пользователя не трогаются).
// Запуск: npx tsx --env-file=.env scripts/smoke-login-consent.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-login-consent.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-login-consent.db";
process.env.VK_CLIENT_ID = "smoke-client";
process.env.AUTH_SECRET = "smoke-secret";

const { prisma } = await import("../src/lib/prisma");
const { upsertVkUser } = await import("../src/lib/auth");
const { GET } = await import("../src/app/api/auth/vk/route");

const stamp = Date.now();
const consentAt = new Date("2027-01-01T10:00:00.000Z");

try {
  // без параметра consent вход не начинается: редирект на /login?error=consent
  const noConsent = await GET(new Request("http://localhost:3000/api/auth/vk"));
  assert.equal(noConsent.status, 302);
  assert.ok(
    noConsent.headers.get("location")?.endsWith("/login?error=consent"),
    "без согласия редирект на /login?error=consent"
  );
  const wrongConsent = await GET(
    new Request("http://localhost:3000/api/auth/vk?consent=0")
  );
  assert.equal(wrongConsent.status, 302);
  assert.ok(
    wrongConsent.headers.get("location")?.endsWith("/login?error=consent"),
    "consent != 1 тоже отклоняется"
  );

  // регистрация: consentAt записан
  const first = await upsertVkUser(`consent-${stamp}`, consentAt);
  assert.equal(first.existing, false);
  assert.equal(first.user.consentAt?.toISOString(), consentAt.toISOString());

  // повторный вход: первое согласие не перезаписывается
  const second = await upsertVkUser(
    `consent-${stamp}`,
    new Date("2027-02-01T10:00:00.000Z")
  );
  assert.equal(second.existing, true);
  assert.equal(second.user.consentAt?.toISOString(), consentAt.toISOString());

  // пользователь со старой регистрацией без согласия: фиксируется при входе
  const legacy = await prisma.user.create({
    data: { provider: "vk", providerId: `legacy-${stamp}` },
  });
  assert.equal(legacy.consentAt, null);
  const relogin = await upsertVkUser(`legacy-${stamp}`, consentAt);
  assert.equal(relogin.existing, true);
  assert.equal(relogin.user.consentAt?.toISOString(), consentAt.toISOString());

  console.log(
    "SMOKE OK: вход без согласия отклоняется, consentAt фиксируется при регистрации и первом входе, не перезаписывается"
  );
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}
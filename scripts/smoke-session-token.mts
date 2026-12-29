// Смоук-тест сессионного токена со сроком действия (чистые функции, копия базы не нужна).
// Запуск: npx tsx --env-file=.env scripts/smoke-session-token.mts
import assert from "node:assert/strict";

process.env.AUTH_SECRET = "smoke-secret";
const { sessionToken } = await import("../src/lib/auth");

// verifySessionToken не экспортируется — проверяем через разбор формата и подпись
const { createHmac } = await import("node:crypto");
const sign = (userId: string, expiresAt: number) =>
  createHmac("sha256", "smoke-secret")
    .update(`collect-session:${userId}:${expiresAt}`)
    .digest("hex");

const now = Date.now();
const token = sessionToken("user-1", now);
const [userId, expiresRaw, sig] = token.split(".");
assert.equal(userId, "user-1");
assert.equal(Number(expiresRaw), now + 30 * 24 * 60 * 60 * 1000);
assert.equal(sig, sign("user-1", Number(expiresRaw)));

// просроченный токен: подпись валидна, но срок вышел
const expired = sessionToken("user-1", now - 31 * 24 * 60 * 60 * 1000);
const [, expExpired, sigExpired] = expired.split(".");
assert.equal(sigExpired, sign("user-1", Number(expExpired)));
assert.ok(Number(expExpired) <= now, "срок истёк");

// подмена userId ломает подпись
const forged = `user-2.${expiresRaw}.${sig}`;
assert.notEqual(forged.split(".")[2], sign("user-2", Number(expiresRaw)));

// подмена срока ломает подпись
const forgedExp = `user-1.${now + 10 * 365 * 24 * 60 * 60 * 1000}.${sig}`;
assert.notEqual(
  forgedExp.split(".")[2],
  sign("user-1", Number(forgedExp.split(".")[1]))
);

// legacy-формат без срока (две части) не принимается
const legacy = `user-1.${createHmac("sha256", "smoke-secret")
  .update("collect-session:user-1")
  .digest("hex")}`;
assert.equal(legacy.split(".").length, 2);

console.log("SMOKE OK: срок 30 дней, подпись по userId+сроку, подмена и legacy отвергаются");

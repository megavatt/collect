import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "crypto";
import { authSecret } from "@/lib/auth";

function contactKey(): Buffer {
  const secret = authSecret();
  if (!secret) throw new Error("AUTH_SECRET не задан");
  return createHash("sha256").update(`collect-contact:${secret}`).digest();
}

export function encryptContact(text: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", contactKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(text, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64");
}

export function decryptContact(encoded: string): string | null {
  try {
    const raw = Buffer.from(encoded, "base64");
    if (raw.length < 29) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const encrypted = raw.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", contactKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
}
import crypto from "node:crypto";
import env from "../config/env.js";

// RFC 6238 TOTP (SHA-1, 6 digits, 30s period) implemented with Node crypto —
// no third-party dependency. Secrets are stored AES-256-GCM encrypted at rest,
// with the key derived from the server's JWT access secret.

const B32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function generateTotpSecret(): string {
  const bytes = crypto.randomBytes(20);
  let out = "";
  for (const b of bytes) out += B32_ALPHABET[b & 31];
  // 20 bytes = 160 bits → 32 base32 chars.
  return out.slice(0, 32);
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/=+$/, "").replace(/[^A-Z2-7]/g, "");
  const bits: number[] = [];
  for (const ch of clean) bits.push(B32_ALPHABET.indexOf(ch));
  const bytes: number[] = [];
  let acc = 0;
  let accBits = 0;
  for (const v of bits) {
    acc = (acc << 5) | v;
    accBits += 5;
    if (accBits >= 8) {
      accBits -= 8;
      bytes.push((acc >>> accBits) & 0xff);
      acc &= (1 << accBits) - 1;
    }
  }
  return Buffer.from(bytes);
}

export function totpCode(secret: string, timeMs = Date.now(), windowOffset = 0): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(timeMs / 30000) + windowOffset));
  const hmac = crypto.createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = ((hmac[offset] & 0x7f) << 24) | ((hmac[offset + 1] & 0xff) << 16) | ((hmac[offset + 2] & 0xff) << 8) | (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, "0");
}

/** Accepts the current code plus one step either side (clock skew tolerance). */
export function verifyTotp(secret: string, code: string): boolean {
  if (!/^\d{6}$/.test(code)) return false;
  return [-1, 0, 1].some((w) => crypto.timingSafeEqual(Buffer.from(totpCode(secret, Date.now(), w)), Buffer.from(code)));
}

export function otpauthUrl(secret: string, account: string, issuer = "Nexora"): string {
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}`;
}

// ---------- Encryption at rest ----------
let cachedKey: Buffer | null = null;
function encryptionKey(): Buffer {
  if (!cachedKey) cachedKey = crypto.scryptSync(env.JWT_ACCESS_SECRET, "nexora-mfa-v1", 32);
  return cachedKey;
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `${iv.toString("hex")}.${cipher.getAuthTag().toString("hex")}.${encrypted.toString("hex")}`;
}

export function decryptSecret(payload: string): string {
  const [ivHex, tagHex, dataHex] = payload.split(".");
  const decipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([decipher.update(Buffer.from(dataHex, "hex")), decipher.final()]).toString("utf8");
}

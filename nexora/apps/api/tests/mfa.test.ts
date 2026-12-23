import { describe, it, expect } from "vitest";
import { generateTotpSecret, totpCode, verifyTotp, base32Decode, encryptSecret, decryptSecret } from "../src/utils/totp.js";

describe("TOTP (RFC 6238)", () => {
  it("generates stable 6-digit codes and verifies within a ±1 step window", () => {
    const secret = generateTotpSecret();
    const now = Date.now();
    const code = totpCode(secret, now);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotp(secret, code)).toBe(true);
    expect(verifyTotp(secret, totpCode(secret, now - 30_000))).toBe(true);
    expect(verifyTotp(secret, totpCode(secret, now + 30_000))).toBe(true);
    expect(verifyTotp(secret, "000000")).toBe(false);
    expect(verifyTotp(secret, "abc")).toBe(false);
  });
  it("matches a known vector for the standard test secret", () => {
    // Base32 for ASCII "12345678901234567890".
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    expect(base32Decode(secret).toString()).toBe("12345678901234567890");
    // RFC 6238, SHA-1, T=59s → 94287082 (8 digits); 6-digit truncation ends in 287082.
    expect(totpCode(secret, 59_000)).toBe("287082");
  });
});

describe("MFA secret encryption at rest", () => {
  it("round-trips and never stores the plaintext", () => {
    const secret = generateTotpSecret();
    const encrypted = encryptSecret(secret);
    expect(encrypted).not.toContain(secret);
    expect(decryptSecret(encrypted)).toBe(secret);
  });
});

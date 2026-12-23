import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema, privacySettingsSchema } from "@nexora/shared";
import { hashOpaqueToken, hashPassword, verifyPassword } from "../src/utils/tokens.js";

describe("validation", () => {
  it("accepts a valid registration", () => {
    expect(registerSchema.safeParse({ username: "ada_learns", displayName: "Ada", email: "ada@example.com", password: "password123", acceptTerms: true }).success).toBe(true);
  });
  it("rejects short passwords and bad usernames", () => {
    expect(registerSchema.safeParse({ username: "a", displayName: "Ada", email: "ada@example.com", password: "short", acceptTerms: true }).success).toBe(false);
    expect(registerSchema.safeParse({ username: "bad name!", displayName: "Ada", email: "ada@example.com", password: "password123", acceptTerms: true }).success).toBe(false);
  });
  it("rejects invalid login and privacy payloads", () => {
    expect(loginSchema.safeParse({ identifier: "ab", password: "" }).success).toBe(false);
    expect(privacySettingsSchema.safeParse({ profileVisibility: "everyone" }).success).toBe(false);
  });
});

describe("password hashing", () => {
  it("verifies passwords and hashes opaque tokens deterministically", async () => {
    const hash = await hashPassword("secret-password");
    expect(hash).not.toBe("secret-password");
    expect(await verifyPassword("secret-password", hash)).toBe(true);
    expect(hashOpaqueToken("abc")).toBe(hashOpaqueToken("abc"));
  });
});

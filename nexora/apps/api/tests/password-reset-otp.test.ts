import { describe, it, expect } from "vitest";
import { generateResetOtp, hashResetOtp, RESET_OTP_TTL_MS, RESET_OTP_MAX_ATTEMPTS } from "../src/services/authService.js";
import { forgotPasswordOtpSchema, resetPasswordOtpSchema } from "@nexora/shared";

describe("password reset OTP", () => {
  it("generates a 6-digit numeric code", () => {
    for (let i = 0; i < 50; i++) expect(generateResetOtp()).toMatch(/^\d{6}$/);
  });
  it("hashes deterministically and never stores plain text", () => {
    expect(hashResetOtp("123456")).toBe(hashResetOtp("123456"));
    expect(hashResetOtp("123456")).not.toContain("123456");
    expect(hashResetOtp("123456")).not.toBe(hashResetOtp("123457"));
  });
  it("uses a short TTL and a bounded attempt count", () => {
    expect(RESET_OTP_TTL_MS).toBe(10 * 60 * 1000);
    expect(RESET_OTP_MAX_ATTEMPTS).toBe(5);
  });
});

describe("password reset OTP schemas", () => {
  it("accepts a valid reset request", () => {
    expect(forgotPasswordOtpSchema.safeParse({ email: "a@b.com" }).success).toBe(true);
    expect(resetPasswordOtpSchema.safeParse({ email: "a@b.com", code: "123456", password: "long-enough" }).success).toBe(true);
  });
  it("rejects malformed codes and short passwords", () => {
    expect(resetPasswordOtpSchema.safeParse({ email: "a@b.com", code: "12345", password: "long-enough" }).success).toBe(false);
    expect(resetPasswordOtpSchema.safeParse({ email: "a@b.com", code: "12ab56", password: "long-enough" }).success).toBe(false);
    expect(resetPasswordOtpSchema.safeParse({ email: "a@b.com", code: "123456", password: "short" }).success).toBe(false);
  });
});

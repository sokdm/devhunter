import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import env from "../config/env.js";

export const hashPassword = (password: string) => bcrypt.hash(password, 12);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

/** Opaque single-use tokens (email verification / password reset). Only the hash is stored. */
export function createOpaqueToken(): { token: string; hash: string } {
  const token = crypto.randomBytes(32).toString("hex");
  return { token, hash: crypto.createHash("sha256").update(token).digest("hex") };
}
export function hashOpaqueToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export interface AccessClaims { sub: string; username: string; role: string; type: "access" }
export interface RefreshClaims { sub: string; jti: string; type: "refresh" }

export function signAccessToken(user: { _id: unknown; username: string; role: string }): string {
  return jwt.sign({ username: user.username, role: user.role, type: "access" }, env.JWT_ACCESS_SECRET, { subject: String(user._id), expiresIn: "15m" });
}
export function signRefreshToken(userId: string, jti: string): string {
  return jwt.sign({ jti, type: "refresh" }, env.JWT_REFRESH_SECRET, { subject: userId, expiresIn: "30d" });
}
export function verifyAccessToken(token: string): AccessClaims {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessClaims & { sub: string };
  if (decoded.type !== "access") throw new Error("Invalid token type");
  return decoded;
}
export function verifyRefreshToken(token: string): RefreshClaims {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshClaims & { sub: string };
  if (decoded.type !== "refresh") throw new Error("Invalid token type");
  return decoded;
}
export const COOKIE_ACCESS = "nexora_access";
export const COOKIE_REFRESH = "nexora_refresh";

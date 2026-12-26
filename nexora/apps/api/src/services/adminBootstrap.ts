import { User } from "../models/User.js";
import { hashPassword } from "../utils/tokens.js";
import { logger } from "../config/logger.js";
import env from "../config/env.js";

export function adminCredentials() {
  const email = env.ADMIN_EMAIL ?? env.SEED_ADMIN_EMAIL;
  const password = env.ADMIN_PASSWORD ?? env.SEED_ADMIN_PASSWORD;
  return email && password ? { email: email.toLowerCase(), password } : null;
}

/**
 * Guarantees the account configured in the environment can actually sign in to
 * the admin console. Runs on boot, is idempotent, and keeps the password in sync
 * with the environment so a forgotten password is fixed by editing a variable
 * on Render instead of needing database access.
 */
export async function ensureAdminAccount() {
  const credentials = adminCredentials();
  if (!credentials) return null;
  const username = credentials.email.split("@")[0].replace(/[^a-z0-9_]/gi, "_").toLowerCase().slice(0, 24) || "admin";
  const passwordHash = await hashPassword(credentials.password);

  const existing = await User.findOne({ email: credentials.email });
  if (existing) {
    existing.passwordHash = passwordHash;
    existing.role = existing.role === "super_admin" ? "super_admin" : "admin";
    existing.emailVerified = true;
    existing.status = "active";
    existing.mfaEnabled = false;
    existing.mfaSecretEnc = undefined;
    await existing.save();
    logger.info({ email: credentials.email }, "Admin account synced from environment");
    return { created: false, email: credentials.email, username: existing.username };
  }

  // Reuse the username if a different account already owns it.
  const taken = await User.findOne({ username }).select("_id").lean();
  const finalUsername = taken ? `${username}_${Math.random().toString(36).slice(2, 6)}` : username;
  await User.create({
    username: finalUsername,
    displayName: "Nexora Admin",
    email: credentials.email,
    passwordHash,
    role: "admin",
    status: "active",
    emailVerified: true,
    verified: true,
    onboardingCompleted: true,
    plan: "plus",
  });
  logger.info({ email: credentials.email }, "Admin account created from environment");
  return { created: true, email: credentials.email, username: finalUsername };
}

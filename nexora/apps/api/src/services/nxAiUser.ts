import { randomUUID } from "node:crypto";
import { User } from "../models/User.js";
import { hashPassword } from "../utils/tokens.js";

/**
 * The official "Nexora AI" author used for community broadcasts.
 *
 * Announcements must be attributable, so they are posted by a single system
 * account with a fixed username that the UI renders with a verified badge.
 * The account never gets a usable password and is created lazily.
 */
export const NEXORA_AI_USERNAME = "nexora_ai";

let cached: Awaited<ReturnType<typeof User.findOne>> | null = null;

export async function ensureNexoraAi() {
  const existing = await User.findOne({ username: NEXORA_AI_USERNAME });
  if (existing) return existing;
  if (cached) return cached;
  try {
    const created = await User.create({
      username: NEXORA_AI_USERNAME,
      displayName: "Nexora AI",
      email: "ai@nexora.app",
      passwordHash: await hashPassword(randomUUID()),
      role: "admin",
      status: "active",
      emailVerified: true,
      verified: true,
      onboardingCompleted: true,
      plan: "plus",
      bio: "Official Nexora account — product announcements and answers from the team.",
    });
    cached = created;
    return created;
  } catch {
    // Concurrent first use: fall back to whatever landed in the database.
    const again = await User.findOne({ username: NEXORA_AI_USERNAME });
    if (!again) throw new Error("The Nexora AI account could not be prepared");
    return again;
  }
}

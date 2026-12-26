import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { discoverStudents } from "../src/services/discoveryService.js";
import {
  INITIAL_CHANNELS, screenContent, isSpammyRecent, friendshipPairKey,
  canManageGroup, canJoinGroup, messageCreateSchema, pollCreateSchema,
  groupCreateSchema, reportSchema, blockSchema, notificationPrefsSchema,
} from "@nexora/shared";

const apiRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const apiRouterRoot = path.join(apiRoot, "src");

describe("world chat channels", () => {
  it("seeds exactly one public community channel: GLOBAL NEXORA", () => {
    expect(INITIAL_CHANNELS.map((c) => c.name)).toEqual(["GLOBAL NEXORA"]);
    expect(new Set(INITIAL_CHANNELS.map((c) => c.slug))).toEqual(new Set(["global-nexora"]));
  });
});

describe("content screening", () => {
  it("flags scam phrases and excessive links", () => {
    expect(screenContent("send me your password please").flagged).toBe(true);
    expect(screenContent("https://a.com https://b.com https://c.com visit").flagged).toBe(true);
  });
  it("allows ordinary study discussion", () => {
    expect(screenContent("Anyone else struggling with quadratic equations?").flagged).toBe(false);
  });
  it("detects rapid repeated posting", () => {
    const now = Date.now();
    const burst = Array.from({ length: 6 }, (_, i) => ({ createdAt: new Date(now - i * 1000) }));
    expect(isSpammyRecent(burst, 60_000, 6)).toBe(true);
    expect(isSpammyRecent(burst.slice(0, 3), 60_000, 6)).toBe(false);
  });
});

describe("friendship uniqueness", () => {
  it("produces the same pair key regardless of direction", () => {
    expect(friendshipPairKey("a", "b")).toBe(friendshipPairKey("b", "a"));
    expect(friendshipPairKey("a", "b")).not.toBe(friendshipPairKey("a", "c"));
  });
});

describe("group permissions", () => {
  it("only owners can edit/archive; moderators can remove and invite", () => {
    expect(canManageGroup("owner", "edit")).toBe(true);
    expect(canManageGroup("owner", "archive")).toBe(true);
    expect(canManageGroup("moderator", "edit")).toBe(false);
    expect(canManageGroup("moderator", "remove")).toBe(true);
    expect(canManageGroup("moderator", "invite")).toBe(true);
    expect(canManageGroup("member", "remove")).toBe(false);
    expect(canManageGroup("member", "invite")).toBe(false);
  });
  it("private groups require an invitation; public groups follow their join policy", () => {
    expect(canJoinGroup("private", "open", false, false)).toBe("invite_required");
    expect(canJoinGroup("private", "open", false, true)).toBe("request");
    expect(canJoinGroup("public", "open", false, false)).toBe("join");
    expect(canJoinGroup("public", "request", false, false)).toBe("request");
    expect(canJoinGroup("public", "invite_only", false, false)).toBe("invite_required");
    expect(canJoinGroup("public", "open", true, false)).toBe("already_member");
  });
});

describe("validation schemas", () => {
  it("accepts text and resource messages, rejects empty content", () => {
    expect(messageCreateSchema.parse({ content: "Hello", kind: "text" }).content).toBe("Hello");
    expect(messageCreateSchema.safeParse({ content: "" }).success).toBe(false);
    // Media messages: an attachment is required, and text may be empty.
    const image = messageCreateSchema.safeParse({ kind: "image", resource: { name: "Diagram", url: "https://example.com/a.png", kind: "image" } });
    expect(image.success).toBe(true);
    expect(messageCreateSchema.safeParse({ kind: "voice" }).success).toBe(false);
    expect(messageCreateSchema.safeParse({ content: "hi", kind: "text", resource: { name: "x", url: "https://example.com", kind: "link" } }).success).toBe(false);
    // A sticker is just a short text payload with its own kind.
    expect(messageCreateSchema.safeParse({ content: "🎓", kind: "sticker" }).success).toBe(true);
    expect(messageCreateSchema.safeParse({ kind: "sticker" }).success).toBe(false);
    // Regression: a real Mongo ObjectId contains 0-9, so the reply-target regex
    // must accept digits as well as a-f (it previously rejected every reply).
    const objectId = "693f2a1b2c3d4e5f6a7b8c9d";
    expect(messageCreateSchema.safeParse({ content: "reply", replyTo: objectId }).success).toBe(true);
    expect(messageCreateSchema.safeParse({ content: "reply", replyTo: "not-an-id" }).success).toBe(false);
  });
  it("requires 2–6 poll options", () => {
    expect(pollCreateSchema.safeParse({ question: "Best subject?", options: ["Maths"] }).success).toBe(false);
    expect(pollCreateSchema.safeParse({ question: "Best subject?", options: ["Maths", "Science"] }).success).toBe(true);
  });
  it("defaults groups to public/request and validates moderation payloads", () => {
    expect(groupCreateSchema.parse({ name: "Study Group" }).visibility).toBe("public");
    expect(reportSchema.safeParse({ targetType: "message", targetId: "1", reason: "spam" }).success).toBe(true);
    expect(blockSchema.safeParse({ username: "ab" }).success).toBe(false);
  });
  it("notification preferences include community categories", () => {
    const parsed = notificationPrefsSchema.parse({ friendRequests: true, groupActivity: false, repliesAndReactions: true, announcements: true });
    expect(parsed.friendRequests).toBe(true);
    expect(parsed.groupActivity).toBe(false);
  });
});

describe("student profile discovery limits", () => {
  it("caps user-controlled result limits so discovery cannot load thousands of users", () => {
    // Source-level contract: route input is bounded in the service, and the
    // privacy filters include private/friends visibility constraints.
    const source = readFileSync(path.join(apiRoot, "src/services/discoveryService.ts"), "utf8");
    expect(source).toContain('"privacy.profileVisibility": { $ne: "private" }');
    expect(source).toContain("Math.min(Math.max(opts.limit ?? 24, 1), 100)");
  });
});

describe("no private direct messages", () => {
  function walk(dir: string, out: string[] = []): string[] {
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (statSync(full).isDirectory()) walk(full, out);
      else if (/\.(ts|tsx)$/.test(entry) && !full.includes(".test.")) out.push(full);
    }
    return out;
  }
  it("has no DM endpoints, inbox routes or one-to-one conversation code", () => {
    // Route definitions are the enforcement surface: no /dm, /direct, /inbox
    // or /conversations mounts may exist in the API. UI copy, icons and the
    // AI tutor's session history are legitimate and out of scope here.
    const routeFiles = walk(path.join(apiRouterRoot, "routes"));
    const pathPattern = /["'`]\/(?:api\/v1\/)?(?:dm|dms|direct|direct-messages|inbox|conversations|private-chat|private-messages)(?:[\/"'`?]|$)/i;
    const offenders: string[] = [];
    for (const file of routeFiles) {
      // tutor.ts "/conversations" is the Prompt 2 AI-tutor session history
      // (student <-> AI only, never student <-> student) — explicitly allowed.
      if (file.endsWith(path.join("routes", "tutor.ts"))) continue;
      if (pathPattern.test(readFileSync(file, "utf8"))) offenders.push(path.relative(apiRoot, file));
    }
    expect(offenders).toEqual([]);
    // And no source file may advertise a DM feature (negations allowed).
    const allFiles = walk(path.join(apiRoot, "src"));
    const dmFeature = /private direct message|one-to-one (?:chat|conversation|dm)|send (?:a )?dm\b/i;
    const featureOffenders = allFiles.filter((f) => dmFeature.test(readFileSync(f, "utf8")) && !/no private direct messages|no dm|never (?:private|one-to-one)/i.test(readFileSync(f, "utf8")));
    expect(featureOffenders).toEqual([]);
  });
});

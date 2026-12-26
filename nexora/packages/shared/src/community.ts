import { z } from "zod";

export const INITIAL_CHANNELS = [
  { slug: "general", name: "General Discussion", description: "Welcome to Nexora. Introduce yourself and chat with students worldwide.", category: "general" },
  { slug: "mathematics", name: "Mathematics", description: "Algebra, geometry, calculus and problem-solving help.", category: "academic" },
  { slug: "science", name: "Science", description: "Physics, chemistry and biology discussions and experiments.", category: "academic" },
  { slug: "technology", name: "Technology", description: "Gadgets, software, AI and the future of tech.", category: "technology" },
  { slug: "programming", name: "Programming", description: "Code help, projects, languages and debugging.", category: "programming" },
  { slug: "business", name: "Business", description: "Economics, startups and business skills.", category: "business" },
  { slug: "entrepreneurship", name: "Entrepreneurship", description: "Ideas, pitching and building your first venture.", category: "entrepreneurship" },
  { slug: "languages", name: "Languages", description: "Learn and practise languages together.", category: "languages" },
  { slug: "international-students", name: "International Students", description: "For students studying abroad and cross-border study tips.", category: "general" },
  { slug: "career", name: "Career Discussions", description: "Jobs, internships, portfolios and career paths.", category: "professional_skills" },
  { slug: "debate-arena", name: "Debate Arena", description: "Respectful debate on ideas, science and society.", category: "general" },
  { slug: "daily-questions", name: "Daily Questions", description: "One question a day — answer, explain and learn.", category: "general" },
] as const;

export const GROUP_ROLES = ["owner", "moderator", "member"] as const;
export type GroupRole = (typeof GROUP_ROLES)[number];

export const GROUP_VISIBILITY = ["public", "private"] as const;
export const JOIN_POLICIES = ["open", "request", "invite_only"] as const;

export const BLOCKED_WORDS = [
  "scam", "free money", "send me your password", "crypto giveaway",
  "whatsapp me privately", "add me on whatsapp", "click here to win",
];

/** Automated screening (rule-based, transparent). Returns reasons, not a black-box score. */
export function screenContent(content: string): { flagged: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const text = content.toLowerCase();
  for (const word of BLOCKED_WORDS) if (text.includes(word)) reasons.push(`Contains flagged phrase: "${word}"`);
  const links = text.match(/https?:\/\/|www\./g)?.length ?? 0;
  if (links > 2) reasons.push(`Too many links (${links}) — possible spam`);
  const lettersOnly = content.replace(/[^A-Za-z]/g, "");
  if (lettersOnly.length > 40 && lettersOnly.replace(/[^A-Z]/g, "").length / lettersOnly.length > 0.85) {
    reasons.push("Possible spam pattern (long uppercase text)");
  }
  if (/(.)\1{8,}/.test(text)) reasons.push("Possible spam pattern (repeated characters)");
  return { flagged: reasons.length > 0, reasons };
}

export function isSpammyRecent(messages: { createdAt: string | Date }[], windowMs = 60_000, threshold = 6): boolean {
  const now = Date.now();
  return messages.filter((m) => now - new Date(m.createdAt).getTime() <= windowMs).length >= threshold;
}

/** Canonical pair key so (a,b) and (b,a) can never create duplicate friendships. */
export function friendshipPairKey(a: string, b: string): string {
  return [a, b].sort().join(":");
}

export function canManageGroup(role: GroupRole, action: "edit" | "archive" | "promote" | "remove" | "invite" | "moderate"): boolean {
  if (role === "owner") return true;
  if (role === "moderator") return action === "remove" || action === "invite" || action === "moderate";
  return false;
}

export function canJoinGroup(visibility: string, joinPolicy: string, isMember: boolean, isInvited: boolean): "join" | "request" | "invite_required" | "already_member" {
  if (isMember) return "already_member";
  if (visibility === "private") return isInvited ? "request" : "invite_required";
  return joinPolicy === "open" ? "join" : joinPolicy === "request" ? "request" : "invite_required";
}

// ---------- Validation ----------
export const channelCreateSchema = z.object({
  name: z.string().trim().min(2).max(80), description: z.string().max(500).optional(),
  category: z.string().trim().min(2).max(40).default("general"),
  rules: z.string().max(2000).optional(),
});
export const channelUpdateSchema = channelCreateSchema.partial().extend({ status: z.enum(["active", "archived"]).optional() });
export const CHAT_MESSAGE_KINDS = ["text", "resource", "image", "voice", "sticker"] as const;
export const messageCreateSchema = z
  .object({
    content: z.string().trim().max(2000).optional(),
    replyTo: z.string().regex(/^[a-f\\d]{24}$/i).optional(),
    kind: z.enum(CHAT_MESSAGE_KINDS).default("text"),
    resource: z.object({ name: z.string().trim().min(1).max(200), url: z.string().url().max(500), kind: z.string().trim().min(1).max(40) }).optional(),
  })
  .superRefine((value, ctx) => {
    const hasText = Boolean(value.content && value.content.trim());
    const needsMedia = value.kind === "resource" || value.kind === "image" || value.kind === "voice";
    if (!hasText && !needsMedia) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Write something first", path: ["content"] });
    if (needsMedia && !value.resource) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "This message type needs an attachment", path: ["resource"] });
    if (value.kind === "text" && value.resource) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Text messages cannot carry an attachment", path: ["resource"] });
    if (value.kind === "sticker" && !hasText) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Choose a sticker", path: ["content"] });
  });
export const pollCreateSchema = z.object({
  question: z.string().trim().min(3).max(200),
  options: z.array(z.string().trim().min(1).max(80)).min(2).max(6),
});
export const reactionSchema = z.object({ emoji: z.string().min(1).max(10) });
export const friendRequestSchema = z.object({ username: z.string().trim().min(3).max(24) });
/** Optional text fields arrive as "" from HTML forms; treat that as "not set". */
const optionalText = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => (typeof value === "string" && value.trim() === "" ? undefined : value), schema);

export const groupCreateSchema = z.object({
  name: z.string().trim().min(3, "Group name needs at least 3 characters").max(80),
  description: optionalText(z.string().trim().max(1000).optional()),
  avatarUrl: optionalText(z.string().url().max(500).optional()),
  category: optionalText(z.string().trim().min(2).max(40)).default("academic"),
  subject: optionalText(z.string().trim().min(2, "Subject needs at least 2 characters").max(60).optional()),
  visibility: z.enum(GROUP_VISIBILITY).default("public"),
  joinPolicy: z.enum(JOIN_POLICIES).default("request"),
  rules: optionalText(z.string().trim().max(2000).optional()),
});
export const groupUpdateSchema = groupCreateSchema.partial().extend({ status: z.enum(["active", "archived"]).optional() });
export const reportSchema = z.object({
  targetType: z.enum(["message", "user", "group"]),
  targetId: z.string().min(1), reason: z.string().trim().min(3).max(120),
  details: z.string().max(1000).optional(),
});
export const blockSchema = z.object({ username: z.string().trim().min(3).max(24) });
export const muteSchema = z.object({ username: z.string().trim().min(3).max(24), channelId: z.string().optional(), hours: z.number().int().min(1).max(720).default(24), reason: z.string().max(300).optional() });
export const warnSchema = z.object({ username: z.string().trim().min(3).max(24), reason: z.string().trim().min(3).max(500) });
export const restrictSchema = z.object({ username: z.string().trim().min(3).max(24), hours: z.number().int().min(1).max(168), reason: z.string().max(300).optional() });
export const suspendSchema = z.object({ username: z.string().trim().min(3).max(24), reason: z.string().trim().min(3).max(500) });
export const appealSchema = z.object({ message: z.string().trim().min(10).max(2000) });
export const groupInviteSchema = z.object({ username: z.string().trim().min(3).max(24) });
export const presenceUpdateSchema = z.object({ status: z.enum(["online", "away", "offline"]), showPresence: z.boolean().optional() });

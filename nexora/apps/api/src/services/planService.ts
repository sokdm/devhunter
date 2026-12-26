import { Types } from "mongoose";
import { PLAN_ENTITLEMENTS, PLANS, planEntitlements, publicPlanCatalogue, type PlanId } from "@nexora/shared";
import { Plan, type IPlan } from "../models/Plan.js";

/**
 * Admin-managed subscription catalogue.
 *
 * A plan row is a *presentation + price* record pointing at one of the four
 * entitlement tiers the API enforces. Nothing here grants access on its own:
 * moving an account is still `User.plan`, which only a billing webhook (later)
 * or an administrator changes. That keeps "add a plan" a content operation, not
 * a security one.
 */

const INTERVAL_WORD: Record<IPlan["interval"], string> = {
  month: "per month",
  year: "per year",
  one_time: "one-time",
  none: "",
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Presentation for the storefront; safe to expose without authentication. */
export function publicPlan(doc: Pick<IPlan, "slug" | "name" | "tagline" | "description" | "tier" | "priceLabel" | "amountMinor" | "currency" | "interval" | "features" | "badge" | "highlight" | "active" | "position" | "ctaLabel" | "checkoutUrl"> & { _id?: Types.ObjectId }) {
  const entitlements = planEntitlements(doc.tier);
  return {
    id: String(doc._id ?? doc.slug),
    slug: doc.slug,
    name: doc.name,
    tagline: doc.tagline ?? "",
    description: doc.description ?? "",
    tier: doc.tier,
    tierName: entitlements.name,
    priceLabel: doc.priceLabel ?? "",
    amountMinor: doc.amountMinor ?? null,
    currency: doc.currency ?? null,
    interval: doc.interval,
    intervalLabel: INTERVAL_WORD[doc.interval] ?? "",
    features: doc.features ?? [],
    badge: doc.badge ?? "",
    highlight: Boolean(doc.highlight),
    ctaLabel: doc.ctaLabel ?? (doc.tier === "free" ? "Start free" : "Choose plan"),
    checkoutUrl: doc.checkoutUrl ?? "",
    // Until a gateway exists the storefront tells the truth instead of failing.
    checkoutEnabled: Boolean(doc.checkoutUrl),
    limits: {
      dailyAiMessages: entitlements.dailyAiMessages,
      dailyVisualLessons: entitlements.dailyVisualLessons,
      dailyQuizSubmissions: entitlements.dailyQuizSubmissions,
      maxBlocksPerLesson: entitlements.maxBlocksPerLesson,
      maxUploadMb: entitlements.maxUploadMb,
      historyDays: entitlements.historyDays,
      reasoningPerDay: entitlements.reasoningPerDay,
      reasoningResetHours: entitlements.reasoningResetHours,
    },
    capabilities: entitlements.features,
    active: Boolean(doc.active),
    position: doc.position ?? 0,
  };
}

export type PublicPlan = ReturnType<typeof publicPlan>;

/** Defaults copied from the shared tier catalogue, used until plans are edited. */
function defaultPlanDocs() {
  return publicPlanCatalogue().map((entry, index) => ({
    _id: undefined,
    slug: entry.id,
    name: entry.name,
    tagline: entry.tagline,
    description: "",
    tier: entry.id as PlanId,
    priceLabel: "",
    amountMinor: undefined,
    currency: undefined,
    interval: "month" as const,
    features: featureBullets(entry.id as PlanId),
    badge: entry.id === "pro" ? "Most popular" : "",
    highlight: entry.id === "pro",
    active: entry.id !== "free",
    position: index,
    ctaLabel: entry.id === "free" ? "Start free" : "Choose plan",
    checkoutUrl: "",
  }));
}

/** Human bullets derived from the enforced limits, so copy cannot over-promise. */
function featureBullets(tier: PlanId): string[] {
  const limits = PLAN_ENTITLEMENTS[tier];
  const bullets = [
    `${limits.dailyAiMessages} AI tutor messages a day`,
    `${limits.dailyVisualLessons} visual lessons a day`,
    `${limits.reasoningPerDay} deep-reasoning explanations per ${limits.reasoningResetHours} hours`,
    "Diagrams, charts, maths and animations",
  ];
  if (limits.features.manual_model_selection) bullets.push("Choose your AI model");
  if (limits.features.premium_models) bullets.push("Premium models (GPT-4o, Gemini 2.5 Pro)");
  if (limits.features.simulations) bullets.push("Interactive simulations");
  if (limits.features.flashcards) bullets.push("Flashcards and advanced quizzes");
  if (limits.maxUploadMb > 0) bullets.push(`Upload notes up to ${limits.maxUploadMb} MB`);
  return bullets;
}

/** Seeds the four tier plans once, so the admin has rows to edit immediately. */
export async function ensureDefaultPlans(createdBy?: string) {
  const count = await Plan.countDocuments();
  if (count > 0) return;
  for (const doc of defaultPlanDocs()) {
    await Plan.updateOne(
      { slug: doc.slug },
      { $setOnInsert: { ...doc, createdBy: createdBy && Types.ObjectId.isValid(createdBy) ? createdBy : undefined } },
      { upsert: true },
    );
  }
}

export async function listPublicPlans(): Promise<PublicPlan[]> {
  const docs = await Plan.find({ active: true }).sort({ position: 1, createdAt: 1 }).lean();
  if (!docs.length) return defaultPlanDocs().map((doc) => publicPlan(doc));
  return docs.map((doc) => publicPlan(doc));
}

export async function listAdminPlans(adminId: string) {
  await ensureDefaultPlans(adminId);
  const docs = await Plan.find().sort({ position: 1, createdAt: 1 }).lean();
  return docs.map((doc) => ({ ...publicPlan(doc), createdAt: doc.createdAt, updatedAt: doc.updatedAt }));
}

export interface PlanInput {
  name: string;
  tagline?: string;
  description?: string;
  tier: PlanId;
  priceLabel?: string;
  amountMinor?: number | null;
  currency?: string;
  interval?: IPlan["interval"];
  features?: string[];
  badge?: string;
  highlight?: boolean;
  active?: boolean;
  ctaLabel?: string;
  checkoutUrl?: string;
}

export async function createPlan(adminId: string, input: PlanInput) {
  const base = slugify(input.name) || "plan";
  let slug = base;
  for (let n = 2; await Plan.countDocuments({ slug }); n += 1) slug = `${base}-${n}`;
  const position = ((await Plan.findOne().sort({ position: -1 }).lean())?.position ?? 0) + 1;
  const doc = await Plan.create({
    ...input,
    slug,
    position,
    features: input.features ?? featureBullets(input.tier),
    createdBy: Types.ObjectId.isValid(adminId) ? adminId : undefined,
  });
  return publicPlan(doc.toObject());
}

export async function updatePlan(id: string, input: Partial<PlanInput>) {
  if (!Types.ObjectId.isValid(id)) throw Object.assign(new Error("Invalid plan"), { status: 400 });
  const doc = await Plan.findByIdAndUpdate(id, { $set: input }, { new: true }).lean();
  if (!doc) throw Object.assign(new Error("Plan not found"), { status: 404 });
  return publicPlan(doc);
}

export async function deletePlan(id: string) {
  if (!Types.ObjectId.isValid(id)) throw Object.assign(new Error("Invalid plan"), { status: 400 });
  const doc = await Plan.findByIdAndDelete(id).lean();
  if (!doc) throw Object.assign(new Error("Plan not found"), { status: 404 });
  return { deleted: true };
}

/** Moves a plan up or down in the storefront order. */
export async function movePlan(id: string, direction: "up" | "down") {
  if (!Types.ObjectId.isValid(id)) throw Object.assign(new Error("Invalid plan"), { status: 400 });
  const all = await Plan.find().sort({ position: 1, createdAt: 1 });
  const index = all.findIndex((plan) => String(plan._id) === id);
  if (index < 0) throw Object.assign(new Error("Plan not found"), { status: 404 });
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= all.length) return { moved: false };
  const reordered = [...all];
  [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
  await Promise.all(reordered.map((plan, position) => Plan.updateOne({ _id: plan._id }, { $set: { position } })));
  return { moved: true };
}

/** Tiers the admin may attach a plan to, used by the admin form. */
export function planTiers() {
  return PLANS.map((id) => ({ id, name: PLAN_ENTITLEMENTS[id].name, rank: PLAN_ENTITLEMENTS[id].rank }));
}

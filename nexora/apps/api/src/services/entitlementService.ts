import {
  buildEntitlementState,
  dailyLimitDenial,
  featureDenialReason,
  normalizePlan,
  planCanSelectModels,
  planCanUseModel,
  planEntitlements,
  type EntitlementState,
  type PlanFeature,
  type PlanId,
  type UsageSnapshot,
} from "@nexora/shared";
import { AiUsage } from "../models/Tutor.js";
import { TutorDailyCounter } from "../models/LearningEngine.js";
import { User } from "../models/User.js";
import { badRequest, forbidden } from "../utils/response.js";
import env from "../config/env.js";

export const usageDay = (now: Date = new Date()) => now.toISOString().slice(0, 10);

/** The plan on the user record is authoritative; unknown/legacy values are Free. */
export async function getUserPlan(userId: string): Promise<PlanId> {
  const user = await User.findById(userId).select("plan").lean();
  return normalizePlan(user?.plan);
}

/**
 * Free-tier AI messages keep honouring the legacy `AI_DAILY_LIMIT` environment
 * value so an operator can tighten the free allowance without a deploy. Paid
 * plans use their configured allowance and are additionally capped by the env
 * value when it is higher than the plan (never the other way round).
 */
export function effectiveDailyAiLimit(plan: unknown, envLimit: number = env.AI_DAILY_LIMIT): number {
  const planLimit = planEntitlements(plan).dailyAiMessages;
  if (normalizePlan(plan) === "free") return Math.min(planLimit, Math.max(1, envLimit));
  return planLimit;
}

export async function getUsageSnapshot(userId: string, plan?: unknown): Promise<UsageSnapshot> {
  const day = usageDay();
  const [ai, counter] = await Promise.all([
    AiUsage.findOne({ user: userId, day }).lean(),
    TutorDailyCounter.findOne({ user: userId, day }).lean(),
  ]);
  const resolved = plan === undefined ? await getUserPlan(userId) : plan;
  return {
    aiMessages: ai?.count ?? 0,
    visualLessons: counter?.visualLessons ?? 0,
    quizSubmissions: counter?.quizSubmissions ?? 0,
  };
}

export async function getEntitlementState(userId: string, plan?: PlanId): Promise<EntitlementState> {
  const resolved = plan ?? (await getUserPlan(userId));
  const usage = await getUsageSnapshot(userId, resolved);
  const state = buildEntitlementState(resolved, usage);
  return { ...state, limits: { ...state.limits, dailyAiMessages: effectiveDailyAiLimit(resolved) } };
}

export function planDenial(plan: unknown, feature: PlanFeature): string | null {
  return featureDenialReason(plan, feature);
}

export async function assertPlanFeature(plan: unknown, feature: PlanFeature): Promise<void> {
  const denial = featureDenialReason(plan, feature);
  if (denial) throw forbidden(denial);
}

/**
 * Atomically consumes one unit of a daily allowance. The increment happens
 * first so two simultaneous requests cannot both slip past the limit; it is
 * rolled back when the limit would be exceeded.
 */
export async function consumeDailyAllowance(
  userId: string,
  kind: keyof UsageSnapshot,
  plan?: unknown,
): Promise<void> {
  const resolved = plan ?? (await getUserPlan(userId));
  const day = usageDay();
  if (kind === "aiMessages") {
    const limit = effectiveDailyAiLimit(resolved);
    const usage = await AiUsage.findOneAndUpdate(
      { user: userId, day },
      { $inc: { count: 1 } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    if (usage.count > limit) {
      await AiUsage.updateOne({ _id: usage._id }, { $inc: { count: -1 } });
      throw badRequest(dailyLimitDenial(resolved, "aiMessages", limit) ?? "Daily AI tutor limit reached.");
    }
    return;
  }
  const field = kind === "visualLessons" ? "visualLessons" : "quizSubmissions";
  const limit =
    kind === "visualLessons"
      ? planEntitlements(resolved).dailyVisualLessons
      : planEntitlements(resolved).dailyQuizSubmissions;
  const counter = await TutorDailyCounter.findOneAndUpdate(
    { user: userId, day },
    { $inc: { [field]: 1 } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  const used = kind === "visualLessons" ? counter.visualLessons : counter.quizSubmissions;
  if (used > limit) {
    await TutorDailyCounter.updateOne({ _id: counter._id }, { $inc: { [field]: -1 } });
    throw badRequest(dailyLimitDenial(resolved, kind, limit) ?? "Daily limit reached.");
  }
}

/** Pure guard used by routes and tests: manual model choice is a paid capability. */
export function modelSelectionDenial(plan: unknown, requestedModel: string | undefined, defaultModel: string): string | null {
  if (!requestedModel || requestedModel === defaultModel) return null;
  if (!planCanSelectModels(plan)) {
    return `Choosing a specific AI model is not included in the ${planEntitlements(plan).name} plan. Upgrade to Go to select models.`;
  }
  if (!planCanUseModel(plan, requestedModel)) {
    return `${requestedModel} is not available on the ${planEntitlements(plan).name} plan.`;
  }
  return null;
}

/**
 * Reasoning allowance. Deep explanations are metered per plan in rolling
 * windows: Free resets daily, Pro every 12 hours, Plus every 6 hours. The
 * increment happens first so two requests cannot slip past the limit together.
 */
export function reasoningWindow(plan: unknown, now: Date = new Date()) {
  const { reasoningPerDay, reasoningResetHours } = planEntitlements(plan);
  const windowMs = Math.max(1, reasoningResetHours) * 3_600_000;
  const index = Math.floor(now.getTime() / windowMs);
  return {
    limit: reasoningPerDay,
    resetHours: reasoningResetHours,
    key: `${reasoningResetHours}h-${index}`,
    resetsAt: new Date((index + 1) * windowMs),
  };
}

export async function getReasoningUsage(userId: string, plan: unknown) {
  const window = reasoningWindow(plan);
  const counter = await TutorDailyCounter.findOne({ user: userId, day: `reasoning:${window.key}` }).lean();
  const used = counter?.reasoning ?? 0;
  return { used, limit: window.limit, remaining: Math.max(0, window.limit - used), resetHours: window.resetHours, resetsAt: window.resetsAt };
}

export async function consumeReasoningBudget(userId: string, plan?: unknown) {
  const resolved = plan ?? (await getUserPlan(userId));
  const window = reasoningWindow(resolved);
  const counter = await TutorDailyCounter.findOneAndUpdate(
    { user: userId, day: `reasoning:${window.key}` },
    { $inc: { reasoning: 1 } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  if (counter.reasoning > window.limit) {
    await TutorDailyCounter.updateOne({ _id: counter._id }, { $inc: { reasoning: -1 } });
    throw Object.assign(new Error(
      `You have used all ${window.limit} deep-reasoning explanations for now. Your allowance resets in ${window.resetHours} hour${window.resetHours === 1 ? "" : "s"} — Go, Pro and Plus reset sooner and allow more.`,
    ), { status: 429 });
  }
  return { used: counter.reasoning, limit: window.limit, remaining: Math.max(0, window.limit - counter.reasoning), resetsAt: window.resetsAt };
}

export function assertModelSelection(plan: unknown, requestedModel: string | undefined, defaultModel: string): void {
  const denial = modelSelectionDenial(plan, requestedModel, defaultModel);
  if (denial) throw forbidden(denial);
}

export function assertPremiumModel(plan: unknown, model: string, isPremium: boolean): void {
  if (isPremium && !planEntitlements(plan).features.premium_models) {
    throw forbidden(`Premium AI models are not included in the ${planEntitlements(plan).name} plan.`);
  }
}

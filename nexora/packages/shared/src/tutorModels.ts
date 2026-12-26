import { normalizePlan, planEntitlements, type PlanId } from "./plans.js";

/**
 * Model policy — who may use which model.
 *
 * The catalogue is deliberately small and explicit: the platform decides what a
 * plan can reach, the browser only ever sends a *preference* that the server
 * validates. Free users do not choose at all; they are assigned a capable,
 * inexpensive default (Qwen, with Gemini as the platform-level fallback), while
 * paid tiers unlock larger Qwen models, DeepSeek, Gemini and GPT.
 *
 * Visual explanation does not depend on these models: diagrams, charts, images,
 * formulas and animations are produced by Nexora from validated structured
 * output, so a Free lesson is still visual.
 */

export type TutorProvider = "openrouter" | "gemini" | "openai";

export interface TutorModelOption {
  /** Provider-side model id (OpenRouter id or provider id). */
  id: string;
  name: string;
  provider: TutorProvider;
  /** One line shown under the name in the picker. */
  summary: string;
  /** Plans that may select (or be assigned) this model. */
  plans: PlanId[];
  /** Reasoning models are additionally metered by the reasoning allowance. */
  reasoning: boolean;
  /** Premium models are what Free/Go do not get. */
  premium: boolean;
}

export const TUTOR_MODEL_CATALOGUE: TutorModelOption[] = [
  {
    id: "qwen/qwen-2.5-7b-instruct",
    name: "Qwen 2.5 7B",
    provider: "openrouter",
    summary: "Fast default for everyday explanations",
    plans: ["free", "go", "pro", "plus"],
    reasoning: false,
    premium: false,
  },
  {
    id: "google/gemini-2.0-flash-001",
    name: "Gemini 2.0 Flash",
    provider: "gemini",
    summary: "Quick answers with strong diagrams",
    plans: ["free", "go", "pro", "plus"],
    reasoning: false,
    premium: false,
  },
  {
    id: "qwen/qwen-2.5-72b-instruct",
    name: "Qwen 2.5 72B",
    provider: "openrouter",
    summary: "Longer, more careful explanations",
    plans: ["go", "pro", "plus"],
    reasoning: false,
    premium: false,
  },
  {
    id: "deepseek/deepseek-chat-v3.1",
    name: "DeepSeek V3",
    provider: "openrouter",
    summary: "Step-by-step maths and science reasoning",
    plans: ["pro", "plus"],
    reasoning: true,
    premium: true,
  },
  {
    id: "openai/gpt-4o-mini",
    name: "GPT-4o mini",
    provider: "openai",
    summary: "Balanced reasoning and speed",
    plans: ["pro", "plus"],
    reasoning: true,
    premium: true,
  },
  {
    id: "openai/gpt-4o",
    name: "GPT-4o",
    provider: "openai",
    summary: "Highest-quality explanations",
    plans: ["plus"],
    reasoning: true,
    premium: true,
  },
  {
    id: "google/gemini-2.5-pro",
    name: "Gemini 2.5 Pro",
    provider: "gemini",
    summary: "Deep reasoning with visual breakdowns",
    plans: ["plus"],
    reasoning: true,
    premium: true,
  },
];

/** Models a plan may be assigned or choose, cheapest first. */
export function modelsForPlan(plan: unknown): TutorModelOption[] {
  const resolved = normalizePlan(plan);
  return TUTOR_MODEL_CATALOGUE.filter((model) => model.plans.includes(resolved));
}

/** The model the platform assigns when the student has not chosen one. */
export function defaultModelForPlan(plan: unknown): TutorModelOption {
  return modelsForPlan(plan)[0] ?? TUTOR_MODEL_CATALOGUE[0];
}

export function findTutorModel(id: string | undefined | null): TutorModelOption | undefined {
  if (!id) return undefined;
  return TUTOR_MODEL_CATALOGUE.find((model) => model.id === id);
}

/** True when the plan is allowed to use (or select) this exact model. */
export function planCanUseModel(plan: unknown, modelId: string | undefined | null): boolean {
  const model = findTutorModel(modelId);
  if (!model) return false;
  return model.plans.includes(normalizePlan(plan));
}

/** Choosing any model at all is a paid capability (Go and above). */
export function planCanSelectModels(plan: unknown): boolean {
  return planEntitlements(plan).features.manual_model_selection === true;
}

export interface ResolvedTutorModel {
  /** Model the server will actually call. */
  model: string;
  /** True when the student's preference was honoured. */
  honoured: boolean;
  /** Human reason when a preference was ignored (never thrown to the client). */
  note?: string;
}

/**
 * Resolves the model a request should use. A preference is honoured only when
 * the plan may select models *and* the catalogue allows that model on the plan;
 * anything else silently falls back to the plan default, so a stale or tampered
 * value can never break a lesson.
 */
export function resolveTutorModelForPlan(plan: unknown, requested?: string | null): ResolvedTutorModel {
  const fallback = defaultModelForPlan(plan);
  if (!requested) return { model: fallback.id, honoured: false };
  if (!planCanSelectModels(plan)) return { model: fallback.id, honoured: false, note: "Model choice is available from the Go plan." };
  if (!planCanUseModel(plan, requested)) return { model: fallback.id, honoured: false, note: "That model is not available on this plan." };
  return { model: requested, honoured: true };
}

/** Plan-facing summary used by the model picker and upgrade prompts. */
export function modelPolicyForPlan(plan: unknown) {
  const resolved = normalizePlan(plan);
  const entitlements = planEntitlements(resolved);
  return {
    plan: resolved,
    selection: planCanSelectModels(resolved),
    defaultModel: defaultModelForPlan(resolved).id,
    models: modelsForPlan(resolved).map((model) => ({
      id: model.id,
      name: model.name,
      provider: model.provider,
      summary: model.summary,
      reasoning: model.reasoning,
      premium: model.premium,
      isDefault: model.id === defaultModelForPlan(resolved).id,
    })),
    reasoning: {
      perWindow: entitlements.reasoningPerDay,
      resetHours: entitlements.reasoningResetHours,
    },
  };
}

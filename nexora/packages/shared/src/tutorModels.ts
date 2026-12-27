import { normalizePlan, planEntitlements, type PlanId } from "./plans.js";

/**
 * Model policy — who may use which model.
 *
 * For now the tutor is deliberately Gemini-first: every plan is served by the
 * cheap, fast Gemini Flash family, and the stronger models are only reachable on
 * the higher plans. That keeps tutoring affordable at scale while still giving
 * students the models that are best at structured visual explanation.
 *
 * Visual explanation never depends on these models: diagrams, charts, images,
 * formulas and animations are produced by Nexora from validated structured
 * output. The image-capable Gemini models are used by the platform to draw the
 * one illustration a lesson may ask for — see `imageModelForPlan`.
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
  /** The model can draw original illustrations from a text description. */
  images: boolean;
  /**
   * Image-only models are never used to write an answer; they are listed so the
   * picker can show which model draws the lesson illustration.
   */
  imageOnly?: boolean;
  /** Plans this model is assigned as the automatic default. */
  defaultFor?: PlanId[];
}

export const TUTOR_MODEL_CATALOGUE: TutorModelOption[] = [
  {
    id: "google/gemini-2.5-flash-lite",
    name: "Gemini 2.5 Flash Lite",
    provider: "gemini",
    summary: "Fastest, cheapest explanations — the everyday default",
    plans: ["free", "go", "pro", "plus"],
    reasoning: false,
    premium: false,
    images: false,
    defaultFor: ["free", "go"],
  },
  {
    id: "google/gemini-2.5-flash",
    name: "Gemini 2.5 Flash",
    provider: "gemini",
    summary: "Balanced speed and depth, strong diagrams",
    plans: ["free", "go", "pro", "plus"],
    reasoning: false,
    premium: false,
    images: false,
    defaultFor: ["pro", "plus"],
  },
  {
    id: "google/gemini-2.5-flash-image",
    name: "Gemini 2.5 Flash Image",
    provider: "gemini",
    summary: "Draws the original illustration for a lesson",
    plans: ["go", "pro", "plus"],
    reasoning: false,
    premium: false,
    images: true,
    imageOnly: true,
  },
  {
    id: "google/gemini-2.5-pro",
    name: "Gemini 2.5 Pro",
    provider: "gemini",
    summary: "Deepest reasoning with visual breakdowns",
    plans: ["pro", "plus"],
    reasoning: true,
    premium: true,
    images: false,
  },
];

/** Chat models a plan may be assigned or choose, cheapest first. */
export function modelsForPlan(plan: unknown): TutorModelOption[] {
  const resolved = normalizePlan(plan);
  return TUTOR_MODEL_CATALOGUE.filter((model) => !model.imageOnly && model.plans.includes(resolved));
}

/** The model the platform assigns when the student has not chosen one. */
export function defaultModelForPlan(plan: unknown): TutorModelOption {
  const resolved = normalizePlan(plan);
  const models = modelsForPlan(resolved);
  return models.find((model) => model.defaultFor?.includes(resolved)) ?? models[0] ?? TUTOR_MODEL_CATALOGUE[0];
}

/**
 * The image model the platform uses to draw a lesson illustration, or undefined
 * when the plan does not include generated illustrations.
 */
export function imageModelForPlan(plan: unknown): TutorModelOption | undefined {
  const resolved = normalizePlan(plan);
  if (!planEntitlements(resolved).features.images) return undefined;
  return TUTOR_MODEL_CATALOGUE.find((model) => model.images && model.plans.includes(resolved));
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
  // Image-only models draw illustrations; they never write the answer.
  if (findTutorModel(requested)?.imageOnly) return { model: fallback.id, honoured: false, note: "That model draws illustrations; it does not answer questions." };
  if (!planCanUseModel(plan, requested)) return { model: fallback.id, honoured: false, note: "That model is not available on this plan." };
  return { model: requested, honoured: true };
}

/** Plan-facing summary used by the model picker and upgrade prompts. */
export function modelPolicyForPlan(plan: unknown) {
  const resolved = normalizePlan(plan);
  const entitlements = planEntitlements(resolved);
  const imageModel = imageModelForPlan(resolved);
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
      images: model.images,
      isDefault: model.id === defaultModelForPlan(resolved).id,
    })),
    imageModel: imageModel ? { id: imageModel.id, name: imageModel.name } : null,
    reasoning: {
      perWindow: entitlements.reasoningPerDay,
      resetHours: entitlements.reasoningResetHours,
    },
  };
}

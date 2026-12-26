/**
 * Subscription plan configuration (single source of truth).
 *
 * IMPORTANT: this repository previously had no billing/plan configuration at
 * all. The Cognito-style Free/Go/Pro/Plus ladder described by the product spec
 * is defined here once, and both the API (enforcement) and the web app (UI)
 * read from it. No prices live in this file on purpose — pricing is owned by
 * the billing provider and must not be invented by the application. When real
 * subscription records arrive, only `planForUser`/the `User.plan` field needs to
 * be kept in sync with the billing webhook.
 */

export const PLANS = ["free", "go", "pro", "plus"] as const;
export type PlanId = (typeof PLANS)[number];

export type PlanFeature =
  | "visual_lessons"
  | "interactive_blocks"
  | "simulations"
  | "quizzes"
  | "advanced_quizzes"
  | "flashcards"
  | "charts"
  | "diagrams"
  | "images"
  | "formulas"
  | "manual_model_selection"
  | "premium_models"
  | "save_lessons"
  | "bookmarks"
  | "uploads"
  | "voice_tutor"
  | "lesson_history";

export interface PlanEntitlements {
  /** Human label, e.g. "Go". */
  name: string;
  /** Ordering used by upgrade prompts. */
  rank: number;
  /** Short marketing description (no prices). */
  tagline: string;
  /** AI tutor messages per rolling day. */
  dailyAiMessages: number;
  /** Structured visual lessons per day. */
  dailyVisualLessons: number;
  /** Quiz submissions (lesson knowledge checks) per day. */
  dailyQuizSubmissions: number;
  /** Deep reasoning explanations allowed per reset window. */
  reasoningPerDay: number;
  /** How often the reasoning allowance resets (hours). Higher plans reset sooner. */
  reasoningResetHours: number;
  /** Maximum structured blocks accepted in one generated lesson. */
  maxBlocksPerLesson: number;
  /** Maximum characters of AI lesson JSON accepted. */
  maxLessonCharacters: number;
  /** Days of lesson history retained/shown. */
  historyDays: number;
  /** Maximum attachment size in MB (0 = uploads disabled). */
  maxUploadMb: number;
  /** Quiz question types available on this plan. */
  quizTypes: string[];
  features: Record<PlanFeature, boolean>;
}

const baseFeatures: Record<PlanFeature, boolean> = {
  visual_lessons: true,
  // Interactive blocks (steppers, tabs, comparisons, hotspot diagrams) are
  // rendered by Nexora's own components, so Free students get them too. Only
  // the physics simulations stay on paid tiers.
  interactive_blocks: true,
  simulations: false,
  quizzes: false,
  advanced_quizzes: false,
  flashcards: false,
  // Visual explanation is a Nexora capability, not a model capability: every
  // plan — including Free — receives diagrams, charts, images and formulas,
  // because the platform renders them from validated structured output rather
  // than relying on whatever model happens to support images.
  charts: true,
  diagrams: true,
  images: true,
  formulas: true,
  // Free users are assigned a model automatically; choosing one is a paid
  // capability (Go and above).
  manual_model_selection: false,
  premium_models: false,
  save_lessons: false,
  bookmarks: false,
  uploads: false,
  voice_tutor: true,
  lesson_history: false,
};

export const PLAN_ENTITLEMENTS: Record<PlanId, PlanEntitlements> = {
  free: {
    name: "Free",
    rank: 0,
    tagline: "Basic AI explanations with a taste of visual learning.",
    dailyAiMessages: 20,
    dailyVisualLessons: 5,
    dailyQuizSubmissions: 2,
    reasoningPerDay: 3,
    reasoningResetHours: 24,
    maxBlocksPerLesson: 12,
    maxLessonCharacters: 24000,
    historyDays: 3,
    maxUploadMb: 0,
    quizTypes: ["multiple_choice", "true_false"],
    features: { ...baseFeatures },
  },
  go: {
    name: "Go",
    rank: 1,
    tagline: "All standard learning features, with a generous AI allowance.",
    dailyAiMessages: 150,
    dailyVisualLessons: 40,
    dailyQuizSubmissions: 25,
    reasoningPerDay: 25,
    reasoningResetHours: 24,
    maxBlocksPerLesson: 32,
    maxLessonCharacters: 48000,
    historyDays: 30,
    maxUploadMb: 5,
    quizTypes: ["multiple_choice", "multiple_select", "true_false", "fill_blank", "matching", "ordering", "short_answer"],
    features: {
      ...baseFeatures,
      simulations: true,
      quizzes: true,
      advanced_quizzes: true,
      flashcards: true,
      charts: true,
      diagrams: true,
      images: true,
      save_lessons: true,
      bookmarks: true,
      uploads: true,
      lesson_history: true,
      manual_model_selection: true,
    },
  },
  pro: {
    name: "Pro",
    rank: 2,
    tagline: "Higher limits and advanced learning tools for serious study.",
    dailyAiMessages: 400,
    dailyVisualLessons: 120,
    dailyQuizSubmissions: 80,
    reasoningPerDay: 80,
    reasoningResetHours: 12,
    maxBlocksPerLesson: 40,
    maxLessonCharacters: 60000,
    historyDays: 180,
    maxUploadMb: 10,
    quizTypes: ["multiple_choice", "multiple_select", "true_false", "fill_blank", "matching", "ordering", "short_answer"],
    features: {
      ...baseFeatures,
      simulations: true,
      quizzes: true,
      advanced_quizzes: true,
      flashcards: true,
      charts: true,
      diagrams: true,
      images: true,
      save_lessons: true,
      bookmarks: true,
      uploads: true,
      lesson_history: true,
      manual_model_selection: true,
      premium_models: true,
    },
  },
  plus: {
    name: "Plus",
    rank: 3,
    tagline: "The highest AI allowance and every learning capability.",
    dailyAiMessages: 900,
    dailyVisualLessons: 300,
    dailyQuizSubmissions: 200,
    reasoningPerDay: 200,
    reasoningResetHours: 6,
    maxBlocksPerLesson: 40,
    maxLessonCharacters: 60000,
    historyDays: 3650,
    maxUploadMb: 15,
    quizTypes: ["multiple_choice", "multiple_select", "true_false", "fill_blank", "matching", "ordering", "short_answer"],
    features: {
      ...baseFeatures,
      simulations: true,
      quizzes: true,
      advanced_quizzes: true,
      flashcards: true,
      charts: true,
      diagrams: true,
      images: true,
      save_lessons: true,
      bookmarks: true,
      uploads: true,
      lesson_history: true,
      manual_model_selection: true,
      premium_models: true,
    },
  },
};

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === "string" && (PLANS as readonly string[]).includes(value);
}

/** Unknown/legacy users fall back to Free — never to a paid tier. */
export function normalizePlan(value: unknown): PlanId {
  return isPlanId(value) ? value : "free";
}

export function planEntitlements(plan: unknown): PlanEntitlements {
  return PLAN_ENTITLEMENTS[normalizePlan(plan)];
}

export function planHasFeature(plan: unknown, feature: PlanFeature): boolean {
  return planEntitlements(plan).features[feature] === true;
}

export function planRank(plan: unknown): number {
  return planEntitlements(plan).rank;
}

export function planAllowsQuizType(plan: unknown, type: string): boolean {
  return (planEntitlements(plan).quizTypes as readonly string[]).includes(type);
}

/** Null when allowed, otherwise the reason to show the student. */
export function featureDenialReason(plan: unknown, feature: PlanFeature): string | null {
  const entitlements = planEntitlements(plan);
  if (entitlements.features[feature]) return null;
  const label = FEATURE_LABELS[feature] ?? feature;
  const upgrade = PLANS.find((p) => PLAN_ENTITLEMENTS[p].features[feature]);
  return `${label} is not included in the ${entitlements.name} plan${upgrade ? ` — upgrade to ${PLAN_ENTITLEMENTS[upgrade].name} to use it` : ""}.`;
}

export const FEATURE_LABELS: Record<PlanFeature, string> = {
  visual_lessons: "Visual lessons",
  interactive_blocks: "Interactive learning blocks",
  simulations: "Interactive simulations",
  quizzes: "Quizzes",
  advanced_quizzes: "Advanced question types",
  flashcards: "Flashcards",
  charts: "Charts",
  diagrams: "Diagrams",
  images: "Illustrations",
  formulas: "Equation rendering",
  manual_model_selection: "Manual AI model selection",
  premium_models: "Premium AI models",
  save_lessons: "Saved lessons",
  bookmarks: "Bookmarked explanations",
  uploads: "File uploads",
  voice_tutor: "Voice tutor",
  lesson_history: "Learning history",
};

/** Public, price-free plan catalogue for the web app. */
export function publicPlanCatalogue() {
  return PLANS.map((id) => {
    const e = PLAN_ENTITLEMENTS[id];
    return {
      id,
      name: e.name,
      rank: e.rank,
      tagline: e.tagline,
      limits: {
        dailyAiMessages: e.dailyAiMessages,
        dailyVisualLessons: e.dailyVisualLessons,
        dailyQuizSubmissions: e.dailyQuizSubmissions,
        maxBlocksPerLesson: e.maxBlocksPerLesson,
        maxUploadMb: e.maxUploadMb,
        historyDays: e.historyDays,
      },
      features: e.features,
      quizTypes: e.quizTypes,
    };
  });
}

/** Per-block-type capability required by the renderer/API filter. */
export const BLOCK_FEATURE_GATE: Record<string, PlanFeature> = {
  heading: "visual_lessons",
  paragraph: "visual_lessons",
  text: "visual_lessons",
  definition: "visual_lessons",
  key_point: "visual_lessons",
  example: "visual_lessons",
  warning: "visual_lessons",
  tip: "visual_lessons",
  formula: "formulas",
  summary: "visual_lessons",
  image: "images",
  diagram: "diagrams",
  chart: "charts",
  comparison: "interactive_blocks",
  badge_list: "visual_lessons",
  component_list: "visual_lessons",
  stepper: "interactive_blocks",
  steps: "visual_lessons",
  accordion: "interactive_blocks",
  tabs: "interactive_blocks",
  interactive_diagram: "diagrams",
  simulation: "simulations",
  quiz: "quizzes",
  flashcards: "flashcards",
};

export interface UsageSnapshot {
  aiMessages: number;
  visualLessons: number;
  quizSubmissions: number;
}

export interface EntitlementState {
  plan: PlanId;
  name: string;
  rank: number;
  features: Record<PlanFeature, boolean>;
  quizTypes: string[];
  limits: {
    dailyAiMessages: number;
    dailyVisualLessons: number;
    dailyQuizSubmissions: number;
    maxBlocksPerLesson: number;
    maxUploadMb: number;
    historyDays: number;
  };
  usage: UsageSnapshot;
  remaining: UsageSnapshot;
  resetAt: string;
}

/** Pure helper shared by the API response and tests. */
export function buildEntitlementState(plan: unknown, usage: UsageSnapshot, now: Date = new Date()): EntitlementState {
  const id = normalizePlan(plan);
  const e = PLAN_ENTITLEMENTS[id];
  const reset = new Date(now);
  reset.setUTCHours(24, 0, 0, 0);
  return {
    plan: id,
    name: e.name,
    rank: e.rank,
    features: e.features,
    quizTypes: e.quizTypes,
    limits: {
      dailyAiMessages: e.dailyAiMessages,
      dailyVisualLessons: e.dailyVisualLessons,
      dailyQuizSubmissions: e.dailyQuizSubmissions,
      maxBlocksPerLesson: e.maxBlocksPerLesson,
      maxUploadMb: e.maxUploadMb,
      historyDays: e.historyDays,
    },
    usage: { ...usage },
    remaining: {
      aiMessages: Math.max(0, e.dailyAiMessages - usage.aiMessages),
      visualLessons: Math.max(0, e.dailyVisualLessons - usage.visualLessons),
      quizSubmissions: Math.max(0, e.dailyQuizSubmissions - usage.quizSubmissions),
    },
    resetAt: reset.toISOString(),
  };
}

/** Returns the error copy when a daily limit is exhausted (null when there is room). */
export function dailyLimitDenial(plan: unknown, kind: keyof UsageSnapshot, used: number): string | null {
  const e = planEntitlements(plan);
  const limits: Record<keyof UsageSnapshot, number> = {
    aiMessages: e.dailyAiMessages,
    visualLessons: e.dailyVisualLessons,
    quizSubmissions: e.dailyQuizSubmissions,
  };
  const nouns: Record<keyof UsageSnapshot, string> = {
    aiMessages: "AI tutor messages",
    visualLessons: "visual lessons",
    quizSubmissions: "quiz submissions",
  };
  if (used < limits[kind]) return null;
  return `You have used all ${limits[kind]} ${nouns[kind]} included in the ${e.name} plan today. Your allowance resets at midnight UTC.`;
}

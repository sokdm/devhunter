import { api } from "./api";

export interface PlanCard {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  tier: "free" | "go" | "pro" | "plus";
  tierName: string;
  priceLabel: string;
  amountMinor: number | null;
  currency: string | null;
  interval: "month" | "year" | "one_time" | "none";
  intervalLabel: string;
  features: string[];
  badge: string;
  highlight: boolean;
  ctaLabel: string;
  checkoutUrl: string;
  checkoutEnabled: boolean;
  limits: {
    dailyAiMessages: number;
    dailyVisualLessons: number;
    dailyQuizSubmissions: number;
    maxBlocksPerLesson: number;
    maxUploadMb: number;
    historyDays: number;
    reasoningPerDay: number;
    reasoningResetHours: number;
  };
  capabilities: Record<string, boolean>;
  active: boolean;
  position: number;
}

/**
 * The plan catalogue an administrator publishes. Nothing is cached in the client
 * beyond a short module cache, so a plan added in the admin console shows up on
 * the landing page and dashboard without a deploy.
 */
const TTL_MS = 30_000;
let cached: { plans: PlanCard[]; at: number } | null = null;

export async function fetchPlans(options: { force?: boolean } = {}): Promise<PlanCard[]> {
  if (!options.force && cached && Date.now() - cached.at < TTL_MS) return cached.plans;
  const result = await api.get<{ plans: PlanCard[] }>("/plans");
  const plans = Array.isArray(result?.plans) ? result.plans : [];
  cached = { plans, at: Date.now() };
  return plans;
}

export function invalidatePlans() {
  cached = null;
}

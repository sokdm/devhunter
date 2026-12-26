import { Router } from "express";
import { z } from "zod";
import { Types } from "mongoose";
import { PLANS, type PlanId } from "@nexora/shared";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { audit } from "../services/moderationService.js";
import { send } from "../utils/response.js";
import { createPlan, deletePlan, listAdminPlans, movePlan, planTiers, publicPlan, updatePlan } from "../services/planService.js";
import { Plan } from "../models/Plan.js";

/**
 * Plan management. Prices are entered by an administrator and never generated
 * by the application; `checkoutUrl` stays optional until a payment gateway is
 * connected, so the storefront can advertise a plan before billing exists.
 */
export const adminPlansRouter = Router();
adminPlansRouter.use(requireAuth, requirePermission("admin:read"));

const planBody = z.object({
  name: z.string().trim().min(2).max(60),
  tagline: z.string().trim().max(160).optional(),
  description: z.string().trim().max(600).optional(),
  tier: z.enum(PLANS),
  priceLabel: z.string().trim().max(40).optional(),
  amountMinor: z.number().int().min(0).max(100_000_000).nullable().optional(),
  currency: z.string().trim().length(3).optional(),
  interval: z.enum(["month", "year", "one_time", "none"]).optional(),
  features: z.array(z.string().trim().min(1).max(120)).max(12).optional(),
  badge: z.string().trim().max(40).optional(),
  highlight: z.boolean().optional(),
  active: z.boolean().optional(),
  ctaLabel: z.string().trim().max(40).optional(),
  checkoutUrl: z.union([z.string().trim().url().max(500), z.literal("")]).optional(),
});

adminPlansRouter.get("/plans", async (req, res, next) => {
  try {
    return send(res, { plans: await listAdminPlans(req.user!.id), tiers: planTiers() });
  } catch (e) { next(e); }
});

adminPlansRouter.post("/plans", requirePermission("admin:write"), validateBody(planBody), async (req, res, next) => {
  try {
    const plan = await createPlan(req.user!.id, req.body as Parameters<typeof createPlan>[1]);
    await audit(new Types.ObjectId(req.user!.id), "plan.create", "plan", plan.id, { slug: plan.slug, tier: plan.tier });
    return send(res, plan, 201);
  } catch (e) { next(e); }
});

const planPatch = planBody.partial();

adminPlansRouter.patch("/plans/:id", requirePermission("admin:write"), validateBody(planPatch), async (req, res, next) => {
  try {
    const plan = await updatePlan(req.params.id, req.body as Parameters<typeof updatePlan>[1]);
    await audit(new Types.ObjectId(req.user!.id), "plan.update", "plan", req.params.id, { changes: Object.keys(req.body as object) });
    return send(res, plan);
  } catch (e) { next(e); }
});

adminPlansRouter.delete("/plans/:id", requirePermission("admin:write"), async (req, res, next) => {
  try {
    const result = await deletePlan(req.params.id);
    await audit(new Types.ObjectId(req.user!.id), "plan.delete", "plan", req.params.id);
    return send(res, result);
  } catch (e) { next(e); }
});

adminPlansRouter.post("/plans/:id/move", requirePermission("admin:write"), validateBody(z.object({ direction: z.enum(["up", "down"]) })), async (req, res, next) => {
  try {
    const result = await movePlan(req.params.id, req.body.direction as "up" | "down");
    return send(res, result);
  } catch (e) { next(e); }
});

/** Live preview for the admin form: how this plan will read on the storefront. */
adminPlansRouter.post("/plans/preview", requirePermission("admin:write"), validateBody(planBody), async (req, res, next) => {
  try {
    const body = req.body as Parameters<typeof createPlan>[1];
    return send(res, publicPlan({
      slug: body.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "plan",
      name: body.name,
      tagline: body.tagline ?? "",
      description: body.description ?? "",
      tier: body.tier as PlanId,
      priceLabel: body.priceLabel ?? "",
      amountMinor: body.amountMinor ?? undefined,
      currency: body.currency,
      interval: body.interval ?? "month",
      features: body.features ?? [],
      badge: body.badge ?? "",
      highlight: Boolean(body.highlight),
      active: body.active ?? true,
      position: 0,
      ctaLabel: body.ctaLabel ?? "",
      checkoutUrl: body.checkoutUrl ?? "",
    }));
  } catch (e) { next(e); }
});

/** Guard used by tests and the UI: a tier must exist before it can be sold. */
adminPlansRouter.get("/plans/tiers", async (_req, res, next) => {
  try { return send(res, planTiers()); } catch (e) { next(e); }
});

export async function planCount() {
  return Plan.countDocuments();
}

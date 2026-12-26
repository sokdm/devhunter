import { Router } from "express";
import { send } from "../utils/response.js";
import { listPublicPlans } from "../services/planService.js";

/**
 * Public plan storefront. Unauthenticated on purpose: the landing page shows the
 * same catalogue a signed-in student sees, so a plan an administrator adds is
 * visible on both immediately.
 */
export const plansRouter = Router();

plansRouter.get("/", async (_req, res, next) => {
  try {
    const plans = await listPublicPlans();
    return send(res, { plans, updatedAt: new Date().toISOString() });
  } catch (e) { next(e); }
});

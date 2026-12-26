import { Router } from "express";
import { paginationSchema } from "@nexora/shared";
import { validateQuery } from "../middleware/validate.js";
import { send, sendPaginated } from "../utils/response.js";
import { Course } from "../models/Course.js";
import { Competition } from "../models/Competition.js";
import { FALLBACK_CATALOG } from "@nexora/shared";
import { ensureStarterCatalog } from "../services/starterCatalog.js";

export const catalogRouter = Router();

catalogRouter.get("/courses", validateQuery(paginationSchema), async (req, res, next) => {
  try {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    // A fresh deployment should still open real lessons: seed the starter
    // catalogue once instead of serving demo cards whose links 404.
    if ((await Course.countDocuments({ isPublished: true })) === 0) await ensureStarterCatalog().catch(() => undefined);
    const courses = await Course.find({ isPublished: true }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean();
    if (courses.length === 0) {
      return sendPaginated(res, FALLBACK_CATALOG.courses.map((c) => ({ ...c, source: "demo" as const })), { page: 1, limit, total: FALLBACK_CATALOG.courses.length });
    }
    return sendPaginated(res, courses.map((c) => ({ ...c, id: String(c._id) })), { page, limit, total: await Course.countDocuments({ isPublished: true }) });
  } catch (e) { next(e); }
});

catalogRouter.get("/competitions", validateQuery(paginationSchema), async (req, res, next) => {
  try {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    const competitions = await Competition.find({ status: { $in: ["upcoming", "live"] } }).sort({ startsAt: 1 }).skip((page - 1) * limit).limit(limit).lean();
    if (competitions.length === 0) {
      return sendPaginated(res, FALLBACK_CATALOG.competitions.map((c) => ({ ...c, source: "demo" as const })), { page: 1, limit, total: FALLBACK_CATALOG.competitions.length });
    }
    return sendPaginated(res, competitions.map((c) => ({ ...c, id: String(c._id) })), { page, limit, total: await Competition.countDocuments({ status: "upcoming" }) });
  } catch (e) { next(e); }
});

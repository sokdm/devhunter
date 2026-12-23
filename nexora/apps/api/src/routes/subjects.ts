import { Router } from "express";
import { subjectCreateSchema } from "@nexora/shared";
import { validateBody } from "../middleware/validate.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { send, sendPaginated } from "../utils/response.js";
import { Subject } from "../models/Subject.js";
import { paginationSchema } from "@nexora/shared";
import { validateQuery } from "../middleware/validate.js";

export const subjectsRouter = Router();
subjectsRouter.get("/", validateQuery(paginationSchema), async (req, res, next) => {
  try {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    const [items, total] = await Promise.all([
      Subject.find({ isActive: true }).sort({ category: 1, name: 1 }).skip((page - 1) * limit).limit(limit).lean(),
      Subject.countDocuments({ isActive: true }),
    ]);
    return sendPaginated(res, items.map((s) => ({ ...s, id: String(s._id) })), { page, limit, total });
  } catch (e) { next(e); }
});
subjectsRouter.post("/", requireAuth, requirePermission("subject:manage"), validateBody(subjectCreateSchema), async (req, res, next) => {
  try {
    const subject = await Subject.create({ ...req.body, createdBy: req.user!.id });
    return send(res, { ...subject.toObject(), id: String(subject._id) }, 201);
  } catch (e) { next(e); }
});
subjectsRouter.patch("/:id", requireAuth, requirePermission("subject:manage"), validateBody(subjectCreateSchema.partial()), async (req, res, next) => {
  try {
    const subject = await Subject.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true }).lean();
    if (!subject) return next(Object.assign(new Error("Subject not found"), { status: 404 }));
    return send(res, { ...subject, id: String(subject._id) });
  } catch (e) { next(e); }
});

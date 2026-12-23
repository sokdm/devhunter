import { Router } from "express";
import { z } from "zod";
import { courseCreateSchema, lessonCreateSchema, moduleCreateSchema } from "@nexora/shared";
import { validateBody } from "../middleware/validate.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { send, sendPaginated } from "../utils/response.js";
import { Course } from "../models/Course.js";
import { Lesson } from "../models/Lesson.js";
import { Module } from "../models/Module.js";
import { Progress } from "../models/Progress.js";
import { slugify } from "@nexora/shared";
import * as learning from "../services/learningService.js";

export const learningRouter = Router();

// ---- Course / module / lesson management (instructor + admin) ----
learningRouter.post("/courses", requireAuth, requirePermission("course:create"), validateBody(courseCreateSchema), async (req, res, next) => {
  try {
    const course = await Course.create({ ...req.body, slug: slugify(req.body.title), author: req.user!.id });
    return send(res, { ...course.toObject(), id: String(course._id) }, 201);
  } catch (e) { next(e); }
});
learningRouter.get("/courses/:id/modules", async (req, res, next) => {
  try {
    const modules = await Module.find({ course: req.params.id }).sort({ order: 1 }).lean();
    return send(res, modules.map((m) => ({ ...m, id: String(m._id) })));
  } catch (e) { next(e); }
});
learningRouter.post("/courses/:id/modules", requireAuth, requirePermission("course:create"), validateBody(moduleCreateSchema), async (req, res, next) => {
  try {
    const m = await Module.create({ ...req.body, course: req.params.id });
    return send(res, { ...m.toObject(), id: String(m._id) }, 201);
  } catch (e) { next(e); }
});
learningRouter.get("/courses/:id/lessons", async (req, res, next) => {
  try {
    const lessons = await Lesson.find({ course: req.params.id, isPublished: true }).sort({ order: 1 }).lean();
    return send(res, lessons.map((l) => ({ ...learning.toStudentLesson(l), id: String(l._id), prerequisites: l.prerequisites.map(String) })));
  } catch (e) { next(e); }
});
learningRouter.post("/courses/:id/lessons", requireAuth, requirePermission("lesson:create"), validateBody(lessonCreateSchema), async (req, res, next) => {
  try {
    const { module, ...rest } = req.body;
    const lesson = await Lesson.create({ ...rest, course: req.params.id, module: module || undefined });
    await Course.updateOne({ _id: req.params.id }, { $inc: { lessonCount: 1 } });
    return send(res, { ...lesson.toObject(), id: String(lesson._id) }, 201);
  } catch (e) { next(e); }
});

// ---- Student learning experience ----
learningRouter.get("/courses/:id/path", requireAuth, async (req, res, next) => {
  try { return send(res, await learning.getLearningPath(req.params.id, req.user!.id)); } catch (e) { next(e); }
});
learningRouter.get("/lessons/:id", async (req, res, next) => {
  try {
    const lesson = await Lesson.findById(req.params.id).lean();
    if (!lesson || !lesson.isPublished) return next(Object.assign(new Error("Lesson not found"), { status: 404 }));
    return send(res, { ...learning.toStudentLesson(lesson), id: String(lesson._id), prerequisites: lesson.prerequisites.map(String) });
  } catch (e) { next(e); }
});
learningRouter.post("/lessons/:id/start", requireAuth, async (req, res, next) => {
  try { const p = await learning.openLesson(req.params.id, req.user!.id); return send(res, { ...p.toObject(), id: String(p._id) }); } catch (e) { next(e); }
});
learningRouter.post("/lessons/:id/complete", requireAuth, async (req, res, next) => {
  try {
    const timeSpentSeconds = typeof req.body?.timeSpentSeconds === "number" ? req.body.timeSpentSeconds : 0;
    const result = await learning.completeLesson(req.params.id, req.user!.id, timeSpentSeconds);
    return send(res, { ...result, progress: { ...result.progress.toObject(), id: String(result.progress._id) } });
  } catch (e) { next(e); }
});
learningRouter.post("/lessons/:id/bookmark", requireAuth, async (req, res, next) => {
  try {
    const p = await learning.setBookmark(req.params.id, req.user!.id, req.body?.bookmarked !== false);
    return send(res, { ...p.toObject(), id: String(p._id) });
  } catch (e) { next(e); }
});
learningRouter.get("/daily", requireAuth, async (req, res, next) => {
  try { return send(res, await learning.getDailyExperience(req.user!.id)); } catch (e) { next(e); }
});
learningRouter.get("/recommendations", requireAuth, async (req, res, next) => {
  try { return send(res, await learning.getAdaptiveRecommendations(req.user!.id)); } catch (e) { next(e); }
});
learningRouter.get("/history", requireAuth, async (req, res, next) => {
  try {
    const { LearningEvent } = await import("../models/Progress.js");
    const events = await LearningEvent.find({ user: req.user!.id }).sort({ createdAt: -1 }).limit(50).lean();
    return send(res, events.map((e) => ({ ...e, id: String(e._id) })));
  } catch (e) { next(e); }
});
learningRouter.get("/bookmarks", requireAuth, async (req, res, next) => {
  try {
    const items = await Progress.find({ user: req.user!.id, bookmarked: true }).populate("lesson", "title subject").lean();
    return send(res, items.map((i) => ({ id: String(i.lesson), title: (i.lesson as unknown as { title?: string })?.title ?? "Lesson", courseId: String(i.course) })));
  } catch (e) { next(e); }
});
learningRouter.post("/courses/:id/enroll", requireAuth, async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.id).lean();
    if (!course || !course.isPublished) return next(Object.assign(new Error("Course not found"), { status: 404 }));
    const first = await Lesson.findOne({ course: req.params.id, isPublished: true }).sort({ order: 1 }).lean();
    if (first) await learning.openLesson(String(first._id), req.user!.id);
    return send(res, { enrolled: true, courseId: String(course._id), firstLessonId: first ? String(first._id) : null });
  } catch (e) { next(e); }
});
export const completeLessonSchema = z.object({ timeSpentSeconds: z.number().int().min(0).max(7200).optional() });

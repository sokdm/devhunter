import { Router } from "express";
import express from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { badRequest, send, notFound } from "../utils/response.js";
import { toPublicUser } from "../services/authService.js";
import { User } from "../models/User.js";
import { isMediaConfigured, mediaFolders, uploadChatAttachment, uploadImageDataUrl, type MediaFolder } from "../services/mediaService.js";

const router = Router();
// Uploads are base64 JSON, so this router needs a larger body limit than the
// 1 MB used everywhere else.
router.use(express.json({ limit: "6mb" }));
router.use(requireAuth);

router.get("/status", (_req, res) => send(res, { configured: isMediaConfigured() }));

const imageSchema = z.object({
  image: z.string().min(64, "Choose an image to upload"),
  folder: z.enum(["avatars", "groups", "lessons"]).default("avatars"),
});

function parseImageBody(payload: unknown, folderOverride?: MediaFolder) {
  const parsed = imageSchema.safeParse(folderOverride ? { ...(payload as object), folder: folderOverride } : payload);
  if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten().fieldErrors);
  return parsed.data;
}

router.post("/image", async (req, res, next) => {
  try {
    const body = parseImageBody(req.body);
    send(res, await uploadImageDataUrl(body.image, body.folder as MediaFolder), 201);
  } catch (error) {
    next(error);
  }
});

router.post("/file", async (req, res, next) => {
  try {
    const parsed = z.object({ dataUrl: z.string().min(64) }).safeParse(req.body);
    if (!parsed.success) throw badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    send(res, await uploadChatAttachment(parsed.data.dataUrl), 201);
  } catch (error) {
    next(error);
  }
});

/** Uploads a new avatar and saves it on the signed-in student. */
router.post("/avatar", async (req, res, next) => {
  try {
    const body = parseImageBody(req.body, "avatars");
    const { url } = await uploadImageDataUrl(body.image, "avatars");
    const user = await User.findByIdAndUpdate(req.user!.id, { $set: { avatarUrl: url } }, { new: true }).lean();
    if (!user) throw notFound("User not found");
    send(res, { url, folder: mediaFolders.avatars, user: toPublicUser(user as Record<string, unknown>) });
  } catch (error) {
    next(error);
  }
});

export default router;

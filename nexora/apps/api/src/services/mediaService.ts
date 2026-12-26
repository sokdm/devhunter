import { createHash } from "node:crypto";
import env from "../config/env.js";
import { badRequest, serviceUnavailable } from "../utils/response.js";

/**
 * Cloudinary uploads. Credentials come from the API service environment
 * (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`), so
 * nothing is hard-coded and uploads switch on as soon as the keys are set.
 */
export function isMediaConfigured() {
  return Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
}

export function assertMediaConfigured() {
  if (!isMediaConfigured()) {
    throw serviceUnavailable(
      "Image uploads are not configured yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET to the API service.",
    );
  }
}

export const mediaFolders = { avatars: "nexora/avatars", groups: "nexora/groups", lessons: "nexora/lessons", chat: "nexora/chat" } as const;
export type MediaFolder = keyof typeof mediaFolders;

export function cloudinaryFolder() {
  return mediaFolders.avatars;
}

/** 4 MB is plenty for an avatar and keeps the signed upload cheap. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp"]);
const MIME_EXTENSION: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/jpg": "jpg", "image/webp": "webp" };

export interface UploadResult {
  url: string;
  publicId: string;
  bytes: number;
}

/**
 * Uploads a base64 data URL with a signed Cloudinary request. Signing happens
 * on the server so the API secret never reaches the browser.
 */
export async function uploadImageDataUrl(dataUrl: string, folder: MediaFolder = "avatars"): Promise<UploadResult> {
  // Validate the file first so the student gets a precise message even when
  // the server has no Cloudinary keys yet.
  const match = /^data:(image\/[a-z+]+);base64,([a-z0-9+/=\s]+)$/i.exec(String(dataUrl ?? "").trim());
  if (!match) throw badRequest("Upload a PNG, JPEG or WebP image.");
  const mime = match[1].toLowerCase();
  if (!ALLOWED_MIME.has(mime)) throw badRequest("Only PNG, JPEG and WebP images can be uploaded.");
  const buffer = Buffer.from(match[2].replace(/\s/g, ""), "base64");
  if (!buffer.byteLength) throw badRequest("That image could not be read. Please try another file.");
  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw badRequest(`Images must be smaller than ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB.`);
  }
  assertMediaConfigured();

  const timestamp = Math.floor(Date.now() / 1000);
  const target = mediaFolders[folder];
  // Cloudinary signs the alphabetically sorted parameters plus the API secret.
  const signature = createHash("sha1")
    .update(`folder=${target}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`)
    .digest("hex");

  const form = new FormData();
  form.append("file", new Blob([buffer], { type: mime }), `upload.${MIME_EXTENSION[mime] ?? "png"}`);
  form.append("api_key", String(env.CLOUDINARY_API_KEY));
  form.append("timestamp", String(timestamp));
  form.append("folder", target);
  form.append("signature", signature);

  let response: Response;
  try {
    response = await fetch(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw serviceUnavailable("The image service did not answer. Please try again in a moment.");
  }
  const payload = (await response.json().catch(() => ({}))) as {
    secure_url?: string;
    public_id?: string;
    bytes?: number;
    error?: { message?: string };
  };
  if (!response.ok || !payload.secure_url) {
    throw serviceUnavailable(`The image service rejected that upload${payload.error?.message ? `: ${payload.error.message}` : "."}`);
  }
  return { url: payload.secure_url, publicId: payload.public_id ?? "", bytes: payload.bytes ?? buffer.byteLength };
}

const AUDIO_MIME = new Set(["audio/webm", "audio/ogg", "audio/mpeg", "audio/mp4", "audio/wav", "audio/x-m4a"]);
export const MAX_AUDIO_BYTES = 8 * 1024 * 1024;

/**
 * Uploads chat attachments (images or voice notes) with a signed Cloudinary
 * request. Audio goes through the `auto` endpoint so Cloudinary stores it as a
 * video/audio resource instead of rejecting it as an image.
 */
export async function uploadChatAttachment(dataUrl: string): Promise<UploadResult> {
  const match = /^data:([a-z0-9.+/-]+);base64,([a-z0-9+/=\s]+)$/i.exec(String(dataUrl ?? "").trim());
  if (!match) throw badRequest("That attachment could not be read.");
  const mime = match[1].toLowerCase();
  const isImage = ALLOWED_MIME.has(mime);
  const isAudio = AUDIO_MIME.has(mime);
  if (!isImage && !isAudio) throw badRequest("Attach a PNG/JPEG/WebP image or a voice recording.");
  const buffer = Buffer.from(match[2].replace(/\s/g, ""), "base64");
  const limit = isAudio ? MAX_AUDIO_BYTES : MAX_UPLOAD_BYTES;
  if (!buffer.byteLength) throw badRequest("That attachment is empty.");
  if (buffer.byteLength > limit) throw badRequest(`Attachments must be smaller than ${Math.round(limit / (1024 * 1024))} MB.`);
  assertMediaConfigured();

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = mediaFolders.chat;
  const signature = createHash("sha1")
    .update(`folder=${folder}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`)
    .digest("hex");
  const form = new FormData();
  const extension = mime.split("/")[1]?.replace("jpeg", "jpg") ?? "bin";
  form.append("file", new Blob([buffer], { type: mime }), `attachment.${extension}`);
  form.append("api_key", String(env.CLOUDINARY_API_KEY));
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("signature", signature);

  const endpoint = isAudio ? "auto" : "image";
  let response: Response;
  try {
    response = await fetch(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/${endpoint}/upload`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(45_000),
    });
  } catch {
    throw serviceUnavailable("The media service did not answer. Please try again.");
  }
  const payload = (await response.json().catch(() => ({}))) as { secure_url?: string; public_id?: string; bytes?: number; error?: { message?: string } };
  if (!response.ok || !payload.secure_url) {
    throw serviceUnavailable(`The media service rejected that attachment${payload.error?.message ? `: ${payload.error.message}` : "."}`);
  }
  return { url: payload.secure_url, publicId: payload.public_id ?? "", bytes: payload.bytes ?? buffer.byteLength };
}

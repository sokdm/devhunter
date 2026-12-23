import env from "../config/env.js";
import { serviceUnavailable } from "../utils/response.js";

/** Cloudinary foundation. Uploads require CLOUDINARY_* config; until then the
 *  API returns 503 instead of faking an upload. Avatars may also be URL-based. */
export function isMediaConfigured() {
  return Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
}
export function assertMediaConfigured() {
  if (!isMediaConfigured()) throw serviceUnavailable("Media uploads are not configured yet (Cloudinary). Use an avatar URL for now.");
}
export function cloudinaryFolder() {
  return "nexora/avatars";
}

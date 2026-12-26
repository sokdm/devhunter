import { describe, expect, it } from "vitest";
import { isMediaConfigured, uploadImageDataUrl } from "../src/services/mediaService.js";
import { groupCreateSchema } from "@nexora/shared";

const PNG_1PX =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

describe("image uploads", () => {
  it("reports whether Cloudinary is configured from the environment", () => {
    expect(isMediaConfigured()).toBe(false);
  });

  it("rejects files that are not PNG/JPEG/WebP", async () => {
    await expect(uploadImageDataUrl("data:text/plain;base64,aGVsbG8=")).rejects.toMatchObject({
      status: 400,
      message: expect.stringContaining("PNG, JPEG or WebP"),
    });
  });

  it("accepts a valid image and explains the missing configuration", async () => {
    await expect(uploadImageDataUrl(PNG_1PX)).rejects.toMatchObject({
      status: 503,
      message: expect.stringContaining("CLOUDINARY_CLOUD_NAME"),
    });
  });
});

describe("group creation payload", () => {
  it("treats blank optional fields as unset instead of invalid", () => {
    const parsed = groupCreateSchema.safeParse({
      name: "Biology Club",
      description: "",
      subject: "",
      rules: "",
      category: "academic",
      visibility: "public",
      joinPolicy: "request",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.subject).toBeUndefined();
      expect(parsed.data.description).toBeUndefined();
    }
  });

  it("still rejects a group name that is too short", () => {
    const parsed = groupCreateSchema.safeParse({ name: "ab" });
    expect(parsed.success).toBe(false);
  });
});

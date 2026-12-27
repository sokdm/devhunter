import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Lessons may ask for one original illustration. The model is never allowed to
 * invent an image URL (AILE forbids it), so the platform draws the picture with
 * a Gemini image model and stores it. Every failure path must leave the lesson
 * untouched — a missing key must never cost the student their explanation.
 */
const env = (await import("../src/config/env.js")).default;
const upload = vi.fn();

vi.mock("../src/services/mediaService.js", () => ({
  isMediaConfigured: () => Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET),
  uploadImageDataUrl: (...args: unknown[]) => upload(...args),
}));

const { illustrationPrompt, illustrateLessonBlocks, MAX_ILLUSTRATIONS_PER_LESSON } = await import("../src/services/illustrationService.js");

const PNG_BASE64 = Buffer.from("fake-png-bytes").toString("base64");

function geminiImageResponse() {
  return new Response(
    JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: PNG_BASE64 } }] } }] }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

function lessonWith(blocks: { type: string; url?: string; alt?: string; description?: string; caption?: string }[]) {
  return { title: "Photosynthesis", blocks } as { title: string; blocks: { type: string; url?: string; alt?: string; description?: string; caption?: string; credit?: string }[] };
}

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  upload.mockReset();
  // Default to the direct Gemini route here; the OpenRouter route has its own
  // tests below.
  env.GEMINI_API_KEY = "g";
  env.OPENROUTER_API_KEY = undefined;
  env.GEMINI_IMAGE_MODEL = "gemini-2.5-flash-image";
  env.TUTOR_IMAGE_GENERATION = "paid";
  env.CLOUDINARY_CLOUD_NAME = "cloud";
  env.CLOUDINARY_API_KEY = "key";
  env.CLOUDINARY_API_SECRET = "secret";
});

afterEach(() => {
  vi.unstubAllGlobals();
  env.GEMINI_API_KEY = undefined;
  env.OPENROUTER_API_KEY = undefined;
  env.CLOUDINARY_CLOUD_NAME = undefined;
  env.CLOUDINARY_API_KEY = undefined;
  env.CLOUDINARY_API_SECRET = undefined;
});

describe("illustration prompt", () => {
  it("uses the block's own words and forbids text in the picture", () => {
    const prompt = illustrationPrompt({ type: "image", alt: "A leaf with sunlight entering", description: "Show chloroplasts" });
    expect(prompt).toContain("A leaf with sunlight entering");
    expect(prompt).toContain("Show chloroplasts");
    expect(prompt.toLowerCase()).toContain("no text");
  });
});

describe("generated lesson illustrations", () => {
  it("draws one picture, stores it and attaches the https URL", async () => {
    fetchMock.mockResolvedValueOnce(geminiImageResponse());
    upload.mockResolvedValueOnce({ url: "https://res.cloudinary.com/cloud/image/upload/leaf.png", publicId: "leaf", bytes: 100 });

    const lesson = lessonWith([{ type: "paragraph", text: "Intro" } as never, { type: "image", alt: "A leaf", description: "Sunlight entering a chloroplast" }]);
    const result = await illustrateLessonBlocks(lesson, { plan: "go" });

    expect(result.illustrationUrl).toBe("https://res.cloudinary.com/cloud/image/upload/leaf.png");
    expect(result.lesson.blocks[1].url).toBe("https://res.cloudinary.com/cloud/image/upload/leaf.png");
    expect(result.lesson.blocks[1].credit).toContain("Gemini");
    // The prompt sent to Gemini is the lesson's description, not a raw URL.
    const body = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    expect(body.generationConfig.responseModalities).toEqual(["IMAGE"]);
    expect(String(body.contents[0].parts[0].text)).toContain("Sunlight entering a chloroplast");
    expect(upload).toHaveBeenCalledWith(expect.stringContaining("data:image/png;base64,"), "lessons");
  });

  it("never runs twice for the same lesson", async () => {
    fetchMock.mockResolvedValue(geminiImageResponse());
    upload.mockResolvedValue({ url: "https://res.cloudinary.com/a.png", publicId: "a", bytes: 1 });
    const lesson = lessonWith([
      { type: "image", alt: "one" },
      { type: "image", alt: "two" },
    ]);
    await illustrateLessonBlocks(lesson, { plan: "pro" });
    expect(fetchMock).toHaveBeenCalledTimes(MAX_ILLUSTRATIONS_PER_LESSON);
  });

  it("leaves Free lessons on the built-in diagram", async () => {
    const lesson = lessonWith([{ type: "image", alt: "A leaf" }]);
    const result = await illustrateLessonBlocks(lesson, { plan: "free" });
    expect(result.illustrationUrl).toBeUndefined();
    expect(result.lesson.blocks[0].url).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is skipped entirely when the feature is switched off", async () => {
    env.TUTOR_IMAGE_GENERATION = "off";
    const result = await illustrateLessonBlocks(lessonWith([{ type: "image", alt: "A leaf" }]), { plan: "plus" });
    expect(result.illustrationUrl).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps the lesson when Cloudinary is not configured", async () => {
    env.CLOUDINARY_API_SECRET = undefined;
    const result = await illustrateLessonBlocks(lessonWith([{ type: "image", alt: "A leaf" }]), { plan: "plus" });
    expect(result.reason).toMatch(/Cloudinary/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("draws through OpenRouter so one key covers tutor, voice and pictures", async () => {
    env.OPENROUTER_API_KEY = "or-key";
    env.GEMINI_API_KEY = undefined;
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({
        choices: [{ message: { images: [{ type: "image_url", image_url: { url: `data:image/png;base64,${PNG_BASE64}` } }] } }],
      }), { status: 200, headers: { "content-type": "application/json" } }),
    );
    upload.mockResolvedValueOnce({ url: "https://res.cloudinary.com/cloud/image/upload/leaf-openrouter.png", publicId: "leaf", bytes: 100 });

    const result = await illustrateLessonBlocks(lessonWith([{ type: "image", alt: "A leaf", description: "Sunlight entering a chloroplast" }]), { plan: "pro" });

    expect(result.illustrationUrl).toBe("https://res.cloudinary.com/cloud/image/upload/leaf-openrouter.png");
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("openrouter.ai/api/v1/chat/completions");
    expect((init as RequestInit).headers).toMatchObject({ Authorization: "Bearer or-key" });
    const body = JSON.parse(String((init as RequestInit).body));
    expect(body.model).toBe("google/gemini-2.5-flash-image");
    expect(body.modalities).toEqual(["image", "text"]);
    expect(body.image_config).toEqual({ aspect_ratio: "4:3" });
    expect(upload).toHaveBeenCalledWith(expect.stringContaining(`data:image/png;base64,${PNG_BASE64}`), "lessons");
  });

  it("falls back to a direct Gemini key when OpenRouter returns no image", async () => {
    env.OPENROUTER_API_KEY = "or-key";
    env.GEMINI_API_KEY = "g";
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ message: { content: "I cannot draw that." } }] }), { status: 200, headers: { "content-type": "application/json" } }))
      .mockResolvedValueOnce(geminiImageResponse());
    upload.mockResolvedValueOnce({ url: "https://res.cloudinary.com/cloud/image/upload/leaf-fallback.png", publicId: "leaf", bytes: 100 });

    const result = await illustrateLessonBlocks(lessonWith([{ type: "image", alt: "A leaf" }]), { plan: "pro" });

    expect(result.illustrationUrl).toContain("leaf-fallback");
    expect(String(fetchMock.mock.calls[0][0])).toContain("openrouter.ai");
    expect(String(fetchMock.mock.calls[1][0])).toContain("generativelanguage.googleapis.com");
  });

  it("needs no Gemini key at all when OpenRouter is configured", async () => {
    env.OPENROUTER_API_KEY = "or-key";
    env.GEMINI_API_KEY = undefined;
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      choices: [{ message: { images: [{ image_url: { url: `data:image/png;base64,${PNG_BASE64}` } }] } }],
    }), { status: 200, headers: { "content-type": "application/json" } }));
    upload.mockResolvedValueOnce({ url: "https://res.cloudinary.com/a.png", publicId: "a", bytes: 1 });
    const result = await illustrateLessonBlocks(lessonWith([{ type: "image", alt: "A leaf" }]), { plan: "plus" });
    expect(result.illustrationUrl).toBe("https://res.cloudinary.com/a.png");
  });

  it("keeps the lesson when the image model refuses", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: "blocked" } }), { status: 400 }));
    const result = await illustrateLessonBlocks(lessonWith([{ type: "image", alt: "A leaf" }]), { plan: "plus" });
    expect(result.illustrationUrl).toBeUndefined();
    expect(result.reason).toContain("blocked");
  });

  it("does nothing when the lesson has no image block", async () => {
    const result = await illustrateLessonBlocks(lessonWith([{ type: "paragraph", text: "Just text" } as never]), { plan: "plus" });
    expect(result.reason).toMatch(/no image block/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

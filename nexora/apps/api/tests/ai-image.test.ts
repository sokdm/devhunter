import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Pictures are billed through the same OpenRouter key as the tutor, so
 * `OPENROUTER_API_KEY` alone must be enough to draw one. A direct Gemini key is
 * only the fallback; with neither key the call fails fast and loudly.
 */
const env = (await import("../src/config/env.js")).default;
const { generateImage } = await import("../src/services/aiProvider.js");

const original = { ...env };
const fetchMock = vi.fn();

const PNG = "iVBORw0KGgoAAAANSUhEUg==";
const DATA_URL = `data:image/png;base64,${PNG}`;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

beforeEach(() => {
  Object.assign(env, original);
  env.OPENROUTER_API_KEY = undefined;
  env.GEMINI_API_KEY = undefined;
  env.GEMINI_IMAGE_MODEL = "google/gemini-2.5-flash-image";
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  Object.assign(env, original);
});

describe("generateImage", () => {
  it("draws through OpenRouter with the plain image modality payload", async () => {
    env.OPENROUTER_API_KEY = "or";
    fetchMock.mockResolvedValueOnce(json({
      choices: [{ message: { images: [{ type: "image_url", image_url: { url: DATA_URL } }] } }],
    }));

    const image = await generateImage("A labelled diagram of a plant cell", { aspectRatio: "16:9" });

    expect(image).toEqual({ dataUrl: DATA_URL, mimeType: "image/png", model: "google/gemini-2.5-flash-image" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect((init as RequestInit).headers).toMatchObject({ Authorization: "Bearer or" });
    const body = JSON.parse(String((init as RequestInit).body));
    expect(body).toMatchObject({
      model: "google/gemini-2.5-flash-image",
      modalities: ["image", "text"],
      image_config: { aspect_ratio: "16:9" },
      messages: [{ role: "user", content: "A labelled diagram of a plant cell" }],
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reads the image out of content parts (the LiteLLM shape)", async () => {
    env.OPENROUTER_API_KEY = "or";
    fetchMock.mockResolvedValueOnce(json({
      choices: [{ message: { content: [{ type: "text", text: "Here you go" }, { type: "image_url", image_url: { url: DATA_URL } }] } }],
    }));

    await expect(generateImage("A water cycle")).resolves.toMatchObject({ dataUrl: DATA_URL });
  });

  it("omits image_config when no aspect ratio is asked for", async () => {
    env.OPENROUTER_API_KEY = "or";
    fetchMock.mockResolvedValueOnce(json({ choices: [{ message: { images: [{ image_url: { url: DATA_URL } }] } }] }));

    await generateImage("A leaf");

    const body = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    expect(body).not.toHaveProperty("image_config");
  });

  it("does not double the google/ prefix and accepts a bare model id", async () => {
    env.OPENROUTER_API_KEY = "or";
    env.GEMINI_IMAGE_MODEL = "gemini-2.5-flash-image";
    fetchMock.mockResolvedValueOnce(json({ choices: [{ message: { images: [{ image_url: { url: DATA_URL } }] } }] }));

    const image = await generateImage("A leaf");

    expect(image.model).toBe("google/gemini-2.5-flash-image");
    expect(JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body)).model).toBe("google/gemini-2.5-flash-image");
  });

  it("falls back to a direct Gemini key only when OpenRouter draws nothing", async () => {
    env.OPENROUTER_API_KEY = "or";
    env.GEMINI_API_KEY = "g";
    fetchMock
      .mockResolvedValueOnce(json({ choices: [{ message: { content: "I can't help with that." } }] }))
      .mockResolvedValueOnce(json({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "IMAGE/PNG", data: PNG } }] } }] }));

    const image = await generateImage("A leaf", { aspectRatio: "4:3" });

    expect(image).toMatchObject({ mimeType: "image/png", model: "gemini-2.5-flash-image" });
    expect(String(fetchMock.mock.calls[1][0])).toContain("generativelanguage.googleapis.com");
    expect((fetchMock.mock.calls[1][1] as RequestInit).headers).toMatchObject({ "x-goog-api-key": "g" });
  });

  it("reports both routes when every provider fails", async () => {
    env.OPENROUTER_API_KEY = "or";
    env.GEMINI_API_KEY = "g";
    fetchMock
      .mockResolvedValueOnce(json({ error: { message: "recitation filter" } }, 400))
      .mockResolvedValueOnce(json({ error: { message: "quota" } }, 429));

    const failure = await generateImage("A leaf").catch((error: unknown) => error);
    expect(failure).toMatchObject({ status: 503 });
    expect((failure as Error).message).toContain("recitation filter");
    expect((failure as Error).message).toContain("quota");
  });

  it("needs a key at all, and explains which ones work", async () => {
    await expect(generateImage("A leaf")).rejects.toThrow(/OPENROUTER_API_KEY/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is switched off by an empty model id", async () => {
    env.OPENROUTER_API_KEY = "or";
    env.GEMINI_IMAGE_MODEL = "";
    await expect(generateImage("A leaf")).rejects.toThrow(/switched off/);
  });

  it("gives up immediately when the caller aborts", async () => {
    env.OPENROUTER_API_KEY = "or";
    env.GEMINI_API_KEY = "g";
    const controller = new AbortController();
    controller.abort();
    fetchMock.mockRejectedValueOnce(new Error("aborted"));

    await expect(generateImage("A leaf", { signal: controller.signal })).rejects.toThrow(/aborted/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

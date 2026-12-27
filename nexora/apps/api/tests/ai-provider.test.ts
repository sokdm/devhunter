import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The tutor must survive with any single key configured. These tests pin the
 * fallback order (preferred provider first, then every other configured one) and
 * the ElevenLabs-first voice path, because a silent tutor was the reported bug.
 */
const env = (await import("../src/config/env.js")).default;
const { completeChat, configuredProviders, providerForModel, streamChat, toOpenRouterModel } = await import("../src/services/aiProvider.js");
const { synthesizeTutorSpeech } = await import("../src/services/aiTutorService.js");

const original = { ...env };
const fetchMock = vi.fn();

function ok(body: unknown, contentType = "application/json") {
  return new Response(contentType.includes("json") ? JSON.stringify(body) : new Uint8Array([1, 2, 3]), {
    status: 200,
    headers: { "content-type": contentType },
  });
}

beforeEach(() => {
  Object.assign(env, original);
  env.OPENROUTER_API_KEY = undefined;
  env.GEMINI_API_KEY = undefined;
  env.OPENAI_API_KEY = undefined;
  env.ELEVENLABS_API_KEY = undefined;
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

describe("provider configuration", () => {
  it("lists every provider whose key is present", () => {
    expect(configuredProviders()).toEqual([]);
    env.GEMINI_API_KEY = "g";
    env.OPENROUTER_API_KEY = "o";
    expect(configuredProviders()).toEqual(["openrouter", "gemini"]);
  });

  it("maps catalogue ids to the provider that serves them", () => {
    expect(providerForModel("google/gemini-2.5-flash-lite")).toBe("gemini");
    expect(providerForModel("google/gemini-2.5-pro")).toBe("gemini");
    expect(providerForModel("google/gemini-2.0-flash-001")).toBe("gemini");
    expect(providerForModel("gpt-4o-mini")).toBe("openai");
    expect(providerForModel("qwen/qwen-2.5-7b-instruct")).toBe("openrouter");
  });

  it("runs Gemini models on the OpenRouter key alone", () => {
    // OpenRouter lists Google models as google/<model>, so no Gemini key is needed.
    expect(toOpenRouterModel("gemini-2.5-flash")).toBe("google/gemini-2.5-flash");
    expect(toOpenRouterModel("google/gemini-2.5-pro")).toBe("google/gemini-2.5-pro");
  });

  it("asks OpenRouter for a Gemini model when only that key exists", async () => {
    env.OPENROUTER_API_KEY = "o";
    fetchMock.mockResolvedValueOnce(ok({ choices: [{ message: { content: "Cells divide by mitosis." } }] }));

    const result = await completeChat({ model: "google/gemini-2.5-flash", messages: [{ role: "user", content: "How do cells divide?" }] });

    expect(result.provider).toBe("openrouter");
    expect(String(fetchMock.mock.calls[0][0])).toContain("openrouter.ai");
    const body = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    expect(body.model).toBe("google/gemini-2.5-flash");
  });

  it("fails clearly when no key is configured", async () => {
    await expect(completeChat({ messages: [{ role: "user", content: "hi" }] })).rejects.toThrow(/not configured/i);
  });
});

describe("provider fallback", () => {
  it("falls back to Gemini when the preferred provider fails", async () => {
    env.OPENROUTER_API_KEY = "o";
    env.GEMINI_API_KEY = "g";
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: "upstream down" } }), { status: 502 }))
      .mockResolvedValueOnce(ok({ candidates: [{ content: { parts: [{ text: "Newton's first law…" }] } }] }));

    const result = await completeChat({
      model: "qwen/qwen-2.5-7b-instruct",
      messages: [{ role: "user", content: "Explain inertia" }],
    });

    expect(result.provider).toBe("gemini");
    expect(result.text).toContain("Newton");
    expect(result.attempts[0]).toMatchObject({ provider: "openrouter" });
    expect(String(fetchMock.mock.calls[1][0])).toContain("generativelanguage.googleapis.com");
  });

  it("reports every attempt when all providers fail", async () => {
    env.GEMINI_API_KEY = "g";
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: { message: "quota" } }), { status: 429 }));
    await expect(completeChat({ messages: [{ role: "user", content: "hi" }] })).rejects.toThrow(/Gemini: quota/);
  });

  it("never retries a cancelled request", async () => {
    env.OPENROUTER_API_KEY = "o";
    env.GEMINI_API_KEY = "g";
    const controller = new AbortController();
    fetchMock.mockImplementation(async () => {
      controller.abort();
      throw new Error("aborted");
    });
    await expect(
      completeChat({ messages: [{ role: "user", content: "hi" }], signal: controller.signal }),
    ).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

function sse(chunks: string[]) {
  const body = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
}

describe("streaming chat", () => {
  it("streams OpenRouter deltas as plain text", async () => {
    env.OPENROUTER_API_KEY = "o";
    fetchMock.mockResolvedValue(sse([
      'data: {"choices":[{"delta":{"content":"Newton"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"' + "'" + 's first law"}}]}\n\n',
      "data: [DONE]\n\n",
    ]));
    const meta: { provider?: string; model?: string } = {};
    let text = "";
    for await (const delta of streamChat({ meta, messages: [{ role: "user", content: "hi" }] })) text += delta;
    expect(text).toBe("Newton's first law");
    expect(meta.provider).toBe("openrouter");
  });

  it("falls back to Gemini before the first token", async () => {
    env.OPENROUTER_API_KEY = "o";
    env.GEMINI_API_KEY = "g";
    fetchMock
      .mockResolvedValueOnce(new Response("down", { status: 503 }))
      .mockResolvedValueOnce(sse(['data: {"candidates":[{"content":{"parts":[{"text":"Inertia"}]}}]}\n\n']));
    const meta: { provider?: string; model?: string } = {};
    let text = "";
    for await (const delta of streamChat({ meta, messages: [{ role: "user", content: "hi" }] })) text += delta;
    expect(text).toBe("Inertia");
    expect(meta.provider).toBe("gemini");
  });
});

describe("Tessa's voice", () => {
  it("speaks through OpenRouter with the ElevenLabs voice and the AI key", async () => {
    env.OPENROUTER_API_KEY = "o";
    fetchMock.mockResolvedValue(ok({}, "audio/mpeg"));
    const res = await synthesizeTutorSpeech("Let us look at photosynthesis.");
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("openrouter.ai/api/v1/audio/speech");
    expect((init as RequestInit).headers).toMatchObject({ Authorization: "Bearer o" });
    const body = JSON.parse(String((init as RequestInit).body));
    expect(body).toMatchObject({ model: env.OPENROUTER_TTS_MODEL, voice: env.OPENROUTER_TTS_VOICE, response_format: "mp3" });
    expect(body.input).toContain("photosynthesis");
  });

  it("falls back to a direct ElevenLabs key when OpenRouter fails", async () => {
    env.ELEVENLABS_API_KEY = "el";
    env.OPENROUTER_API_KEY = "o";
    fetchMock
      .mockResolvedValueOnce(new Response("nope", { status: 401 }))
      .mockResolvedValueOnce(ok({}, "audio/mpeg"));
    const res = await synthesizeTutorSpeech("Say that again.");
    expect(res.status).toBe(200);
    expect(String(fetchMock.mock.calls[0][0])).toContain("openrouter.ai");
    expect(String(fetchMock.mock.calls[1][0])).toContain("api.elevenlabs.io");
  });

  it("explains itself instead of returning silence", async () => {
    await expect(synthesizeTutorSpeech("Hello?")).rejects.toThrow(/No speech provider/);
  });
});

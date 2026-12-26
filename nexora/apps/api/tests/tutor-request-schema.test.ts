import { describe, expect, it, vi } from "vitest";
import { tutorMessageSchema } from "@nexora/shared";

/**
 * Regression: a stale model preference saved in the browser (an old display
 * label, a name with spaces, an id from another provider) used to fail the
 * whole request with "Validation failed — model: Invalid model id", which made
 * the tutor look broken for every prompt.
 */
describe("tutor message schema", () => {
  const base = { message: "Explain photosynthesis" };

  it("accepts a normal prompt with no model preference", () => {
    const parsed = tutorMessageSchema.safeParse(base);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.mode).toBe("general");
      expect(parsed.data.level).toBe("standard");
      expect(parsed.data.channel).toBe("text");
    }
  });

  it("accepts a well-formed model id", () => {
    const parsed = tutorMessageSchema.safeParse({ ...base, model: "anthropic/claude-3.5-sonnet" });
    expect(parsed.success).toBe(true);
  });

  it.each([
    "GPT-4o mini",
    "Claude 3.5 Sonnet (latest)",
    "deepseek/deepseek-r1:free?x=1",
    "x".repeat(200),
  ])("does not reject the message because of an unusable model id: %s", (model) => {
    const parsed = tutorMessageSchema.safeParse({ ...base, model });
    expect(parsed.success).toBe(true);
  });

  it("still rejects an empty message", () => {
    expect(tutorMessageSchema.safeParse({ message: "   " }).success).toBe(false);
  });

  it("falls back to the configured default for an unusable model id", async () => {
    vi.stubEnv("OPENROUTER_MODEL", "");
    const { resolveTutorModel } = await import("../src/services/aiTutorService.js");
    expect(resolveTutorModel("GPT-4o mini")).toBe("openai/gpt-4o-mini");
    expect(resolveTutorModel("openai/gpt-4o-mini")).toBe("openai/gpt-4o-mini");
    expect(resolveTutorModel(undefined)).toBe("openai/gpt-4o-mini");
    vi.unstubAllEnvs();
  });
});

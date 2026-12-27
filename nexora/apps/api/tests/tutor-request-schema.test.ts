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

  it("assigns a default model and never fails on an unusable model id", async () => {
    const { resolveTutorModel } = await import("../src/services/aiTutorService.js");
    // Free cannot choose: whatever is sent, the assigned model is used.
    const free = resolveTutorModel("free", "GPT-4o mini");
    expect(free.honoured).toBe(false);
    expect(free.model).toBe("google/gemini-2.5-flash-lite");
    expect(resolveTutorModel("free", undefined).model).toBe("google/gemini-2.5-flash-lite");
    // Paid plans may choose, but only from their catalogue.
    expect(resolveTutorModel("plus", "google/gemini-2.5-pro")).toEqual({ model: "google/gemini-2.5-pro", honoured: true, note: undefined });
    expect(resolveTutorModel("go", "not a model!").honoured).toBe(false);
  });
});

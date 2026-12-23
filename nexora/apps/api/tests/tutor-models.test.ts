import { describe, it, expect } from "vitest";
import { isPremiumTutorModel, DEFAULT_TUTOR_MODEL } from "@nexora/shared";
import { resolveTutorModel } from "../src/services/aiTutorService.js";

describe("tutor model selection", () => {
  it("marks flagship models as premium and mini models as free", () => {
    expect(isPremiumTutorModel("openai/gpt-4o")).toBe(true);
    expect(isPremiumTutorModel("anthropic/claude-sonnet-4.5")).toBe(true);
    expect(isPremiumTutorModel("google/gemini-2.5-pro")).toBe(true);
    expect(isPremiumTutorModel("deepseek/deepseek-r1")).toBe(true);
    expect(isPremiumTutorModel("openai/gpt-4o-mini")).toBe(false); // default stays free
    expect(isPremiumTutorModel("openai/gpt-4o-mini-2024-07-18")).toBe(false);
    expect(isPremiumTutorModel("google/gemini-2.5-pro-preview-06-05")).toBe(true);
    expect(isPremiumTutorModel("meta-llama/llama-3.1-8b-instruct")).toBe(false);
    expect(isPremiumTutorModel("google/gemini-2.0-flash-001")).toBe(false);
  });
  it("resolves a valid requested model and falls back for junk", () => {
    expect(resolveTutorModel("meta-llama/llama-3.1-8b-instruct")).toBe("meta-llama/llama-3.1-8b-instruct");
    expect(resolveTutorModel("not a model!")).toBe(DEFAULT_TUTOR_MODEL);
    expect(resolveTutorModel("")).toBe(DEFAULT_TUTOR_MODEL);
    expect(resolveTutorModel(undefined)).toBe(DEFAULT_TUTOR_MODEL);
  });
});

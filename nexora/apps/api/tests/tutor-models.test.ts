import { describe, it, expect } from "vitest";
import { isPremiumTutorModel, defaultModelForPlan } from "@nexora/shared";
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
  it("gives Free the assigned model and ignores a requested one", () => {
    const freeDefault = defaultModelForPlan("free").id;
    expect(resolveTutorModel("free", "meta-llama/llama-3.1-8b-instruct")).toEqual(
      expect.objectContaining({ honoured: false, model: freeDefault }),
    );
    expect(resolveTutorModel("free", "not a model!").model).toBe(freeDefault);
    expect(resolveTutorModel("free", "").model).toBe(freeDefault);
    expect(resolveTutorModel("free", undefined).model).toBe(freeDefault);
  });

  it("honours a catalogue model on paid plans and falls back for junk", () => {
    expect(resolveTutorModel("go", "qwen/qwen-2.5-72b-instruct").model).toBe("qwen/qwen-2.5-72b-instruct");
    expect(resolveTutorModel("pro", "deepseek/deepseek-chat-v3.1").honoured).toBe(true);
    expect(resolveTutorModel("plus", "google/gemini-2.5-pro").honoured).toBe(true);
    // A model from a higher tier is not usable, but the request still succeeds.
    expect(resolveTutorModel("go", "openai/gpt-4o").honoured).toBe(false);
    expect(resolveTutorModel("go", "not a model!").honoured).toBe(false);
  });
});

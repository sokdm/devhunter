import { describe, it, expect } from "vitest";
import { isPremiumTutorModel, defaultModelForPlan, imageModelForPlan, modelsForPlan } from "@nexora/shared";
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
    expect(resolveTutorModel("go", "google/gemini-2.5-flash").model).toBe("google/gemini-2.5-flash");
    expect(resolveTutorModel("pro", "google/gemini-2.5-pro").honoured).toBe(true);
    expect(resolveTutorModel("plus", "google/gemini-2.5-pro").honoured).toBe(true);
    // A model from a higher tier is not usable, but the request still succeeds.
    expect(resolveTutorModel("go", "google/gemini-2.5-pro").honoured).toBe(false);
    expect(resolveTutorModel("go", "not a model!").honoured).toBe(false);
    // The image model draws illustrations; it never answers a question.
    expect(resolveTutorModel("plus", "google/gemini-2.5-flash-image").honoured).toBe(false);
  });

  it("serves every plan from the affordable Gemini family", () => {
    const free = defaultModelForPlan("free").id;
    const go = defaultModelForPlan("go").id;
    const pro = defaultModelForPlan("pro").id;
    const plus = defaultModelForPlan("plus").id;
    for (const id of [free, go, pro, plus]) expect(id.startsWith("google/gemini")).toBe(true);
    expect(free).toBe("google/gemini-2.5-flash-lite");
    expect(go).toBe("google/gemini-2.5-flash-lite");
    expect(pro).toBe("google/gemini-2.5-flash");
    expect(plus).toBe("google/gemini-2.5-flash");
    // Free is never handed an image model it cannot use.
    expect(imageModelForPlan("free")).toBeUndefined();
    expect(imageModelForPlan("go")?.id).toBe("google/gemini-2.5-flash-image");
  });
});

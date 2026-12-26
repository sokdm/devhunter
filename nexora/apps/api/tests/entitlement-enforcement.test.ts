import { beforeEach, describe, expect, it, vi } from "vitest";
import { planHasFeature } from "@nexora/shared";

/**
 * Backend enforcement for daily allowances. The Mongoose models are mocked so
 * the atomic increment/rollback behaviour can be asserted without a database.
 */
const aiUsage = { findOneAndUpdate: vi.fn(), updateOne: vi.fn(), findOne: vi.fn() };
const counter = { findOneAndUpdate: vi.fn(), updateOne: vi.fn(), findOne: vi.fn() };
const user = { findById: vi.fn() };

vi.mock("../src/models/Tutor.js", () => ({ AiUsage: aiUsage }));
vi.mock("../src/models/LearningEngine.js", () => ({ TutorDailyCounter: counter }));
vi.mock("../src/models/User.js", () => ({ User: user }));

const { consumeDailyAllowance, effectiveDailyAiLimit, modelSelectionDenial } = await import("../src/services/entitlementService.js");

function chain(value: unknown) {
  return { select: () => ({ lean: async () => value }) };
}

beforeEach(() => {
  aiUsage.findOneAndUpdate.mockReset();
  aiUsage.updateOne.mockReset();
  counter.findOneAndUpdate.mockReset();
  counter.updateOne.mockReset();
  counter.findOne.mockReset();
  user.findById.mockReset();
});

describe("daily AI message enforcement", () => {
  it("allows a message below the plan allowance", async () => {
    aiUsage.findOneAndUpdate.mockResolvedValue({ _id: "u1", count: 4 });
    await expect(consumeDailyAllowance("user-1", "aiMessages", "free")).resolves.toBeUndefined();
    expect(aiUsage.updateOne).not.toHaveBeenCalled();
  });

  it("rolls back and rejects once the allowance is exceeded", async () => {
    aiUsage.findOneAndUpdate.mockResolvedValue({ _id: "u1", count: 21 });
    await expect(consumeDailyAllowance("user-1", "aiMessages", "free")).rejects.toThrow(/Free plan/);
    expect(aiUsage.updateOne).toHaveBeenCalledWith({ _id: "u1" }, { $inc: { count: -1 } });
  });

  it("uses the plan-specific allowance for paid tiers", async () => {
    const goLimit = 100;
    // The counter is incremented before the check, so limit + 1 is rejected.
    aiUsage.findOneAndUpdate.mockResolvedValue({ _id: "u2", count: goLimit + 1 });
    await expect(consumeDailyAllowance("user-2", "aiMessages", "go")).rejects.toThrow(/Go plan/);
    aiUsage.findOneAndUpdate.mockResolvedValue({ _id: "u2", count: goLimit });
    await expect(consumeDailyAllowance("user-2", "aiMessages", "go")).resolves.toBeUndefined();
  });

  it("resolves the plan from the user record when it is not supplied", async () => {
    user.findById.mockReturnValue(chain({ plan: "pro" }));
    aiUsage.findOneAndUpdate.mockResolvedValue({ _id: "u3", count: 299 });
    await expect(consumeDailyAllowance("user-3", "aiMessages")).resolves.toBeUndefined();
    expect(user.findById).toHaveBeenCalledWith("user-3");
  });
});

describe("visual lesson and quiz enforcement", () => {
  it("blocks and rolls back exhausted visual lesson allowances", async () => {
    counter.findOneAndUpdate.mockResolvedValue({ _id: "c1", visualLessons: 4, quizSubmissions: 0 });
    await expect(consumeDailyAllowance("user-4", "visualLessons", "free")).rejects.toThrow(/visual lessons/);
    expect(counter.updateOne).toHaveBeenCalledWith({ _id: "c1" }, { $inc: { visualLessons: -1 } });
  });

  it("enforces quiz submission allowances separately", async () => {
    counter.findOneAndUpdate.mockResolvedValue({ _id: "c2", visualLessons: 0, quizSubmissions: 3 });
    await expect(consumeDailyAllowance("user-5", "quizSubmissions", "free")).rejects.toThrow(/quiz submissions/);
    expect(counter.updateOne).toHaveBeenCalledWith({ _id: "c2" }, { $inc: { quizSubmissions: -1 } });
  });

  it("admits paid plans with larger allowances", async () => {
    counter.findOneAndUpdate.mockResolvedValue({ _id: "c3", visualLessons: 29, quizSubmissions: 0 });
    await expect(consumeDailyAllowance("user-6", "visualLessons", "go")).resolves.toBeUndefined();
    expect(counter.updateOne).not.toHaveBeenCalled();
  });
});

describe("model access", () => {
  it("lets every plan choose a model and keeps premium access plan-gated", () => {
    expect(effectiveDailyAiLimit("free", 20)).toBe(20);
    expect(modelSelectionDenial("free", "anthropic/claude-sonnet-4.5", "openai/gpt-4o-mini")).toBeNull();
    expect(modelSelectionDenial("pro", "anthropic/claude-sonnet-4.5", "openai/gpt-4o-mini")).toBeNull();
    // The premium gate is enforced separately from the selection gate.
    expect(planHasFeature("free", "premium_models")).toBe(false);
    expect(planHasFeature("pro", "premium_models")).toBe(true);
  });
});

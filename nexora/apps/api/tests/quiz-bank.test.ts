import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The bank is what keeps quizzes cheap: reuse first, generate only the shortfall,
 * store only verified questions, and never pay twice for the same question.
 */
const completeChat = vi.fn();
vi.mock("../src/services/aiProvider.js", () => ({
  completeChat: (...args: unknown[]) => completeChat(...args),
  configuredProviders: () => ["openrouter"],
}));

const questionModel = { find: vi.fn(), findOne: vi.fn(), create: vi.fn(), updateMany: vi.fn() };
const logCreate = vi.fn();
vi.mock("../src/models/Question.js", () => ({ Question: questionModel }));
vi.mock("../src/models/QuizLab.js", () => ({ QuizGenerationLog: { create: (...args: unknown[]) => logCreate(...args) } }));

const env = (await import("../src/config/env.js")).default;
const { ensureBankQuestions, extractQuestionArray, findBankQuestions } = await import("../src/services/quizBankService.js");

function chain(value: unknown) {
  const builder: Record<string, unknown> = {};
  builder.sort = () => builder;
  builder.limit = () => builder;
  builder.select = () => builder;
  builder.lean = async () => value;
  return builder;
}

function bankQuestion(index: number) {
  return {
    _id: `64b7f00000000000000001${String(index).padStart(2, "0")}`,
    type: "multiple_choice",
    stem: `Bank question number ${index} about cell organelles?`,
    options: ["Mitochondrion", "Nucleus", "Ribosome", "Golgi body"],
    correctAnswer: "Mitochondrion",
    explanation: "Mitochondria release energy as ATP; the other organelles have different jobs.",
    topic: "Cells",
    difficulty: "medium",
    marks: 1,
  };
}

function aiQuestion(index: number) {
  return {
    format: "multiple_choice",
    stem: `Which organelle performs respiration in an animal cell (variant ${index})?`,
    options: ["Mitochondrion", "Nucleus", "Ribosome", "Golgi body"],
    correctAnswers: ["Mitochondrion"],
    explanation: "Mitochondria carry out respiration and release usable energy as ATP, while the nucleus stores DNA.",
    distractorRationale: "Students often confuse the nucleus with the energy organelle.",
  };
}

const REQUEST = {
  subject: "Biology",
  topic: "Cells",
  classLevel: "SS2",
  difficulty: "medium" as const,
  formats: ["multiple_choice" as const],
  count: 5,
  source: "student" as const,
};

beforeEach(() => {
  completeChat.mockReset();
  questionModel.find.mockReset();
  questionModel.findOne.mockReset();
  questionModel.create.mockReset();
  questionModel.updateMany.mockReset();
  logCreate.mockReset().mockResolvedValue(undefined);
  env.GEMINI_API_KEY = "g";
  env.OPENROUTER_API_KEY = "o";
});

describe("extractQuestionArray", () => {
  it("reads JSON from a fenced block", () => {
    const text = 'Here you go:\n```json\n{"questions":[{"format":"true_false"}]}\n```';
    expect(extractQuestionArray(text)).toHaveLength(1);
  });

  it("returns nothing when the model answers in prose", () => {
    expect(extractQuestionArray("I cannot help with that.")).toEqual([]);
  });
});

describe("bank reuse", () => {
  it("serves the bank without calling the AI when enough questions exist", async () => {
    const bank = Array.from({ length: 5 }, (_, index) => bankQuestion(index));
    questionModel.find.mockReturnValue(chain(bank));

    const result = await ensureBankQuestions(REQUEST);

    expect(completeChat).not.toHaveBeenCalled();
    expect(result.questions).toHaveLength(5);
    expect(result.generated).toBe(0);
    expect(result.reused).toBe(5);
  });

  it("asks the database for published, quality-gated questions of the requested format", async () => {
    questionModel.find.mockReturnValue(chain([]));
    await findBankQuestions(REQUEST, 5);
    const query = questionModel.find.mock.calls[0][0] as Record<string, unknown>;
    expect(query.status).toBe("published");
    expect(query.type).toEqual({ $in: ["multiple_choice"] });
    expect(query["quality.score"]).toEqual({ $gte: env.QUIZ_BANK_MIN_QUALITY });
  });
});

describe("generation", () => {
  it("generates only the shortfall and stores verified questions as published", async () => {
    // 2 already in the bank, 3 needed.
    questionModel.find
      .mockReturnValueOnce(chain([bankQuestion(1), bankQuestion(2)]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([bankQuestion(1), bankQuestion(2), bankQuestion(3), bankQuestion(4), bankQuestion(5)]));
    questionModel.findOne.mockReturnValue({ select: () => ({ lean: async () => null }) });
    questionModel.create.mockImplementation(async (doc: Record<string, unknown>) => ({ ...doc, _id: "64b7f0000000000000000999" }));

    completeChat
      .mockResolvedValueOnce({ text: JSON.stringify({ questions: [aiQuestion(1), aiQuestion(2), aiQuestion(3)] }), provider: "openrouter", model: "google/gemini-2.5-flash-lite", attempts: [] })
      .mockResolvedValueOnce({
        text: JSON.stringify({ verdicts: [0, 1, 2].map((index) => ({ index, answerCorrect: true, singleCorrectOption: true, explanationSound: true, distractorsPlausible: true })) }),
        provider: "openrouter",
        model: "google/gemini-2.5-flash-lite",
        attempts: [],
      });

    const result = await ensureBankQuestions(REQUEST);

    expect(questionModel.create).toHaveBeenCalledTimes(3);
    const stored = questionModel.create.mock.calls[0][0] as Record<string, unknown>;
    expect(stored.status).toBe("published");
    expect(stored.source).toBe("ai");
    expect(stored.classLevel).toBe("SS2");
    expect((stored.quality as { verifiedBy: string }).verifiedBy).toBe("ai-verifier");
    expect(String(stored.fingerprint)).toMatch(/^[0-9a-f]{8}$/);
    expect(result.questions).toHaveLength(5);
    expect(logCreate).toHaveBeenCalledTimes(1);
  });

  it("keeps questions the verifier rejects out of the student's quiz", async () => {
    questionModel.find
      .mockReturnValueOnce(chain([bankQuestion(1)]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([bankQuestion(1)]))
      .mockReturnValue(chain([]));
    questionModel.findOne.mockReturnValue({ select: () => ({ lean: async () => null }) });
    questionModel.create.mockImplementation(async (doc: Record<string, unknown>) => ({ ...doc, _id: "64b7f0000000000000000999" }));

    completeChat
      .mockResolvedValueOnce({ text: JSON.stringify({ questions: [aiQuestion(1)] }), provider: "openrouter", model: "m", attempts: [] })
      .mockResolvedValueOnce({
        text: JSON.stringify({ verdicts: [{ index: 0, answerCorrect: false, singleCorrectOption: true, explanationSound: true, distractorsPlausible: true }] }),
        provider: "openrouter",
        model: "m",
        attempts: [],
      });

    await ensureBankQuestions({ ...REQUEST, count: 3 });

    // Stored, but as a draft for the admin quality queue — never published.
    expect(questionModel.create).toHaveBeenCalledTimes(1);
    expect((questionModel.create.mock.calls[0][0] as Record<string, unknown>).status).toBe("draft");
  });

  it("fails clearly when the model returns nothing usable", async () => {
    questionModel.find.mockReturnValue(chain([]));
    completeChat.mockResolvedValueOnce({ text: "Sorry, I can't do that.", provider: "openrouter", model: "m", attempts: [] });
    await expect(ensureBankQuestions(REQUEST)).rejects.toThrow(/no usable questions/i);
  });

  it("does not pay twice for a question that already exists", async () => {
    questionModel.find.mockReturnValue(chain([]));
    // The fingerprint lookup finds an existing row → nothing is stored.
    questionModel.findOne.mockReturnValue({ select: () => ({ lean: async () => ({ _id: "existing" }) }) });
    questionModel.create.mockResolvedValue({});

    completeChat
      .mockResolvedValueOnce({ text: JSON.stringify({ questions: [aiQuestion(1)] }), provider: "openrouter", model: "m", attempts: [] })
      .mockResolvedValueOnce({ text: JSON.stringify({ verdicts: [{ index: 0, answerCorrect: true, singleCorrectOption: true, explanationSound: true, distractorsPlausible: true }] }), provider: "openrouter", model: "m", attempts: [] });

    await expect(ensureBankQuestions({ ...REQUEST, count: 3 })).rejects.toThrow(/No questions could be prepared/i);
    expect(questionModel.create).not.toHaveBeenCalled();
  });
});

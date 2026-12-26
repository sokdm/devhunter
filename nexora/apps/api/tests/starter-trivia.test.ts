import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Starter trivia seeding. A fresh deployment must be playable without an admin
 * uploading anything, and repeated boots must never duplicate the bank.
 */
const questionModel = { countDocuments: vi.fn(), insertMany: vi.fn() };
const quizModel = { exists: vi.fn(), create: vi.fn() };

vi.mock("../src/models/Question.js", () => ({ Question: questionModel }));
vi.mock("../src/models/Quiz.js", () => ({ Quiz: quizModel }));

const { ensureStarterTrivia } = await import("../src/services/starterTrivia.js");

beforeEach(() => {
  questionModel.countDocuments.mockReset().mockResolvedValue(0);
  questionModel.insertMany.mockReset();
  quizModel.exists.mockReset().mockResolvedValue(null);
  quizModel.create.mockReset().mockResolvedValue({});
  questionModel.insertMany.mockImplementation(async (docs: { subject: string }[]) =>
    docs.map((doc, index) => ({ ...doc, _id: `question-${index}`, subject: doc.subject })),
  );
});

describe("starter trivia bank", () => {
  it("does nothing once a published question exists", async () => {
    questionModel.countDocuments.mockResolvedValue(6);
    await ensureStarterTrivia();
    expect(questionModel.insertMany).not.toHaveBeenCalled();
    expect(quizModel.create).not.toHaveBeenCalled();
  });

  it("publishes human-reviewed questions only", async () => {
    await ensureStarterTrivia();
    const docs = questionModel.insertMany.mock.calls[0][0] as { status: string; source: string; marks: number; type: string }[];
    expect(docs.length).toBeGreaterThanOrEqual(20);
    expect(docs.every((doc) => doc.status === "published")).toBe(true);
    expect(docs.every((doc) => doc.source === "human")).toBe(true);
    expect(docs.every((doc) => doc.marks >= 1)).toBe(true);
    // Every supported question type is represented, so the trivia UI has variety.
    const types = new Set(docs.map((doc) => doc.type));
    expect(types.has("multiple_choice")).toBe(true);
    expect(types.has("true_false")).toBe(true);
    expect(types.has("fill_blank")).toBe(true);
  });

  it("creates one published round per seeded subject, wired to real questions", async () => {
    await ensureStarterTrivia();
    const rounds = quizModel.create.mock.calls.map((call) => call[0] as { title: string; subject: string; status: string; questionIds: string[]; questionCount: number; timeLimitSeconds: number });
    expect(rounds.length).toBeGreaterThanOrEqual(4);
    for (const round of rounds) {
      expect(round.status).toBe("published");
      expect(round.questionIds.length).toBeGreaterThan(0);
      expect(round.questionCount).toBe(round.questionIds.length);
      expect(round.timeLimitSeconds).toBeGreaterThan(0);
    }
    expect(new Set(rounds.map((round) => round.title)).size).toBe(rounds.length);
  });

  it("skips a round whose title already exists", async () => {
    quizModel.exists.mockResolvedValue({ _id: "existing" });
    await ensureStarterTrivia();
    expect(questionModel.insertMany).toHaveBeenCalled();
    expect(quizModel.create).not.toHaveBeenCalled();
  });
});

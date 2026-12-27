import { describe, expect, it } from "vitest";
import {
  buildQuizRecommendations,
  checkQuestionQuality,
  computeWeakTopics,
  dailyChallengeSpec,
  dayKey,
  markAnswers,
  multiSelectCorrect,
  questionFingerprint,
  quizGenerationLimit,
  quizMaxQuestions,
  quizSpecSchema,
  validateGeneratedQuestion,
  verdictApproves,
  type AiQuestion,
  type TopicPerformance,
} from "@nexora/shared";

/**
 * The quiz lab leans on these pure rules: a generated question is only servable
 * when it passes every deterministic check, duplicate questions collapse to one
 * fingerprint, and a multi-select answer is marked by set rather than order.
 */

function question(overrides: Partial<AiQuestion> = {}): AiQuestion {
  return {
    format: "multiple_choice",
    stem: "Which organelle releases energy from glucose in an animal cell?",
    options: ["Mitochondrion", "Nucleus", "Ribosome", "Golgi body"],
    correctAnswers: ["Mitochondrion"],
    explanation: "Mitochondria carry out respiration, releasing usable energy as ATP. The nucleus stores DNA and ribosomes build proteins.",
    ...overrides,
  };
}

describe("generated question validation", () => {
  it("accepts a well-formed multiple-choice question", () => {
    const result = validateGeneratedQuestion(question(), { formats: ["multiple_choice"], difficulty: "medium" });
    expect(result.ok).toBe(true);
    expect(result.quality.score).toBe(100);
  });

  it("rejects 'all of the above' and duplicate options", () => {
    const banned = validateGeneratedQuestion(question({ options: ["Mitochondrion", "Nucleus", "All of the above", "Golgi body"] }), { formats: ["multiple_choice"], difficulty: "medium" });
    expect(banned.ok).toBe(false);
    expect(banned.issues).toContain("no_banned_option");

    const duplicated = validateGeneratedQuestion(question({ options: ["Mitochondrion", "Mitochondrion", "Ribosome", "Golgi body"] }), { formats: ["multiple_choice"], difficulty: "medium" });
    expect(duplicated.ok).toBe(false);
    expect(duplicated.issues).toContain("options_distinct");
  });

  it("rejects an answer that is not one of the options", () => {
    const result = validateGeneratedQuestion(question({ correctAnswers: ["Chloroplast"] }), { formats: ["multiple_choice"], difficulty: "medium" });
    expect(result.ok).toBe(false);
    expect(result.issues).toContain("answer_in_options");
  });

  it("rejects a question whose format was not requested", () => {
    const result = validateGeneratedQuestion(question({ format: "true_false", options: ["True", "False"], correctAnswers: ["True"] }), { formats: ["multiple_choice"], difficulty: "medium" });
    expect(result.ok).toBe(false);
    expect(result.issues.some((issue) => issue.includes("not requested"))).toBe(true);
  });

  it("requires multi-select to have at least two correct answers but not all of them", () => {
    const base: Partial<AiQuestion> = {
      format: "multi_select",
      options: ["Mitochondrion", "Nucleus", "Ribosome", "Golgi body"],
      correctAnswers: ["Nucleus", "Ribosome"],
    };
    expect(validateGeneratedQuestion(question(base), { formats: ["multi_select"], difficulty: "medium" }).ok).toBe(true);
    expect(checkQuestionQuality(question({ ...base, correctAnswers: ["Nucleus"] }).valueOf() as AiQuestion).flags).toContain("ms_two_or_more_correct");
    expect(checkQuestionQuality({ ...question(base), correctAnswers: ["Mitochondrion", "Nucleus", "Ribosome", "Golgi body"] } as AiQuestion).flags).toContain("ms_not_all_correct");
  });

  it("rejects a hollow explanation", () => {
    // Too short to teach anything: the schema catches it before quality scoring.
    const short = validateGeneratedQuestion(question({ explanation: "Mitochondrion" }), { formats: ["multiple_choice"], difficulty: "medium" });
    expect(short.ok).toBe(false);

    const stub = checkQuestionQuality(question({ explanation: "Mitochondria make ATP energy" }));
    expect(stub.flags).toContain("explanation_teaches");

    // Long enough, but it only repeats the answers instead of explaining why.
    const restated = checkQuestionQuality(question({
      format: "multi_select",
      options: ["Mitochondrion", "Nucleus", "Ribosome", "Golgi body"],
      correctAnswers: ["Mitochondrion", "Nucleus"],
      explanation: "mitochondrion nucleus.",
    }));
    expect(restated.flags).toContain("explanation_not_answer_only");
  });
});

describe("verification verdicts", () => {
  it("only approves when every check passes", () => {
    expect(verdictApproves({ index: 0, answerCorrect: true, singleCorrectOption: true, explanationSound: true, distractorsPlausible: true })).toBe(true);
    expect(verdictApproves({ index: 0, answerCorrect: true, singleCorrectOption: false, explanationSound: true, distractorsPlausible: true })).toBe(false);
    expect(verdictApproves(undefined)).toBe(false);
  });
});

describe("question fingerprints", () => {
  it("ignore case, punctuation and spacing", () => {
    const a = questionFingerprint({ subject: "Biology", topic: "Cells", stem: "Which organelle releases energy?" });
    const b = questionFingerprint({ subject: "biology", topic: "cells", stem: "  which   organelle RELEASES energy " });
    expect(a).toBe(b);
  });

  it("differ by class level and topic", () => {
    const base = { subject: "Biology", topic: "Cells", stem: "Which organelle releases energy?" };
    expect(questionFingerprint(base)).not.toBe(questionFingerprint({ ...base, classLevel: "SS1" }));
    expect(questionFingerprint(base)).not.toBe(questionFingerprint({ ...base, topic: "Genetics" }));
  });
});

describe("multi-select marking", () => {
  it("marks by set, not order", () => {
    expect(multiSelectCorrect(["Nucleus", "Ribosome"], ["Ribosome", "Nucleus"])).toBe(true);
    expect(multiSelectCorrect(["Nucleus"], ["Ribosome", "Nucleus"])).toBe(false);
    expect(multiSelectCorrect(["Nucleus", "Ribosome", "Golgi body"], ["Ribosome", "Nucleus"])).toBe(false);
  });

  it("flows through the shared marker without awarding a partial match", () => {
    const stored = [{ type: "multi_select" as const, correctAnswer: ["Nucleus", "Ribosome"], marks: 2 }];
    expect(markAnswers(stored, { "0": ["Ribosome", "Nucleus"] })[0].marksAwarded).toBe(2);
    expect(markAnswers(stored, { "0": ["Ribosome"] })[0].marksAwarded).toBe(0);
  });
});

describe("quiz spec and plan limits", () => {
  it("accepts a sensible spec and rejects an empty format list", () => {
    const spec = quizSpecSchema.parse({ classLevel: "SS2", subject: "Biology", topic: "Cells", formats: ["multiple_choice"], count: 10 });
    expect(spec.difficulty).toBe("medium");
    expect(spec.timed).toBe(true);
    expect(quizSpecSchema.safeParse({ classLevel: "SS2", subject: "Biology", topic: "Cells", formats: [] }).success).toBe(false);
  });

  it("scales generation allowance and question cap with the plan", () => {
    expect(quizGenerationLimit("free")).toBeLessThan(quizGenerationLimit("go"));
    expect(quizGenerationLimit("go")).toBeLessThan(quizGenerationLimit("pro"));
    expect(quizGenerationLimit("pro")).toBeLessThan(quizGenerationLimit("plus"));
    expect(quizMaxQuestions("free")).toBeLessThan(quizMaxQuestions("plus"));
    expect(quizGenerationLimit("unknown-plan")).toBe(quizGenerationLimit("free"));
  });
});

describe("daily challenge", () => {
  it("is deterministic for everyone on the same day and rotates daily", () => {
    const first = dailyChallengeSpec("2026-12-27");
    const repeat = dailyChallengeSpec("2026-12-27");
    expect(first).toEqual(repeat);
    expect(first.count).toBe(10);
    expect(first.classLevel).toBe("SS2");
    expect(quizSpecSchema.safeParse({ ...first, formats: ["multiple_choice"] }).success).toBe(true);
    expect(first.timed).toBe(true);
    const week = Array.from({ length: 5 }, (_, index) => dailyChallengeSpec(`2026-12-2${index + 1}`));
    expect(new Set(week.map((spec) => spec.subject)).size).toBeGreaterThan(1);
  });

  it("uses the UTC day key", () => {
    expect(dayKey(new Date("2026-12-27T23:59:59.000Z"))).toBe("2026-12-27");
    expect(dayKey(new Date("2026-12-28T00:00:01.000Z"))).toBe("2026-12-28");
  });
});

describe("weak topics and recommendations", () => {
  const stat = (topic: string, accuracy: number, attempts = 2): TopicPerformance => ({
    subject: "Biology",
    topic,
    attempts,
    correct: accuracy,
    total: 100,
    accuracy,
    lastAttemptedAt: "2026-12-27T10:00:00.000Z",
  });

  it("lists the weakest topics first and ignores mastered ones", () => {
    const weak = computeWeakTopics([stat("Cells", 92), stat("Genetics", 35), stat("Ecosystems", 55)]);
    expect(weak.map((entry) => entry.topic)).toEqual(["Genetics", "Ecosystems"]);
  });

  it("suggests easier practice below 40% and a stretch above 85%", () => {
    const recs = buildQuizRecommendations([stat("Genetics", 30), stat("Cells", 90, 3)]);
    expect(recs.find((rec) => rec.topic === "Genetics")?.difficulty).toBe("easy");
    expect(recs.find((rec) => rec.kind === "stretch")?.difficulty).toBe("hard");
  });

  it("falls back to a keep-going suggestion with no data", () => {
    expect(buildQuizRecommendations([])).toEqual([]);
  });
});

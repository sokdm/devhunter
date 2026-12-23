import { describe, expect, it } from "vitest";
import { buildAdaptiveRecommendations, computeSubjectStats, isLessonLocked, markAnswers, scoreFromResults, shuffle } from "@nexora/shared";
import { toStudentLesson } from "../src/services/learningService.js";
import { localDayBounds } from "../src/services/missionService.js";

describe("server-side marking", () => {
  const questions = [
    { type: "multiple_choice" as const, correctAnswer: "4", options: ["3", "4", "5"] },
    { type: "true_false" as const, correctAnswer: "True" },
    { type: "fill_blank" as const, correctAnswer: ["Water", "H2O"] },
    { type: "matching" as const, correctAnswer: ["a::1", "b::2"] },
    { type: "written" as const, correctAnswer: "Explain photosynthesis" },
  ];
  it("marks objective questions and flags written answers for manual marking", () => {
    const results = markAnswers(questions, { 0: "4", 1: "False", 2: "h2o", 3: { a: "1", b: "2" }, 4: "my answer" });
    expect(results.map((r) => r.correct)).toEqual([true, false, true, true, null]);
    const score = scoreFromResults(results);
    expect(score).toEqual({ earned: 3, total: 5, percentage: 60, pendingManual: 1 });
  });
  it("rejects wrong answers supplied by a tampered client payload", () => {
    expect(markAnswers(questions, { 0: "3" })[0].correct).toBe(false);
  });
});

describe("randomisation & progression", () => {
  it("shuffles deterministically with a seeded rng and preserves elements", () => {
    const seq = [0.9, 0.1, 0.5];
    let i = 0;
    const out = shuffle([1, 2, 3, 4], () => seq[i++ % seq.length]);
    expect(out.sort()).toEqual([1, 2, 3, 4]);
  });
  it("locks lessons until prerequisites are completed", () => {
    expect(isLessonLocked(["l1", "l2"], ["l1"])).toBe(true);
    expect(isLessonLocked(["l1", "l2"], ["l1", "l2"])).toBe(false);
    expect(isLessonLocked([], [])).toBe(false);
  });
});

describe("student lesson payload privacy", () => {
  it("removes exercise answer keys and explanations while retaining prompts", () => {
    const lesson = toStudentLesson({ blocks: [
      { type: "exercise", exercise: { kind: "multiple_choice", prompt: "2 + 2?", options: ["3", "4"], correctAnswer: "4", explanation: "Add two and two." } },
      { type: "text", text: "Welcome" },
    ] });
    expect(lesson.blocks[0]).toEqual({ type: "exercise", exercise: { kind: "multiple_choice", prompt: "2 + 2?", options: ["3", "4"] } });
    expect(lesson.blocks[1]).toEqual({ type: "text", text: "Welcome" });
  });
});

describe("student-local calendar day windows", () => {
  it("uses 23 and 25 hour windows across daylight saving changes", () => {
    const spring = localDayBounds("2026-03-08", "America/New_York");
    const autumn = localDayBounds("2026-11-01", "America/New_York");
    expect((spring.end.getTime() - spring.start.getTime()) / 3_600_000).toBe(23);
    expect((autumn.end.getTime() - autumn.start.getTime()) / 3_600_000).toBe(25);
  });
});

describe("adaptive recommendations (documented rules)", () => {
  it("recommends revision for <50% and challenges for >=85%", () => {
    const recs = buildAdaptiveRecommendations([
      { topic: "Fractions", subject: "Mathematics", attempts: 3, accuracy: 33, lastAttemptedAt: "2026-01-01" },
      { topic: "Cells", subject: "Biology", attempts: 4, accuracy: 92, lastAttemptedAt: "2026-01-02" },
      { topic: "Grammar", subject: "English", attempts: 2, accuracy: 66, lastAttemptedAt: "2026-01-03" },
    ]);
    expect(recs.find((r) => r.topic === "Fractions")?.kind).toBe("revision");
    expect(recs.find((r) => r.topic === "Cells")?.kind).toBe("challenge");
    expect(recs.find((r) => r.topic === "Grammar")?.kind).toBe("practice");
  });
  it("falls back to continuing the next lesson when there is no history", () => {
    expect(buildAdaptiveRecommendations([], "Algebra Basics")[0].kind).toBe("continue");
  });
  it("aggregates subject performance", () => {
    const stats = computeSubjectStats([
      { subject: "Mathematics", correct: 8, total: 10, timeSpentSeconds: 120, at: "2026-01-01" },
      { subject: "Mathematics", correct: 4, total: 10, timeSpentSeconds: 60, at: "2026-01-02" },
      { subject: "Biology", correct: 9, total: 10, timeSpentSeconds: 90, at: "2026-01-02" },
    ]);
    expect(stats[0]).toMatchObject({ subject: "Biology", accuracy: 90 });
    expect(stats.find((s) => s.subject === "Mathematics")).toMatchObject({ accuracy: 60, attempts: 2 });
  });
});

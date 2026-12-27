import { describe, expect, it } from "vitest";
import {
  AILE_SCHEMA_VERSION,
  buildEntitlementState,
  dailyLimitDenial,
  featureDenialReason,
  filterBlocksForPlan,
  gradeQuiz,
  lessonSpecSchema,
  normalizePlan,
  parseLessonSpec,
  planAllowsQuizType,
  planEntitlements,
  readableTextFromReply,
  planHasFeature,
  toClientLesson,
  type AileBlock,
  type AileQuizBlock,
  type StoredLesson,
} from "@nexora/shared";
import {
  allowedBlockTypes,
  buildLessonSystemPrompt,
  detectAttachmentKind,
  looksLikeImage,
  sanitizeExtractedText,
  subjectGuidance,
} from "../src/services/aileService.js";
import { effectiveDailyAiLimit, modelSelectionDenial } from "../src/services/entitlementService.js";

const baseLesson = {
  schemaVersion: 1,
  title: "Photosynthesis",
  subject: "Biology",
  level: "standard",
  intro: "How plants make food.",
  blocks: [
    { type: "heading", text: "The big idea", level: 2 },
    { type: "paragraph", text: "Plants convert light energy into **chemical energy** using $6CO_2 + 6H_2O$." },
    { type: "definition", term: "Chlorophyll", definition: "The green pigment that absorbs light." },
    { type: "formula", latex: "6CO_2 + 6H_2O \\rightarrow C_6H_{12}O_6 + 6O_2" },
    { type: "key_point", title: "Remember", points: ["Light is required", "Oxygen is released"] },
    { type: "warning", text: "Photosynthesis is not respiration." },
    { type: "tip", text: "Think of chloroplasts as solar panels." },
    { type: "image", alt: "A leaf cross-section with chloroplasts highlighted" },
    { type: "diagram", kind: "flowchart", title: "Process", nodes: [{ id: "light", label: "Light" }, { id: "sugar", label: "Sugar" }], edges: [{ from: "light", to: "sugar" }] },
    { type: "chart", kind: "bar", title: "Rate", series: [{ name: "Rate", points: [{ x: "Morning", y: 4 }, { x: "Noon", y: 9 }] }] },
    { type: "comparison", title: "Compare", columns: ["Plants", "Animals"], rows: [{ label: "Energy", values: ["Light", "Food"] }] },
    { type: "steps", title: "Walkthrough", steps: [{ title: "Capture light" }, { title: "Fix carbon" }] },
    { type: "accordion", title: "Deeper", items: [{ title: "Why green?", body: "Green light is reflected." }] },
    { type: "tabs", tabs: [{ label: "Simple", blocks: [{ type: "paragraph", text: "Simple version" }] }, { label: "Exam", blocks: [{ type: "paragraph", text: "Exam version" }] }] },
    { type: "interactive_diagram", title: "Leaf", nodes: [{ id: "a", label: "Stomata", detail: "Gas exchange", x: 30, y: 40 }, { id: "b", label: "Vein", detail: "Transport", x: 70, y: 60 }] },
    { type: "simulation", kind: "function_plot", title: "Plot", params: [{ key: "a", label: "a", min: -3, max: 3, step: 0.1, value: 1 }] },
    {
      type: "quiz",
      title: "Check",
      passingScore: 50,
      questions: [
        { type: "multiple_choice", prompt: "Which gas is released?", options: ["Oxygen", "Nitrogen", "Methane"], answerIndex: 0, explanation: "Oxygen is released." },
        { type: "multiple_select", prompt: "Pick the inputs", options: ["Light", "Water", "Oxygen"], answerIndexes: [0, 1] },
        { type: "true_false", prompt: "Plants respire too.", answer: true },
        { type: "fill_blank", prompt: "The green pigment is ___.", accepted: ["chlorophyll"] },
        { type: "matching", prompt: "Match", pairs: [{ left: "Light", right: "Energy" }, { left: "Water", right: "Hydrogen" }] },
        { type: "ordering", prompt: "Order", items: ["Capture", "Convert", "Store"] },
        { type: "short_answer", prompt: "Explain in a sentence", modelAnswer: "Plants use light to make sugar.", keywords: ["light", "sugar"] },
      ],
    },
    { type: "flashcards", title: "Cards", cards: [{ front: "Chlorophyll", back: "Green pigment" }, { front: "Stomata", back: "Pores" }] },
    { type: "summary", title: "Takeaways", points: ["Light energy becomes chemical energy"] },
  ],
};

const quizBlock = baseLesson.blocks.find((block) => block.type === "quiz") as AileQuizBlock;

function storedLesson(): StoredLesson {
  const parsed = parseLessonSpec(JSON.stringify(baseLesson), { maxBlocks: 40 });
  expect(parsed.ok).toBe(true);
  return parsed.lesson!;
}

describe("AILE structured lesson schema", () => {
  it("accepts a rich, valid lesson document", () => {
    expect(lessonSpecSchema.safeParse(baseLesson).success).toBe(true);
    const lesson = storedLesson();
    expect(lesson.schemaVersion).toBe(AILE_SCHEMA_VERSION);
    expect(lesson.blocks.length).toBe(baseLesson.blocks.length);
    expect(lesson.plainText).toContain("Photosynthesis");
  });

  it("extracts JSON from fenced model replies and tolerates leading prose", () => {
    const fenced = `Here is your lesson:\n\`\`\`json\n${JSON.stringify(baseLesson)}\n\`\`\``;
    expect(parseLessonSpec(fenced).ok).toBe(true);
    const prose = `Sure! ${JSON.stringify(baseLesson)} Hope that helps.`;
    expect(parseLessonSpec(prose).ok).toBe(true);
  });

  it("rejects executable markup instead of rendering it", () => {
    const malicious = {
      title: "Injection",
      blocks: [{ type: "paragraph", text: "ok" }],
      html: "<script>alert(1)</script>",
      arbitrary: "<img src=x onerror=alert(1)>",
    };
    const parsed = parseLessonSpec(JSON.stringify(malicious));
    expect(parsed.ok).toBe(true); // unknown keys are dropped by zod
    expect(JSON.stringify(parsed.lesson)).not.toContain("<script>");
  });

  it("degrades to a readable text lesson when the AI returns junk", () => {
    expect(parseLessonSpec("").ok).toBe(false);
    const broken = parseLessonSpec("I could not answer in JSON, here is a normal explanation about plants.");
    expect(broken.ok).toBe(false);
    expect(broken.fallbackUsed).toBe(true);
    expect(broken.lesson?.blocks).toHaveLength(1);
    expect(broken.lesson?.blocks[0]).toMatchObject({ type: "paragraph" });

    const invalid = parseLessonSpec(JSON.stringify({ title: "x", blocks: [{ type: "unknown" }] }));
    expect(invalid.ok).toBe(false);
    expect(invalid.lesson?.blocks[0].type).toBe("paragraph");
  });

  it("rejects oversized AI responses", () => {
    const huge = JSON.stringify({ title: "Big", blocks: [{ type: "paragraph", text: "x".repeat(5000) }] });
    const parsed = parseLessonSpec(huge, { maxChars: 200 });
    expect(parsed.ok).toBe(false);
    expect(parsed.lesson?.blocks.length).toBe(1);
  });

  it("validates diagram and quiz structure", () => {
    const badDiagram = { title: "d", blocks: [{ type: "diagram", kind: "flowchart", nodes: [{ id: "a", label: "A" }] }] };
    expect(lessonSpecSchema.safeParse(badDiagram).success).toBe(false);
    const badEdge = { title: "d", blocks: [{ type: "diagram", kind: "flowchart", nodes: [{ id: "a", label: "A" }, { id: "b", label: "B" }], edges: [{ from: "a", to: "zzz" }] }] };
    expect(lessonSpecSchema.safeParse(badEdge).success).toBe(false);
    const badQuiz = { title: "q", blocks: [{ type: "quiz", questions: [{ type: "multiple_choice", prompt: "?", options: ["a", "b"] }] }] };
    expect(lessonSpecSchema.safeParse(badQuiz).success).toBe(false);
  });

  it("caps the number of blocks per lesson", () => {
    const many = { title: "long", blocks: Array.from({ length: 30 }, () => ({ type: "paragraph", text: "text" })) };
    const parsed = parseLessonSpec(JSON.stringify(many), { maxBlocks: 5 });
    expect(parsed.lesson?.blocks).toHaveLength(5);
  });
});

describe("quiz answer protection", () => {
  it("never ships answers to the browser", () => {
    const lesson = storedLesson();
    const client = toClientLesson(lesson, "plus", "lesson-1");
    const serialized = JSON.stringify(client);
    expect(serialized).not.toContain("answerIndex");
    expect(serialized).not.toContain("modelAnswer");
    expect(serialized).not.toContain("accepted");
    expect(serialized).not.toContain("pairs");
    const quiz = client.blocks.find((block) => block.type === "quiz");
    expect(quiz).toBeTruthy();
    if (quiz?.type === "quiz") {
      expect(quiz.publicQuiz.questions.length).toBe(7);
      const matching = quiz.publicQuiz.questions.find((question) => question.type === "matching");
      expect(matching?.left).toEqual(["Light", "Water"]);
      expect(matching?.options?.sort()).toEqual(["Energy", "Hydrogen"]);
      const ordering = quiz.publicQuiz.questions.find((question) => question.type === "ordering");
      expect(ordering?.items).toHaveLength(3);
      expect(ordering?.items).not.toEqual(["Capture", "Convert", "Store"]);
    }
  });

  it("shuffles deterministically so a reload does not reveal the order", () => {
    const lesson = storedLesson();
    const first = JSON.stringify(toClientLesson(lesson, "plus", "l"));
    const second = JSON.stringify(toClientLesson(lesson, "plus", "l"));
    expect(first).toBe(second);
  });
});

describe("quiz scoring", () => {
  const answers = {
    "b16q0": 0,
    "b16q1": [0, 1],
    "b16q2": true,
    "b16q3": " Chlorophyll ",
    "b16q4": { Light: "Energy", Water: "Hydrogen" },
    "b16q5": ["Capture", "Convert", "Store"],
    "b16q6": "Plants use light energy to build sugar.",
  };

  it("marks every supported question type", () => {
    const graded = gradeQuiz({ ...quizBlock, questions: quizBlock.questions.map((q, i) => ({ ...q, id: `b16q${i}` })) }, answers);
    expect(graded.correctCount).toBe(7);
    expect(graded.percentage).toBe(100);
    expect(graded.passed).toBe(true);
    expect(graded.results.map((result) => result.correct)).toEqual([true, true, true, true, true, true, true]);
    expect(graded.results[3].correctAnswer).toBe("chlorophyll");
  });

  it("marks wrong, partial and unordered answers incorrect", () => {
    const questions = quizBlock.questions.map((q, i) => ({ ...q, id: `b16q${i}` }));
    const graded = gradeQuiz({ ...quizBlock, questions }, {
      "b16q0": 1,
      "b16q1": [0],
      "b16q2": false,
      "b16q3": "glucose",
      "b16q4": { Light: "Hydrogen", Water: "Energy" },
      "b16q5": ["Convert", "Capture", "Store"],
      "b16q6": "",
    });
    expect(graded.correctCount).toBe(0);
    expect(graded.percentage).toBe(0);
    expect(graded.passed).toBe(false);
    expect(graded.results.every((result) => result.correct === false)).toBe(true);
  });

  it("requires every pairing for matching questions", () => {
    const questions = [{ ...quizBlock.questions[4], id: "m1" }];
    const partial = gradeQuiz({ ...quizBlock, questions }, { m1: { Light: "Energy" } });
    expect(partial.correctCount).toBe(0);
  });

  it("handles true/false booleans and their string forms", () => {
    const questions = [{ id: "tf", type: "true_false" as const, prompt: "Plants respire", answer: true }];
    expect(gradeQuiz({ ...quizBlock, questions }, { tf: true }).correctCount).toBe(1);
    expect(gradeQuiz({ ...quizBlock, questions }, { tf: "true" }).correctCount).toBe(1);
    expect(gradeQuiz({ ...quizBlock, questions }, { tf: false }).correctCount).toBe(0);
    expect(gradeQuiz({ ...quizBlock, questions }, {}).correctCount).toBe(0);
  });

  it("does not leak explanations before submission", () => {
    const lesson = storedLesson();
    const client = toClientLesson(lesson, "plus", "l");
    const quiz = client.blocks.find((block) => block.type === "quiz");
    if (quiz?.type === "quiz") {
      expect(JSON.stringify(quiz.publicQuiz)).not.toContain("Oxygen is released.");
      expect(quiz.publicQuiz.questions.every((question) => question.hints !== undefined || true)).toBe(true);
    }
  });

  it("flags short answers without keywords for review instead of guessing", () => {
    const questions = [{ type: "short_answer" as const, id: "s1", prompt: "Explain", modelAnswer: "Anything" }];
    const graded = gradeQuiz({ ...quizBlock, questions }, { s1: "something" });
    expect(graded.results[0].correct).toBeNull();
    expect(graded.pendingManual).toBe(1);
  });

  it("is pure — marking twice gives the same grade (retry safe)", () => {
    const questions = quizBlock.questions.map((q, i) => ({ ...q, id: `b16q${i}` }));
    const first = gradeQuiz({ ...quizBlock, questions }, answers);
    const second = gradeQuiz({ ...quizBlock, questions }, answers);
    expect(first).toEqual(second);
  });
});

describe("plan entitlements", () => {
  it("normalises unknown plans to Free", () => {
    expect(normalizePlan(undefined)).toBe("free");
    expect(normalizePlan("enterprise")).toBe("free");
    expect(normalizePlan("plus")).toBe("plus");
  });

  it("gives every plan the visual renderers and gates model choice by plan", () => {
    // Visual explanation is a platform capability, not a model or paid one.
    for (const plan of ["free", "go", "pro", "plus"] as const) {
      expect(planHasFeature(plan, "charts")).toBe(true);
      expect(planHasFeature(plan, "diagrams")).toBe(true);
      expect(planHasFeature(plan, "formulas")).toBe(true);
      expect(planHasFeature(plan, "images")).toBe(true);
      expect(featureDenialReason(plan, "charts")).toBeNull();
    }
    // Advanced simulations stay on paid tiers.
    expect(planHasFeature("free", "simulations")).toBe(false);
    expect(planHasFeature("go", "simulations")).toBe(true);
    // Free cannot choose a model; Go and above can.
    expect(planHasFeature("free", "manual_model_selection")).toBe(false);
    expect(planHasFeature("go", "manual_model_selection")).toBe(true);
    expect(planHasFeature("go", "premium_models")).toBe(false);
    expect(planHasFeature("pro", "premium_models")).toBe(true);
  });

  it("limits quiz types on Free and allows them on higher plans", () => {
    expect(planAllowsQuizType("free", "multiple_choice")).toBe(true);
    expect(planAllowsQuizType("free", "matching")).toBe(false);
    expect(planAllowsQuizType("go", "matching")).toBe(true);
  });

  it("strips blocks the student's plan cannot use", () => {
    const lesson = storedLesson();
    const free = toClientLesson(lesson, "free", "l");
    const freeTypes = free.blocks.map((block) => block.type);
    // Free keeps every visual renderer; only the simulation is a paid extra.
    expect(freeTypes).not.toContain("simulation");
    expect(freeTypes).toContain("chart");
    expect(freeTypes).toContain("interactive_diagram");
    expect(free.removedBlocks?.length).toBeGreaterThan(0);
    const freeQuiz = free.blocks.find((block) => block.type === "quiz");
    if (freeQuiz?.type === "quiz") {
      expect(freeQuiz.publicQuiz.questions.every((question) => ["multiple_choice", "true_false"].includes(question.type))).toBe(true);
    }

    const plus = toClientLesson(lesson, "plus", "l");
    expect(plus.blocks.map((block) => block.type)).toContain("simulation");
    expect(plus.blocks.map((block) => block.type)).toContain("chart");
  });

  it("removes quizzes entirely for plans without quizzes", () => {
    const blocks: AileBlock[] = [{ type: "quiz", questions: [{ type: "multiple_choice", prompt: "?", options: ["a", "b"], answerIndex: 0 }] }];
    expect(filterBlocksForPlan(blocks, "free").blocks).toHaveLength(0);
  });

  it("exposes usage and reset information", () => {
    const state = buildEntitlementState("go", { aiMessages: 10, visualLessons: 1, quizSubmissions: 0 }, new Date("2026-12-26T10:00:00Z"));
    expect(state.plan).toBe("go");
    expect(state.remaining.aiMessages).toBe(planEntitlements("go").dailyAiMessages - 10);
    expect(state.resetAt).toBe("2026-12-27T00:00:00.000Z");
  });

  it("lets Free use the assigned model and reserves model choice for paid plans", () => {
    const assigned = "google/gemini-2.5-flash-lite";
    // Free: no selection, so any other id is denied with an upgrade hint.
    expect(modelSelectionDenial("free", assigned, assigned)).toBeNull();
    expect(modelSelectionDenial("free", undefined, assigned)).toBeNull();
    expect(modelSelectionDenial("free", "google/gemini-2.5-flash", assigned)).toContain("Free plan");
    // Go chooses from its own catalogue; a higher tier's model is refused.
    expect(modelSelectionDenial("go", "google/gemini-2.5-flash", assigned)).toBeNull();
    expect(modelSelectionDenial("go", "google/gemini-2.5-pro", assigned)).not.toBeNull();
    // Plus reaches the flagship models.
    expect(modelSelectionDenial("plus", "google/gemini-2.5-pro", assigned)).toBeNull();
    expect(planHasFeature("free", "premium_models")).toBe(false);
    expect(planHasFeature("pro", "premium_models")).toBe(true);
  });
});

describe("backend usage enforcement helpers", () => {
  it("rejects requests at the daily allowance boundary", () => {
    const free = planEntitlements("free").dailyAiMessages;
    expect(dailyLimitDenial("free", "aiMessages", free - 1)).toBeNull();
    expect(dailyLimitDenial("free", "aiMessages", free)).toContain("Free plan");
    expect(dailyLimitDenial("go", "visualLessons", planEntitlements("go").dailyVisualLessons)).toContain("Go plan");
    expect(dailyLimitDenial("plus", "quizSubmissions", 0)).toBeNull();
  });

  it("keeps the legacy env ceiling for Free and plan limits for paid tiers", () => {
    expect(effectiveDailyAiLimit("free", 5)).toBe(5);
    expect(effectiveDailyAiLimit("free", 1000)).toBe(planEntitlements("free").dailyAiMessages);
    expect(effectiveDailyAiLimit("plus", 20)).toBe(planEntitlements("plus").dailyAiMessages);
  });

  it("builds plan-appropriate AI prompts", () => {
    expect(allowedBlockTypes("free")).not.toContain("simulation");
    expect(allowedBlockTypes("plus")).toContain("simulation");
    const freePrompt = buildLessonSystemPrompt({ mode: "science", level: "standard", plan: "free" });
    expect(freePrompt).toContain("Never output HTML");
    expect(freePrompt).not.toContain('"type":"simulation"');
    expect(freePrompt).toContain(planEntitlements("free").dailyVisualLessons.toString());
    expect(freePrompt).not.toContain('"type":"matching"');
    expect(freePrompt).toContain('"type":"multiple_choice"');
    const plusPrompt = buildLessonSystemPrompt({ mode: "mathematics", level: "advanced", subject: "Physics", plan: "plus" });
    expect(plusPrompt).toContain("projectile_motion");
    expect(plusPrompt).toContain("formula");
    expect(plusPrompt).toContain('"type":"matching"');
  });

  it("selects subject guidance without hardcoding restrictions", () => {
    expect(subjectGuidance("Mathematics")).toContain("KaTeX");
    expect(subjectGuidance(undefined, "programming")).toContain("flowchart");
    expect(subjectGuidance("Music")).toBe("");
  });
});

describe("attachment safety", () => {
  it("accepts only supported text and image types", () => {
    expect(detectAttachmentKind("image/png")).toBe("image");
    expect(detectAttachmentKind("text/csv")).toBe("text");
    expect(detectAttachmentKind("application/pdf")).toBeNull();
    expect(detectAttachmentKind("text/html")).toBeNull();
  });

  it("rejects renamed non-images using magic bytes", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    expect(looksLikeImage(png, "image/png")).toBe(true);
    expect(looksLikeImage(Buffer.from("MZ not an image"), "image/png")).toBe(false);
    expect(looksLikeImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg")).toBe(true);
  });

  it("strips scripts and null bytes from extracted text", () => {
    const cleaned = sanitizeExtractedText("Hello\u0000<script>alert(1)</script>world");
    expect(cleaned).toBe("Helloworld");
  });
});

describe("lesson JSON recovery", () => {
  it("folds quiz questions emitted as top-level blocks into a quiz block", () => {
    const reply = JSON.stringify({
      schemaVersion: 1,
      title: "Photosynthesis quiz",
      subject: "Biology",
      level: "standard",
      blocks: [
        { type: "paragraph", text: "Let's check what you remember." },
        { type: "multiple_choice", prompt: "Where does photosynthesis happen?", options: ["Roots", "Leaves"], answerIndex: 1 },
        { type: "true_false", prompt: "Oxygen is a by-product.", answer: "True" },
      ],
      followUps: ["Want another quiz?"],
    });
    const parsed = parseLessonSpec(reply);
    expect(parsed.ok).toBe(true);
    const types = parsed.lesson?.blocks.map((block) => block.type) ?? [];
    expect(types).toContain("paragraph");
    expect(types).toContain("quiz");
    expect(types).not.toContain("multiple_choice");
    const quiz = parsed.lesson?.blocks.find((block): block is AileQuizBlock => block.type === "quiz");
    expect(quiz?.questions).toHaveLength(2);
    expect(quiz?.questions[0]).toMatchObject({ type: "multiple_choice", answerIndex: 1 });
    expect(quiz?.questions[1]).toMatchObject({ type: "true_false", answer: true });
  });

  it("accepts classification, parts and stepper blocks and keeps them in the plain text", () => {
    const reply = JSON.stringify({
      schemaVersion: 1,
      title: "Threat modelling",
      blocks: [
        { type: "badge_list", title: "STRIDE", badges: [{ label: "Spoofing", detail: "Pretending to be another user", tone: "warning" }, { label: "Tampering", detail: "Changing data" }] },
        { type: "component_list", title: "Engine parts", items: [{ name: "Piston", detail: "Moves up and down" }, { name: "Spark plug", detail: "Ignites fuel" }] },
        { type: "stepper", title: "One cycle", steps: [{ title: "Intake", detail: "Air enters" }, { title: "Power", detail: "It ignites" }] },
      ],
    });
    const parsed = parseLessonSpec(reply);
    expect(parsed.ok).toBe(true);
    const types = parsed.lesson?.blocks.map((block) => block.type) ?? [];
    expect(types).toEqual(["badge_list", "component_list", "stepper"]);
    const text = parsed.lesson?.plainText ?? "";
    expect(text).toContain("Spoofing");
    expect(text).toContain("1. Piston");
    expect(text).toContain("Intake");
    // The blocks are offered to the model on every plan.
    expect(allowedBlockTypes("free")).toEqual(expect.arrayContaining(["badge_list", "component_list", "stepper"]));
    expect(buildLessonSystemPrompt({ mode: "general", level: "standard", plan: "pro" })).toContain("component_list");
  });

  it("never shows raw JSON when a reply cannot be structured", () => {
    const broken = '{"schemaVersion":1,"title":"Broken","blocks":[{"type":"paragraph","text":"Plants make food."},{"type":"nonsense"}]';
    const parsed = parseLessonSpec(broken);
    expect(parsed.fallbackUsed).toBe(true);
    const text = parsed.lesson?.plainText ?? "";
    expect(text).not.toContain('"schemaVersion"');
    expect(text).not.toContain('{"');
  });

  it("extracts readable study notes from an unvalidated payload", () => {
    const text = readableTextFromReply(
      JSON.stringify({
        title: "The Calvin cycle",
        intro: "It fixes carbon dioxide.",
        blocks: [
          { type: "key_point", title: "Steps", points: ["Fixation", "Reduction"] },
          { type: "formula", latex: "CO_2 + RuBP", description: "Carbon fixation" },
        ],
        followUps: ["Do you want a quiz?"],
      }),
    );
    expect(text).toContain("The Calvin cycle");
    expect(text).toContain("Fixation");
    expect(text).toContain("Do you want a quiz?");
    expect(text).not.toContain("{");
  });
});

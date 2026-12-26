import { z } from "zod";
import { BLOCK_FEATURE_GATE, planEntitlements, type PlanFeature } from "./plans.js";

/**
 * AI Interactive Learning Engine (AILE) content schema, v1.
 *
 * The AI never returns HTML, JavaScript or Markdown-with-embedded-markup that
 * the browser executes. It returns a JSON document described by these zod
 * schemas. The API validates every field, strips entitlement-gated blocks, and
 * — critically — removes quiz answers before the payload reaches the browser.
 */

export const AILE_SCHEMA_VERSION = 1 as const;
export const AILE_MAX_BLOCKS = 40;
export const AILE_MAX_BLOCK_NESTING = 2;
export const AILE_MAX_CHARS = 60000;
export const AILE_MAX_QUIZ_QUESTIONS = 8;
export const AILE_MAX_OPTIONS = 6;
export const AILE_MAX_CHART_POINTS = 60;
export const AILE_MAX_DIAGRAM_NODES = 12;
export const AILE_MAX_IMAGE_URL = 600;

const short = (max = 240) => z.string().trim().min(1).max(max);
const body = (max = 4000) => z.string().trim().min(1).max(max);
const optionalShort = (max = 240) => short(max).optional();

export const AILE_BLOCK_TYPES = [
  "heading",
  "text",
  "paragraph",
  "definition",
  "key_point",
  "example",
  "warning",
  "tip",
  "formula",
  "image",
  "diagram",
  "chart",
  "comparison",
  "badge_list",
  "component_list",
  "stepper",
  "steps",
  "accordion",
  "tabs",
  "interactive_diagram",
  "simulation",
  "quiz",
  "flashcards",
  "summary",
] as const;
export type AileBlockType = (typeof AILE_BLOCK_TYPES)[number];

/**
 * Blocks that render as a picture rather than prose. Every lesson should carry
 * at least one, whatever model wrote it — the renderer is Nexora's, so visual
 * quality does not depend on the provider.
 */
export const AILE_VISUAL_BLOCK_TYPES = ["diagram", "interactive_diagram", "chart", "simulation", "formula", "image"] as const;
export type AileVisualBlockType = (typeof AILE_VISUAL_BLOCK_TYPES)[number];
export function isVisualBlockType(type: string): type is AileVisualBlockType {
  return (AILE_VISUAL_BLOCK_TYPES as readonly string[]).includes(type);
}

export const TONE = ["info", "success", "warning", "tip", "advanced", "neutral"] as const;
export type Tone = (typeof TONE)[number];

const toneSchema = z.enum(TONE).optional();

/* ------------------------------------------------------------------ blocks */

const headingBlock = z.object({
  type: z.literal("heading"),
  text: short(160),
  level: z.union([z.literal(2), z.literal(3)]).optional(),
});

const textBlock = z.object({
  type: z.literal("text"),
  text: body(),
  tone: toneSchema,
});

const paragraphBlock = z.object({
  type: z.literal("paragraph"),
  text: body(),
  tone: toneSchema,
});

const definitionBlock = z.object({
  type: z.literal("definition"),
  term: short(120),
  definition: body(1200),
  example: body(900).optional(),
});

const keyPointBlock = z.object({
  type: z.literal("key_point"),
  title: optionalShort(120),
  points: z.array(body(600)).min(1).max(6),
  tone: toneSchema,
});

const exampleBlock = z.object({
  type: z.literal("example"),
  title: optionalShort(140),
  problem: body(1200).optional(),
  steps: z.array(body(700)).max(10).optional(),
  answer: body(600).optional(),
  text: body(2000).optional(),
});

const warningBlock = z.object({
  type: z.literal("warning"),
  title: optionalShort(120),
  text: body(1200),
});

const tipBlock = z.object({
  type: z.literal("tip"),
  title: optionalShort(120),
  text: body(1200),
});

const mathExpression = z.string().trim().min(1).max(1200);

const formulaBlock = z.object({
  type: z.literal("formula"),
  latex: mathExpression,
  description: body(1200).optional(),
  variables: z.array(z.object({ symbol: short(40), meaning: short(160) })).max(12).optional(),
  steps: z
    .array(
      z.object({
        latex: mathExpression,
        note: body(600).optional(),
      }),
    )
    .max(10)
    .optional(),
});

const imageBlock = z.object({
  type: z.literal("image"),
  alt: short(240),
  caption: body(600).optional(),
  /** Only ever an https URL that the platform (not the model) supplied. */
  url: z
    .string()
    .trim()
    .max(AILE_MAX_IMAGE_URL)
    .url()
    .refine((value) => value.startsWith("https://"), "Image URLs must use https")
    .optional(),
  credit: optionalShort(160),
  /** Guidance used to build a local SVG fallback when no URL exists. */
  description: body(1200).optional(),
});

const diagramNodeSchema = z.object({
  id: z.string().trim().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/, "Node ids must be simple slugs"),
  label: short(80),
  detail: body(500).optional(),
  group: optionalShort(40),
});

const diagramEdgeSchema = z.object({
  from: z.string().trim().min(1).max(40),
  to: z.string().trim().min(1).max(40),
  label: optionalShort(80),
  style: z.enum(["solid", "dashed"]).optional(),
});

const diagramBlock = z
  .object({
    type: z.literal("diagram"),
    kind: z.enum(["flowchart", "concept_map", "cycle", "timeline", "layers"]),
    title: optionalShort(140),
    nodes: z.array(diagramNodeSchema).min(2).max(AILE_MAX_DIAGRAM_NODES),
    edges: z.array(diagramEdgeSchema).max(24).optional(),
    caption: body(600).optional(),
  })
  .superRefine((value, ctx) => {
    const ids = new Set(value.nodes.map((n) => n.id));
    if (ids.size !== value.nodes.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Diagram node ids must be unique", path: ["nodes"] });
    }
    for (const [index, edge] of (value.edges ?? []).entries()) {
      if (!ids.has(edge.from) || !ids.has(edge.to)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Diagram edges must reference known nodes", path: ["edges", index] });
      }
    }
  });

const chartPointSchema = z.object({
  x: z.union([z.string().trim().max(24), z.number().finite()]),
  y: z.number().finite(),
});

const chartBlock = z
  .object({
    type: z.literal("chart"),
    kind: z.enum(["bar", "line", "area", "pie", "scatter"]),
    title: optionalShort(140),
    xLabel: optionalShort(60),
    yLabel: optionalShort(60),
    series: z
      .array(
        z.object({
          name: short(60),
          points: z.array(chartPointSchema).min(1).max(AILE_MAX_CHART_POINTS),
        }),
      )
      .min(1)
      .max(4),
    caption: body(600).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.kind === "pie" && value.series.length !== 1) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Pie charts use exactly one series", path: ["series"] });
    }
    const length = value.series[0]?.points.length ?? 0;
    value.series.forEach((series, index) => {
      if (series.points.length !== length) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "All chart series need the same number of points", path: ["series", index] });
      }
    });
  });

const comparisonBlock = z.object({
  type: z.literal("comparison"),
  title: optionalShort(140),
  columns: z.array(short(60)).min(2).max(4),
  rows: z
    .array(
      z.object({
        label: short(80),
        values: z.array(body(400)).min(2).max(4),
      }),
    )
    .min(1)
    .max(8),
});

const stepsBlock = z.object({
  type: z.literal("steps"),
  title: optionalShort(140),
  steps: z
    .array(
      z.object({
        title: short(140),
        body: body(1200).optional(),
        formula: mathExpression.optional(),
      }),
    )
    .min(2)
    .max(12),
});

const accordionBlock = z.object({
  type: z.literal("accordion"),
  title: optionalShort(140),
  items: z
    .array(
      z.object({
        title: short(160),
        body: body(2000),
      }),
    )
    .min(1)
    .max(10),
});

const tabsBlock = z.object({
  type: z.literal("tabs"),
  tabs: z
    .array(
      z.object({
        label: short(40),
        blocks: z.array(z.lazy(() => tabLeafUnion)).min(1).max(6),
      }),
    )
    .min(2)
    .max(4),
});

const interactiveNodeSchema = z.object({
  id: z.string().trim().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/),
  label: short(80),
  detail: body(700),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  group: optionalShort(40),
});

const interactiveDiagramBlock = z
  .object({
    type: z.literal("interactive_diagram"),
    title: optionalShort(140),
    prompt: body(400).optional(),
    nodes: z.array(interactiveNodeSchema).min(2).max(10),
    edges: z.array(diagramEdgeSchema).max(20).optional(),
    caption: body(600).optional(),
  })
  .superRefine((value, ctx) => {
    const ids = new Set(value.nodes.map((n) => n.id));
    if (ids.size !== value.nodes.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Hotspot ids must be unique", path: ["nodes"] });
    }
    (value.edges ?? []).forEach((edge, index) => {
      if (!ids.has(edge.from) || !ids.has(edge.to)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Hotspot edges must reference known parts", path: ["edges", index] });
      }
    });
  });

const simulationParamSchema = z
  .object({
    key: z.string().trim().min(1).max(30).regex(/^[a-z][a-z0-9_]*$/, "Parameter keys must be snake_case slugs"),
    label: short(60),
    min: z.number().finite().min(-1000).max(1000),
    max: z.number().finite().min(-1000).max(1000),
    step: z.number().finite().positive().max(100),
    value: z.number().finite(),
    unit: optionalShort(20),
  })
  .superRefine((param, ctx) => {
    if (param.min >= param.max) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "min must be less than max", path: ["min"] });
    if (param.value < param.min || param.value > param.max) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "value must be inside min..max", path: ["value"] });
  });

export const SIMULATION_KINDS = [
  "projectile_motion",
  "function_plot",
  "ohm_law",
  "ideal_gas",
  "pendulum",
  "population_growth",
  "concept_balance",
] as const;
export type SimulationKind = (typeof SIMULATION_KINDS)[number];

const simulationBlock = z.object({
  type: z.literal("simulation"),
  kind: z.enum(SIMULATION_KINDS),
  title: short(140),
  description: body(1000).optional(),
  params: z.array(simulationParamSchema).min(1).max(4),
  observation: body(600).optional(),
});

/* --------------------------------------------------------------- quiz */

export const QUIZ_QUESTION_TYPES = [
  "multiple_choice",
  "multiple_select",
  "true_false",
  "fill_blank",
  "matching",
  "ordering",
  "short_answer",
] as const;
export type AileQuizQuestionType = (typeof QUIZ_QUESTION_TYPES)[number];

export const quizQuestionSchema = z
  .object({
    id: z.string().trim().min(1).max(40).optional(),
    type: z.enum(QUIZ_QUESTION_TYPES),
    prompt: body(800),
    options: z.array(short(300)).min(2).max(AILE_MAX_OPTIONS).optional(),
    /** multiple_choice */
    answerIndex: z.number().int().min(0).max(AILE_MAX_OPTIONS - 1).optional(),
    /** multiple_select */
    answerIndexes: z.array(z.number().int().min(0).max(AILE_MAX_OPTIONS - 1)).min(1).max(AILE_MAX_OPTIONS).optional(),
    /** true_false */
    answer: z.boolean().optional(),
    /** fill_blank */
    accepted: z.array(short(200)).min(1).max(6).optional(),
    /** matching */
    pairs: z.array(z.object({ left: short(160), right: short(160) })).min(2).max(6).optional(),
    /** ordering — stored in the correct order */
    items: z.array(short(200)).min(2).max(6).optional(),
    /** short_answer */
    modelAnswer: body(800).optional(),
    keywords: z.array(short(80)).min(1).max(8).optional(),
    explanation: body(1200).optional(),
    hints: z.array(short(240)).max(2).optional(),
  })
  .superRefine((q, ctx) => {
    const fail = (message: string, path: string[] = []) => ctx.addIssue({ code: z.ZodIssueCode.custom, message, path });
    const hasOptions = Array.isArray(q.options) && q.options.length >= 2;
    if (q.type === "multiple_choice") {
      if (!hasOptions) fail("multiple_choice needs 2+ options", ["options"]);
      if (!Number.isInteger(q.answerIndex)) fail("multiple_choice needs answerIndex", ["answerIndex"]);
      else if (hasOptions && q.answerIndex! >= q.options!.length) fail("answerIndex is out of range", ["answerIndex"]);
    }
    if (q.type === "multiple_select") {
      if (!hasOptions) fail("multiple_select needs 2+ options", ["options"]);
      if (!q.answerIndexes?.length) fail("multiple_select needs answerIndexes", ["answerIndexes"]);
      else if (hasOptions && q.answerIndexes.some((i) => i >= q.options!.length)) fail("answerIndexes is out of range", ["answerIndexes"]);
    }
    if (q.type === "true_false" && typeof q.answer !== "boolean") fail("true_false needs a boolean answer", ["answer"]);
    if (q.type === "fill_blank" && !q.accepted?.length) fail("fill_blank needs accepted answers", ["accepted"]);
    if (q.type === "matching") {
      if (!q.pairs?.length) fail("matching needs pairs", ["pairs"]);
      else if (new Set(q.pairs.map((p) => p.left)).size !== q.pairs.length) fail("matching left items must be unique", ["pairs"]);
    }
    if (q.type === "ordering") {
      if (!q.items?.length) fail("ordering needs items", ["items"]);
      else if (new Set(q.items).size !== q.items.length) fail("ordering items must be unique", ["items"]);
    }
    if (q.type === "short_answer" && !q.modelAnswer) fail("short_answer needs a model answer", ["modelAnswer"]);
    if (q.type !== "matching" && q.pairs?.length) fail("pairs are only valid for matching", ["pairs"]);
  });

const quizBlock = z.object({
  type: z.literal("quiz"),
  title: optionalShort(160),
  mode: z.enum(["practice", "test"]).optional(),
  questions: z.array(quizQuestionSchema).min(1).max(AILE_MAX_QUIZ_QUESTIONS),
  passingScore: z.number().int().min(0).max(100).optional(),
});

const flashcardsBlock = z.object({
  type: z.literal("flashcards"),
  title: optionalShort(140),
  cards: z
    .array(
      z.object({
        front: short(300),
        back: body(900),
      }),
    )
    .min(2)
    .max(20),
});

const summaryBlock = z.object({
  type: z.literal("summary"),
  title: optionalShort(120),
  points: z.array(body(500)).min(1).max(8),
});

/* ------------------------------------------- classification / parts UI */

/**
 * A started, colour-coded row of short labels — the STRIDE-style strip used in
 * the reference lessons ("Spoofing", "Tampering", ...). Every badge is a label
 * plus one line of meaning, and each one carries a tone so the renderer can
 * paint it consistently.
 */
const badgeItemSchema = z.object({
  label: short(80),
  detail: body(400).optional(),
  tone: z.enum(TONE).optional(),
});
const badgeListBlock = z.object({
  type: z.literal("badge_list"),
  title: optionalShort(140),
  badges: z.array(badgeItemSchema).min(1).max(10),
  caption: body(600).optional(),
});

/**
 * A numbered, colour-coded parts list ("1 Request queue · 2 Engine · ..."),
 * used when a topic breaks into named components.
 */
const componentItemSchema = z.object({
  name: short(80),
  detail: body(500).optional(),
  tone: z.enum(TONE).optional(),
});
const componentListBlock = z.object({
  type: z.literal("component_list"),
  title: optionalShort(140),
  items: z.array(componentItemSchema).min(2).max(8),
  caption: body(600).optional(),
});

/** A walkthrough stepper: 2-5 short steps with a live one-at-a-time view. */
const stepperBlock = z.object({
  type: z.literal("stepper"),
  title: short(140),
  steps: z.array(z.object({ title: short(120), detail: body(800) })).min(2).max(5),
  caption: body(600).optional(),
});

const tabLeafUnion = z.union([
  paragraphBlock,
  textBlock,
  definitionBlock,
  keyPointBlock,
  exampleBlock,
  warningBlock,
  tipBlock,
  formulaBlock,
  imageBlock,
  summaryBlock,
]);

export const aileBlockSchema = z.union([
  headingBlock,
  textBlock,
  paragraphBlock,
  definitionBlock,
  keyPointBlock,
  exampleBlock,
  warningBlock,
  tipBlock,
  formulaBlock,
  imageBlock,
  diagramBlock,
  chartBlock,
  comparisonBlock,
  badgeListBlock,
  componentListBlock,
  stepperBlock,
  stepsBlock,
  accordionBlock,
  tabsBlock,
  interactiveDiagramBlock,
  simulationBlock,
  quizBlock,
  flashcardsBlock,
  summaryBlock,
]);

export type AileBlock = z.infer<typeof aileBlockSchema>;
export type AileQuizQuestion = z.infer<typeof quizQuestionSchema>;
export type AileQuizBlock = z.infer<typeof quizBlock>;
export type AileDiagramBlock = z.infer<typeof diagramBlock>;
export type AileChartBlock = z.infer<typeof chartBlock>;
export type AileImageBlock = z.infer<typeof imageBlock>;
export type AileSimulationBlock = z.infer<typeof simulationBlock>;
export type AileInteractiveDiagramBlock = z.infer<typeof interactiveDiagramBlock>;
export type AileTabsBlock = z.infer<typeof tabsBlock>;
export type AileAccordionBlock = z.infer<typeof accordionBlock>;
export type AileFlashcardsBlock = z.infer<typeof flashcardsBlock>;
export type AileBadgeListBlock = z.infer<typeof badgeListBlock>;
export type AileComponentListBlock = z.infer<typeof componentListBlock>;
export type AileStepperBlock = z.infer<typeof stepperBlock>;

/* --------------------------------------------------------------- lesson */

export const lessonSpecSchema = z.object({
  schemaVersion: z.number().int().min(1).max(1).optional(),
  title: short(160),
  subject: optionalShort(60),
  level: z.enum(["simpler", "standard", "advanced"]).optional(),
  intro: body(1200).optional(),
  blocks: z.array(aileBlockSchema).min(1).max(AILE_MAX_BLOCKS),
  followUps: z.array(short(120)).max(4).optional(),
});

export type AileLessonSpec = z.infer<typeof lessonSpecSchema>;

/** Stored server-side: the spec plus metadata needed to grade quizzes later. */
export interface StoredLesson {
  schemaVersion: typeof AILE_SCHEMA_VERSION;
  title: string;
  subject?: string;
  level?: "simpler" | "standard" | "advanced";
  intro?: string;
  blocks: AileBlock[];
  followUps: string[];
  plainText: string;
  createdAt: string;
}

export interface LessonParseResult {
  ok: boolean;
  lesson?: StoredLesson;
  error?: string;
  /** True when a non-JSON reply was coerced into a single text block. */
  fallbackUsed?: boolean;
}

/** Extracts the first balanced JSON object from a model reply (fenced or not). */
export function extractJsonObject(raw: string): string | null {
  if (typeof raw !== "string") return null;
  const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fence?.[1] ?? raw;
  const start = candidate.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < candidate.length; i += 1) {
    const char = candidate[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return candidate.slice(start, i + 1);
    }
  }
  return null;
}

export function lessonToPlainText(spec: Pick<AileLessonSpec, "title" | "intro" | "blocks">): string {
  const parts: string[] = [spec.title];
  if (spec.intro) parts.push(spec.intro);
  for (const block of spec.blocks) {
    switch (block.type) {
      case "heading":
      case "paragraph":
      case "text":
        parts.push(block.text);
        break;
      case "definition":
        parts.push(`${block.term}: ${block.definition}`);
        if (block.example) parts.push(block.example);
        break;
      case "key_point":
        if (block.title) parts.push(block.title);
        parts.push(...block.points);
        break;
      case "example":
        if (block.title) parts.push(block.title);
        if (block.problem) parts.push(block.problem);
        if (block.steps) parts.push(...block.steps);
        if (block.answer) parts.push(block.answer);
        if (block.text) parts.push(block.text);
        break;
      case "warning":
      case "tip":
        parts.push(`${block.title ?? block.type}: ${block.text}`);
        break;
      case "formula":
        parts.push(block.description ?? block.latex);
        if (block.steps) parts.push(...block.steps.map((step) => step.note ?? step.latex));
        break;
      case "image":
        parts.push(block.caption ?? block.alt);
        break;
      case "diagram":
      case "interactive_diagram":
        if (block.title) parts.push(block.title);
        parts.push(...block.nodes.map((node) => node.label));
        break;
      case "chart":
        if (block.title) parts.push(block.title);
        break;
      case "comparison":
        if (block.title) parts.push(block.title);
        parts.push(block.columns.join(" | "));
        parts.push(...block.rows.map((row) => `${row.label}: ${row.values.join(", ")}`));
        break;
      case "steps":
        if (block.title) parts.push(block.title);
        parts.push(...block.steps.map((step) => `${step.title}${step.body ? ` — ${step.body}` : ""}`));
        break;
      case "accordion":
        if (block.title) parts.push(block.title);
        parts.push(...block.items.map((item) => `${item.title}: ${item.body}`));
        break;
      case "tabs":
        parts.push(...block.tabs.flatMap((tab) => [tab.label, ...tab.blocks.map((leaf) => ("text" in leaf && leaf.text) || ("term" in leaf && leaf.term) || ("points" in leaf ? leaf.points.join(" ") : "") || "")]));
        break;
      case "simulation":
        parts.push(`${block.title}${block.description ? `: ${block.description}` : ""}`);
        break;
      case "quiz":
        parts.push(`Knowledge check: ${block.title ?? "Quiz"} (${block.questions.length} questions)`);
        break;
      case "flashcards":
        if (block.title) parts.push(block.title);
        parts.push(...block.cards.map((card) => `${card.front} — ${card.back}`));
        break;
      case "badge_list":
        if (block.title) parts.push(block.title);
        parts.push(...block.badges.map((badge) => `${badge.label}${badge.detail ? `: ${badge.detail}` : ""}`));
        break;
      case "component_list":
        if (block.title) parts.push(block.title);
        parts.push(...block.items.map((item, index) => `${index + 1}. ${item.name}${item.detail ? ` — ${item.detail}` : ""}`));
        break;
      case "stepper":
        parts.push(block.title);
        parts.push(...block.steps.map((step) => `${step.title}${step.detail ? ` — ${step.detail}` : ""}`));
        break;
      case "summary":
        if (block.title) parts.push(block.title);
        parts.push(...block.points);
        break;
      default:
        break;
    }
  }
  return parts.filter(Boolean).join("\n\n").slice(0, AILE_MAX_CHARS);
}

/**
 * Validates raw model output. Never throws: malformed replies degrade to a
 * readable text lesson so a student is never shown a blank answer.
 */
/**
 * Models sometimes emit quiz questions as top-level blocks ("multiple_choice",
 * "true_false", …) instead of wrapping them in a `quiz` block. That is a very
 * common and harmless mistake, so we fold those blocks into a quiz block rather
 * than rejecting the whole lesson and dumping raw JSON on the student.
 */
const QUIZ_LIKE_BLOCK_TYPES = new Set([
  "multiple_choice",
  "multiple_select",
  "true_false",
  "fill_blank",
  "matching",
  "ordering",
  "short_answer",
  "question",
]);

function normalizeQuestionLike(block: Record<string, unknown>): Record<string, unknown> | null {
  const question: Record<string, unknown> = { ...block };
  if (question.type === "question") {
    question.type = Array.isArray(question.options) && question.options.length >= 2 ? "multiple_choice" : "short_answer";
  }
  const options = Array.isArray(question.options) ? question.options : undefined;
  const answer = question.answer;
  if (question.type === "multiple_choice") {
    if (!Number.isInteger(question.answerIndex) && Number.isInteger(answer)) question.answerIndex = answer;
    if (!Number.isInteger(question.answerIndex) && typeof answer === "string" && options) {
      const index = options.findIndex((option) => String(option).trim().toLowerCase() === answer.trim().toLowerCase());
      if (index >= 0) question.answerIndex = index;
    }
    delete question.answer;
  }
  if (question.type === "true_false") {
    if (typeof answer === "string") question.answer = /^true$/i.test(answer.trim());
    if (!options) question.options = ["True", "False"];
  }
  delete question.title;
  return quizQuestionSchema.safeParse(question).success ? question : null;
}

/** Folds misplaced quiz-question blocks into a single valid `quiz` block. */
export function coerceLessonCandidate(parsed: unknown): unknown {
  if (!parsed || typeof parsed !== "object") return parsed;
  const spec = parsed as Record<string, unknown>;
  if (!Array.isArray(spec.blocks)) return parsed;
  const kept: unknown[] = [];
  const questions: Record<string, unknown>[] = [];
  for (const block of spec.blocks) {
    const type = (block as Record<string, unknown> | null)?.type;
    if (typeof type === "string" && QUIZ_LIKE_BLOCK_TYPES.has(type)) {
      const question = normalizeQuestionLike(block as Record<string, unknown>);
      if (question) questions.push(question);
      continue;
    }
    kept.push(block);
  }
  if (!questions.length) return parsed;
  const appended = questions.slice(0, AILE_MAX_QUIZ_QUESTIONS);
  const quizIndex = kept.findIndex((block) => (block as Record<string, unknown> | null)?.type === "quiz");
  if (quizIndex >= 0) {
    const quiz = kept[quizIndex] as Record<string, unknown>;
    const existing = Array.isArray(quiz.questions) ? (quiz.questions as unknown[]) : [];
    kept[quizIndex] = { ...quiz, questions: [...existing, ...appended].slice(0, AILE_MAX_QUIZ_QUESTIONS) };
  } else {
    kept.push({ type: "quiz", title: "Quick knowledge check", mode: "practice", questions: appended });
  }
  return { ...spec, blocks: kept };
}

/**
 * Turns a model reply that failed structured validation into readable study
 * notes. A student must never see raw JSON in the chat, so prose fields are
 * pulled out of the payload and everything else is dropped.
 */
export function readableTextFromReply(raw: string): string {
  const json = extractJsonObject(raw);
  if (json) {
    try {
      const parsed = JSON.parse(json) as Record<string, unknown>;
      const parts: string[] = [];
      const push = (value: unknown) => {
        if (typeof value === "string" && value.trim()) parts.push(value.trim());
      };
      push(parsed.title);
      push(parsed.intro);
      const blocks = Array.isArray(parsed.blocks) ? (parsed.blocks as Record<string, unknown>[]) : [];
      for (const block of blocks) {
        if (!block || typeof block !== "object") continue;
        switch (block.type) {
          case "heading":
          case "paragraph":
          case "text":
            push(block.text);
            break;
          case "definition":
            push(`${String(block.term ?? "")} — ${String(block.definition ?? "")}`);
            break;
          case "key_point":
          case "summary":
            push(block.title);
            for (const point of Array.isArray(block.points) ? block.points : []) push(`• ${String(point)}`);
            break;
          case "example":
            push(block.title);
            push(block.problem);
            for (const step of Array.isArray(block.steps) ? block.steps : []) push(String(step));
            push(block.answer);
            break;
          case "warning":
          case "tip":
            push(block.title);
            push(block.text);
            break;
          case "formula":
            push(block.description);
            push(typeof block.latex === "string" ? `$$${block.latex}$$` : "");
            break;
          case "steps":
          case "stepper":
            push(block.title);
            for (const step of Array.isArray(block.steps) ? (block.steps as Record<string, unknown>[]) : []) {
              push(`${String(step.title ?? "")}: ${String(step.body ?? step.detail ?? "")}`);
            }
            break;
          case "badge_list":
            push(block.title);
            for (const badge of Array.isArray(block.badges) ? (block.badges as Record<string, unknown>[]) : []) {
              push(`${String(badge.label ?? "")}${badge.detail ? ` — ${String(badge.detail)}` : ""}`);
            }
            break;
          case "component_list":
            push(block.title);
            for (const item of Array.isArray(block.items) ? (block.items as Record<string, unknown>[]) : []) {
              push(`${String(item.name ?? "")}${item.detail ? ` — ${String(item.detail)}` : ""}`);
            }
            break;
          default: {
            if (Array.isArray(block.questions)) {
              for (const question of block.questions as Record<string, unknown>[]) push(question?.prompt);
            } else {
              push(block.text ?? block.title);
            }
          }
        }
      }
      for (const followUp of Array.isArray(parsed.followUps) ? parsed.followUps : []) push(String(followUp));
      const text = parts.join("\n\n").trim();
      if (text) return text.slice(0, 6000);
    } catch {
      /* fall through to the plain-text path */
    }
  }
  const cleaned = raw
    .replace(/```(?:json)?[\s\S]*?```/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || cleaned.startsWith("{")) return "";
  return cleaned.slice(0, 6000);
}

export function parseLessonSpec(raw: string, options: { maxChars?: number; maxBlocks?: number; fallbackText?: string } = {}): LessonParseResult {
  const maxChars = Math.min(options.maxChars ?? AILE_MAX_CHARS, AILE_MAX_CHARS);
  if (typeof raw !== "string" || !raw.trim()) {
    return { ok: false, error: "The AI returned an empty response." };
  }
  if (raw.length > maxChars) {
    return { ok: false, error: "The AI response was too large.", fallbackUsed: true, lesson: buildFallbackLesson(raw.slice(0, 8000)) };
  }
  const json = extractJsonObject(raw);
  if (!json) {
    return { ok: false, error: "The AI reply was not structured JSON.", fallbackUsed: true, lesson: buildFallbackLesson(options.fallbackText ?? raw) };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, error: "The AI reply contained invalid JSON.", fallbackUsed: true, lesson: buildFallbackLesson(options.fallbackText ?? raw) };
  }
  let result = lessonSpecSchema.safeParse(parsed);
  if (!result.success) {
    // Retry once after folding misplaced quiz blocks into a valid quiz block.
    const coerced = lessonSpecSchema.safeParse(coerceLessonCandidate(parsed));
    if (coerced.success) result = coerced;
  }
  if (!result.success) {
    return {
      ok: false,
      error: `Structured lesson failed validation: ${result.error.issues.slice(0, 3).map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`).join("; ")}`,
      fallbackUsed: true,
      lesson: buildFallbackLesson(options.fallbackText ?? raw),
    };
  }
  const maxBlocks = Math.min(options.maxBlocks ?? AILE_MAX_BLOCKS, AILE_MAX_BLOCKS);
  const spec = result.data;
  const blocks = spec.blocks.slice(0, maxBlocks).map((block, index) => normalizeBlock(block, index));
  const lesson: StoredLesson = {
    schemaVersion: AILE_SCHEMA_VERSION,
    title: spec.title,
    subject: spec.subject,
    level: spec.level,
    intro: spec.intro,
    blocks,
    followUps: (spec.followUps ?? []).slice(0, 4),
    plainText: lessonToPlainText({ title: spec.title, intro: spec.intro, blocks }),
    createdAt: new Date().toISOString(),
  };
  return { ok: true, lesson };
}

export function buildFallbackLesson(text: string): StoredLesson {
  const clean = readableTextFromReply(text) || "The tutor could not build a structured lesson for that question. Ask again and Tessa will explain it in plain words.";
  return {
    schemaVersion: AILE_SCHEMA_VERSION,
    title: "Explanation",
    blocks: [{ type: "paragraph", text: clean }],
    followUps: [],
    plainText: clean,
    createdAt: new Date().toISOString(),
  };
}

/** Assigns stable ids so quiz answers can be matched without trusting the client. */
function normalizeBlock(block: AileBlock, index: number): AileBlock {
  if (block.type !== "quiz") return block;
  return {
    ...block,
    mode: block.mode ?? "practice",
    questions: block.questions.map((question, qi) => ({ ...question, id: question.id ?? `b${index}q${qi}` })),
  };
}

/* --------------------------------------------------- entitlement filtering */

export function blockFeature(block: AileBlock): PlanFeature | null {
  return BLOCK_FEATURE_GATE[block.type] ?? null;
}

export interface FilterResult {
  blocks: AileBlock[];
  removed: AileBlockType[];
}

/** Removes blocks the student's plan does not include. */
export function filterBlocksForPlan(blocks: AileBlock[], plan: unknown): FilterResult {
  const features = planEntitlements(plan).features;
  const removed: AileBlockType[] = [];
  const kept: AileBlock[] = [];
  for (const block of blocks) {
    const feature = BLOCK_FEATURE_GATE[block.type];
    if (feature && !features[feature]) {
      removed.push(block.type);
      continue;
    }
    if (block.type === "quiz") {
      const allowed = planEntitlements(plan).quizTypes as readonly string[];
      const questions = block.questions.filter((q) => allowed.includes(q.type));
      if (questions.length === 0) {
        removed.push("quiz");
        continue;
      }
      kept.push({ ...block, questions });
      continue;
    }
    kept.push(block);
  }
  return { blocks: kept, removed };
}

/* ------------------------------------------------------------- public view */

export interface PublicQuizQuestion {
  id: string;
  type: AileQuizQuestionType;
  prompt: string;
  options?: string[];
  left?: string[];
  items?: string[];
  hints?: string[];
  /** True when practice mode may reveal the answer immediately. */
  practice?: boolean;
}

export interface PublicQuiz {
  title?: string;
  mode: "practice" | "test";
  passingScore: number;
  questions: PublicQuizQuestion[];
}

export interface QuizResultItem {
  id: string;
  correct: boolean | null;
  explanation?: string;
  correctAnswer: string;
  hints?: string[];
}

export interface QuizGrade {
  results: QuizResultItem[];
  correctCount: number;
  total: number;
  percentage: number;
  passed: boolean;
  pendingManual: number;
}

/** Deterministic shuffle so a refresh does not reshuffle mid-quiz. */
export function stableShuffle<T>(items: readonly T[], seed: string): T[] {
  const out = [...items];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) % 2147483647;
  for (let i = out.length - 1; i > 0; i -= 1) {
    hash = (hash * 1103515245 + 12345) % 2147483647;
    const j = hash % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  // Never hand back the original order for ordering questions: a shuffle that
  // happens to be the answer would leak it.
  if (out.length > 1 && out.every((value, index) => value === items[index])) {
    out.push(out.shift() as T);
  }
  return out;
}

/** Removes answers from a stored quiz block before it is sent to the browser. */
export function publicQuiz(block: AileQuizBlock, quizId: string): PublicQuiz {
  return {
    title: block.title,
    mode: block.mode ?? "practice",
    passingScore: block.passingScore ?? 60,
    questions: block.questions.map((q) => {
      const base: PublicQuizQuestion = { id: String(q.id), type: q.type, prompt: q.prompt, hints: q.hints };
      if ((q.type === "multiple_choice" || q.type === "multiple_select" || q.type === "true_false") && q.options) base.options = q.options;
      if (q.type === "matching" && q.pairs) {
        base.left = q.pairs.map((pair) => pair.left);
        base.options = stableShuffle(q.pairs.map((pair) => pair.right), `${quizId}:${q.id}`);
      }
      if (q.type === "ordering" && q.items) base.items = stableShuffle(q.items, `${quizId}:${q.id}`);
      return base;
    }),
  };
}

/**
 * Client-safe lesson: quiz answers are stripped and replaced with a
 * `publicQuiz` payload the renderer can display. Entitlement filtering runs
 * first so restricted blocks never leave the server.
 */
export type ClientQuizBlock = Omit<AileQuizBlock, "questions"> & { publicQuiz: PublicQuiz };
export type ClientBlock = Exclude<AileBlock, AileQuizBlock> | ClientQuizBlock;

export interface ClientLesson {
  schemaVersion: number;
  title: string;
  subject?: string;
  level?: "simpler" | "standard" | "advanced";
  intro?: string;
  followUps: string[];
  plainText: string;
  createdAt: string;
  lessonId?: string;
  blocks: ClientBlock[];
  removedBlocks?: AileBlockType[];
}

export function toClientLesson(lesson: StoredLesson, plan: unknown, lessonId?: string): ClientLesson {
  const { blocks, removed } = filterBlocksForPlan(lesson.blocks, plan);
  const clientBlocks = blocks.map((block) => {
    if (block.type !== "quiz") return block;
    const { questions: _questions, ...rest } = block;
    return { ...rest, publicQuiz: publicQuiz(block, `${lessonId ?? "lesson"}-${String(block.title ?? "quiz")}`) } as AileQuizBlock & { publicQuiz: PublicQuiz };
  });
  return {
    schemaVersion: lesson.schemaVersion,
    title: lesson.title,
    subject: lesson.subject,
    level: lesson.level,
    intro: lesson.intro,
    followUps: lesson.followUps,
    plainText: lesson.plainText,
    createdAt: lesson.createdAt,
    lessonId,
    blocks: clientBlocks,
    removedBlocks: removed,
  };
}

/* --------------------------------------------------------------- scoring */

function normalizeAnswer(value: unknown): string {
  return String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

export function describeCorrectAnswer(question: AileQuizQuestion): string {
  switch (question.type) {
    case "multiple_choice":
      return question.options?.[question.answerIndex ?? -1] ?? "";
    case "multiple_select":
      return (question.answerIndexes ?? []).map((i) => question.options?.[i] ?? "").filter(Boolean).join(", ");
    case "true_false":
      return question.answer ? "True" : "False";
    case "fill_blank":
      return question.accepted?.[0] ?? "";
    case "matching":
      return (question.pairs ?? []).map((pair) => `${pair.left} → ${pair.right}`).join("; ");
    case "ordering":
      return (question.items ?? []).join(" → ");
    case "short_answer":
      return question.modelAnswer ?? "";
    default:
      return "";
  }
}

function gradeQuestion(question: AileQuizQuestion, answer: unknown): boolean | null {
  switch (question.type) {
    case "multiple_choice":
      return Number(answer) === question.answerIndex;
    case "multiple_select": {
      const given = Array.isArray(answer) ? [...new Set(answer.map((v) => Number(v)))].sort((a, b) => a - b) : [];
      const expected = [...new Set(question.answerIndexes ?? [])].sort((a, b) => a - b);
      return given.length === expected.length && given.every((value, index) => value === expected[index]);
    }
    case "true_false": {
      const normalized = answer === true || answer === "true" || answer === 1 ? true : answer === false || answer === "false" || answer === 0 ? false : null;
      if (normalized === null) return false;
      return normalized === Boolean(question.answer);
    }
    case "fill_blank": {
      const given = normalizeAnswer(answer);
      if (!given) return false;
      return (question.accepted ?? []).some((accepted) => normalizeAnswer(accepted) === given);
    }
    case "matching": {
      if (!answer || typeof answer !== "object") return false;
      const payload = answer as Record<string, unknown>;
      return (question.pairs ?? []).every((pair) => normalizeAnswer(payload[pair.left]) === normalizeAnswer(pair.right));
    }
    case "ordering": {
      if (!Array.isArray(answer)) return false;
      const expected = question.items ?? [];
      return answer.length === expected.length && answer.every((value, index) => normalizeAnswer(value) === normalizeAnswer(expected[index]));
    }
    case "short_answer": {
      if (!question.keywords?.length) return null;
      const given = normalizeAnswer(answer);
      if (!given) return false;
      const hits = question.keywords.filter((keyword) => given.includes(normalizeAnswer(keyword))).length;
      return hits / question.keywords.length >= 0.6;
    }
    default:
      return null;
  }
}

/** Authoritative server-side marking. Answers never travel with the lesson. */
export function gradeQuiz(block: AileQuizBlock, answers: Record<string, unknown>): QuizGrade {
  const results: QuizResultItem[] = block.questions.map((question) => {
    const id = String(question.id);
    const correct = gradeQuestion(question, answers[id]);
    return {
      id,
      correct,
      explanation: question.explanation,
      correctAnswer: describeCorrectAnswer(question),
      hints: question.hints,
    };
  });
  const graded = results.filter((result) => result.correct !== null);
  const correctCount = graded.filter((result) => result.correct === true).length;
  const total = block.questions.length;
  const percentage = graded.length ? Math.round((correctCount / graded.length) * 100) : 0;
  return {
    results,
    correctCount,
    total,
    percentage,
    passed: percentage >= (block.passingScore ?? 60),
    pendingManual: results.filter((result) => result.correct === null).length,
  };
}

/** Finds a quiz block inside a stored lesson. */
export function findQuizBlock(lesson: StoredLesson, quizId: string): AileQuizBlock | null {
  for (const block of lesson.blocks) {
    if (block.type !== "quiz") continue;
    const ids = new Set(block.questions.map((q) => String(q.id)));
    if (ids.has(quizId) || (block.title ?? "") === quizId) return block;
  }
  return null;
}

export function countVisualBlocks(blocks: readonly AileBlock[]): number {
  return blocks.filter((block) =>
    ["image", "diagram", "chart", "interactive_diagram", "simulation", "quiz", "flashcards", "comparison", "tabs", "accordion", "formula", "steps"].includes(block.type),
  ).length;
}

/* -------------------------------------------------------- follow-up actions */

/**
 * The six actions a student can always take after a lesson. They are fixed on
 * the client so a chat is never a dead end, and each maps to a prompt the
 * tutor already knows how to answer. Model-authored follow-ups are offered in
 * addition, never instead.
 */
export const AILE_ACTION_CHIPS = [
  { id: "simpler", label: "Explain more simply", prompt: "Explain that more simply, as if I am new to this topic." },
  { id: "example", label: "Another example", prompt: "Give me another worked example of the same idea, with steps." },
  { id: "visual", label: "Show visually", prompt: "Show this visually with a diagram or a chart and explain what it shows." },
  { id: "test", label: "Test me", prompt: "Test me with a short quiz on what we just covered." },
  { id: "summary", label: "Summarise", prompt: "Summarise the key points of this lesson as five bullets." },
  { id: "next", label: "Next topic", prompt: "What should I learn next after this, and why?" },
] as const;

export type AileActionChip = { id: string; label: string; prompt: string };

/**
 * Combines the fixed actions with whatever follow-ups the tutor wrote, dropping
 * duplicates so a lesson never shows the same chip twice.
 */
export function actionChipsFor(followUps: readonly string[] = []): AileActionChip[] {
  const chips: AileActionChip[] = AILE_ACTION_CHIPS.map((chip) => ({ ...chip }));
  const seen = new Set(chips.map((chip) => chip.label.toLowerCase()));
  for (const followUp of followUps) {
    const label = String(followUp ?? "").trim();
    if (!label || seen.has(label.toLowerCase())) continue;
    seen.add(label.toLowerCase());
    chips.push({ id: `follow-up:${label.toLowerCase().slice(0, 40)}`, label: label.length > 60 ? `${label.slice(0, 57)}…` : label, prompt: label });
  }
  return chips;
}

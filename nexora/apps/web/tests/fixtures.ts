import type { ClientBlock, ClientLesson, ClientQuizBlock } from "@nexora/shared";

export function makeLesson(blocks: ClientBlock[], title = "Test lesson"): ClientLesson {
  return {
    schemaVersion: 1,
    title,
    subject: "Biology",
    level: "standard",
    intro: "A short introduction.",
    followUps: ["Explain the water cycle next"],
    plainText: `${title}. A short introduction.`,
    createdAt: new Date("2026-12-26T10:00:00Z").toISOString(),
    lessonId: "lesson-test",
    blocks,
    removedBlocks: [],
  };
}

export const textBlocks: ClientBlock[] = [
  { type: "heading", text: "Cell structure", level: 2 },
  { type: "paragraph", text: "Cells are the **basic unit** of life." },
  { type: "definition", term: "Mitochondria", definition: "The powerhouse of the cell.", example: "Muscle cells contain many." },
  { type: "key_point", title: "Remember", points: ["Cells contain organelles", "Energy is released in respiration"] },
  { type: "example", title: "Worked example", problem: "Name the organelle that releases energy.", steps: ["Look for the powerhouse", "That is the mitochondria"], answer: "Mitochondria" },
  { type: "warning", title: "Common mistake", text: "Do not confuse the nucleus with the nucleolus." },
  { type: "tip", text: "Use a mnemonic to remember the organelles." },
  { type: "formula", latex: "E = mc^2", description: "Mass-energy equivalence.", variables: [{ symbol: "E", meaning: "energy" }] },
  { type: "comparison", title: "Plant vs animal", columns: ["Plant", "Animal"], rows: [{ label: "Cell wall", values: ["Yes", "No"] }] },
  { type: "summary", title: "Takeaways", points: ["Organelles have specific jobs"] },
];

export const diagramBlock: ClientBlock = {
  type: "diagram",
  kind: "flowchart",
  title: "Respiration flow",
  nodes: [
    { id: "glucose", label: "Glucose", detail: "Broken down" },
    { id: "energy", label: "Energy", detail: "Released as ATP" },
  ],
  edges: [{ from: "glucose", to: "energy", label: "glycolysis" }],
};

export const interactiveDiagramBlock: ClientBlock = {
  type: "interactive_diagram",
  title: "Explore the leaf",
  prompt: "Select a part",
  nodes: [
    { id: "stomata", label: "Stomata", detail: "Pores for gas exchange", x: 30, y: 40 },
    { id: "vein", label: "Vein", detail: "Transports water", x: 70, y: 60 },
  ],
};

export const imageBlock: ClientBlock = {
  type: "image",
  alt: "A labelled diagram of a plant cell",
  caption: "Plant cell",
  description: "Chloroplasts shown in green",
};

export const stepsBlock: ClientBlock = {
  type: "steps",
  title: "How to solve it",
  steps: [{ title: "Read the question" }, { title: "Write the equation" }, { title: "Check units" }],
};

export const accordionBlock: ClientBlock = {
  type: "accordion",
  title: "Deeper explanations",
  items: [
    { title: "Why green?", body: "Chlorophyll reflects green light." },
    { title: "What about at night?", body: "Respiration continues without light." },
  ],
};

export const tabsBlock: ClientBlock = {
  type: "tabs",
  tabs: [
    { label: "Simple", blocks: [{ type: "paragraph", text: "Simple explanation" }] },
    { label: "Exam", blocks: [{ type: "paragraph", text: "Exam-ready explanation" }] },
  ],
};

export const flashcardsBlock: ClientBlock = {
  type: "flashcards",
  title: "Key terms",
  cards: [
    { front: "Chlorophyll", back: "The green pigment" },
    { front: "Stomata", back: "Pores for gas exchange" },
  ],
};

export const simulationBlock: ClientBlock = {
  type: "simulation",
  kind: "function_plot",
  title: "Quadratic explorer",
  description: "Adjust the coefficients",
  params: [{ key: "a", label: "a", min: -3, max: 3, step: 0.1, value: 1 }],
};

export function makeQuiz(overrides: Partial<ClientQuizBlock["publicQuiz"]> = {}): ClientQuizBlock {
  return {
    type: "quiz",
    title: "Knowledge check",
    mode: "practice",
    passingScore: 60,
    publicQuiz: {
      title: "Knowledge check",
      mode: "practice",
      passingScore: 60,
      questions: [
        { id: "q0", type: "multiple_choice", prompt: "Which organelle releases energy?", options: ["Nucleus", "Mitochondria", "Ribosome"], hints: ["Think powerhouse"] },
        { id: "q1", type: "multiple_select", prompt: "Pick the plant-only structures", options: ["Cell wall", "Chloroplast", "Nucleus"] },
        { id: "q2", type: "true_false", prompt: "Animal cells have a cell wall.", options: ["True", "False"] },
        { id: "q3", type: "fill_blank", prompt: "The basic unit of life is the ___." },
        { id: "q4", type: "matching", prompt: "Match the organelle", left: ["Nucleus", "Ribosome"], options: ["Protein factory", "Control centre"] },
        { id: "q5", type: "ordering", prompt: "Order the steps", items: ["Read", "Plan", "Solve"] },
        { id: "q6", type: "short_answer", prompt: "Describe respiration" },
      ],
      ...overrides,
    },
  };
}

export const classificationBlocks: ClientBlock[] = [
  { type: "heading", text: "Threat modelling", level: 2 },
  {
    type: "badge_list",
    title: "STRIDE categories",
    badges: [
      { label: "Spoofing", detail: "Pretending to be another user", tone: "warning" },
      { label: "Tampering", detail: "Changing data in transit", tone: "advanced" },
    ],
  },
  {
    type: "component_list",
    title: "How a search engine answers",
    items: [
      { name: "Crawler", detail: "Fetches pages", tone: "info" },
      { name: "Index", detail: "Stores the words", tone: "success" },
      { name: "Ranker", detail: "Orders the results", tone: "tip" },
    ],
  },
  {
    type: "stepper",
    title: "One engine cycle",
    steps: [
      { title: "Intake", detail: "Air and fuel enter the cylinder." },
      { title: "Compression", detail: "The piston squeezes the mixture." },
      { title: "Power", detail: "The spark ignites it." },
      { title: "Exhaust", detail: "Burnt gases leave." },
    ],
  },
];

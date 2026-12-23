import env from "./config/env.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { Course } from "./models/Course.js";
import { Competition } from "./models/Competition.js";
import { Channel } from "./models/Channel.js";
import { User } from "./models/User.js";
import { Subject } from "./models/Subject.js";
import { Module } from "./models/Module.js";
import { Lesson } from "./models/Lesson.js";
import { Question } from "./models/Question.js";
import { Quiz } from "./models/Quiz.js";
import { Exam } from "./models/Exam.js";
import { hashPassword } from "./utils/tokens.js";
import { logger } from "./config/logger.js";
import { INITIAL_CHANNELS } from "@nexora/shared";

async function main() {
  await connectDatabase();
  // Subjects (built-in set; admins can add more via POST /subjects)
  const subjectDefs = [
    ["Mathematics", "academic"], ["Physics", "academic"], ["Chemistry", "academic"], ["Biology", "academic"],
    ["English", "academic"], ["Computer Science", "academic"], ["History", "academic"], ["Geography", "academic"],
    ["Government", "academic"], ["Literature", "academic"], ["Economics", "academic"],
    ["Programming", "programming"], ["Technology", "technology"], ["Business", "business"],
    ["Entrepreneurship", "entrepreneurship"], ["Languages", "languages"], ["Professional Skills", "professional_skills"],
  ] as const;
  for (const [name, category] of subjectDefs) await Subject.updateOne({ name }, { $setOnInsert: { name, category, isActive: true } }, { upsert: true });

  const courses = [
    { slug: "math-foundations", title: "Mathematics Foundations", description: "Algebra, geometry and problem-solving fundamentals.", subject: "Mathematics", category: "academic", level: "secondary", xpReward: 240, isPublished: true, lessonCount: 3 },
    { slug: "cs-first-steps", title: "Computer Science First Steps", description: "Logic, algorithms and your first programs.", subject: "Computer Science", category: "academic", level: "high_school", xpReward: 220, isPublished: true, lessonCount: 3 },
    { slug: "english-fluency-sprint", title: "English Fluency Sprint", description: "Grammar, vocabulary and confident speaking.", subject: "English", category: "academic", level: "secondary", xpReward: 160, isPublished: true, lessonCount: 3 },
    { slug: "physics-in-motion", title: "Physics in Motion", description: "Forces, energy and motion made visual.", subject: "Physics", category: "academic", level: "high_school", xpReward: 280, isPublished: true, lessonCount: 3 },
  ];
  const courseBySlug = new Map<string, string>();
  for (const c of courses) {
    const res = await Course.findOneAndUpdate({ slug: c.slug }, { $setOnInsert: c }, { upsert: true, new: true });
    courseBySlug.set(c.slug, String(res._id));
  }

  // Modules + lessons for Mathematics Foundations (prerequisite chain)
  const mathId = courseBySlug.get("math-foundations")!;
  const mod = await Module.findOneAndUpdate({ course: mathId, order: 1 }, { $setOnInsert: { course: mathId, title: "Number & Algebra", order: 1, objectives: ["Add and subtract integers confidently", "Solve one-step equations"] } }, { upsert: true, new: true });
  const lessonDefs = [
    { title: "Integers: Adding and Subtracting", order: 1, xpReward: 20, durationMinutes: 8, objectives: ["Add positive and negative integers"], blocks: [
      { type: "text", text: "Integers include whole numbers and their negatives: … -3, -2, -1, 0, 1, 2, 3 … Think of a number line. Adding a positive moves right; adding a negative moves left." },
      { type: "diagram", text: "Number line: -5 -4 -3 -2 -1 0 1 2 3 4 5", caption: "Visualise every calculation on the number line first." },
      { type: "exercise", exercise: { kind: "multiple_choice", prompt: "What is -3 + 5?", options: ["-8", "-2", "2", "8"], correctAnswer: "2", explanation: "Start at -3 and move 5 steps right: you land on 2." } },
      { type: "exercise", exercise: { kind: "fill_blank", prompt: "Complete: 7 - 9 = ___", correctAnswer: "-2", explanation: "7 minus 9 is 2 less than zero." } },
    ] },
    { title: "One-Step Equations", order: 2, xpReward: 20, durationMinutes: 10, objectives: ["Solve x + a = b"], prerequisites: true, blocks: [
      { type: "text", text: "An equation balances. To solve x + 4 = 11, do the opposite operation to both sides: subtract 4 from each side, leaving x = 7." },
      { type: "exercise", exercise: { kind: "step_by_step", prompt: "Solve x + 6 = 14, showing each step.", steps: ["Subtract 6 from both sides.", "14 - 6 = 8.", "Therefore x = 8."], explanation: "Always undo the operation that is applied to x first." } },
      { type: "exercise", exercise: { kind: "true_false", prompt: "The solution to x - 3 = 5 is x = 2.", correctAnswer: "False", explanation: "x - 3 = 5 means x = 5 + 3 = 8, not 2." } },
    ] },
    { title: "Fractions Made Simple", order: 3, xpReward: 25, durationMinutes: 9, objectives: ["Add fractions with the same denominator"], prerequisites: true, blocks: [
      { type: "text", text: "Fractions with the same denominator are like pieces of the same pizza: add the tops, keep the bottom. 1/4 + 2/4 = 3/4." },
      { type: "exercise", exercise: { kind: "matching", prompt: "Match each fraction to its value.", pairs: [{ left: "1/2", right: "0.5" }, { left: "1/4", right: "0.25" }, { left: "3/4", right: "0.75" }], correctAnswer: ["1/2::0.5", "1/4::0.25", "3/4::0.75"] } },
    ] },
  ];
  let previousId: string | undefined;
  for (const def of lessonDefs) {
    const { prerequisites, ...rest } = def as typeof lessonDefs[number] & { prerequisites?: boolean };
    const existing = await Lesson.findOne({ course: mathId, order: def.order }).lean();
    if (existing) { previousId = String(existing._id); continue; }
    const lesson = await Lesson.create({ ...rest, course: mathId, module: mod._id, prerequisites: previousId && prerequisites ? [previousId] : [], isPublished: true, contentType: "lesson" });
    previousId = String(lesson._id);
  }

  // Original sample questions (written for Nexora; not from any examination board).
  const questionDefs = [
    { type: "multiple_choice", subject: "Mathematics", topic: "Integers", difficulty: "easy", stem: "What is -4 + 7?", options: ["-11", "-3", "3", "11"], correctAnswer: "3", explanation: "Start at -4, move 7 right: land on 3." },
    { type: "multiple_choice", subject: "Mathematics", topic: "Equations", difficulty: "medium", stem: "Solve for x: x + 9 = 20.", options: ["9", "11", "20", "29"], correctAnswer: "11", explanation: "Subtract 9 from both sides: x = 20 - 9 = 11." },
    { type: "fill_blank", subject: "Mathematics", topic: "Fractions", difficulty: "easy", stem: "Complete: 1/3 + 1/3 = ___", correctAnswer: ["2/3", "2 / 3"], explanation: "Same denominator: add the numerators." },
    { type: "true_false", subject: "Biology", topic: "Cells", difficulty: "easy", stem: "The nucleus controls many activities of a cell.", options: ["True", "False"], correctAnswer: "True", explanation: "The nucleus contains DNA and coordinates cell activity." },
    { type: "multiple_choice", subject: "Physics", topic: "Forces", difficulty: "medium", stem: "Which unit measures force?", options: ["Joule", "Newton", "Watt", "Pascal"], correctAnswer: "Newton", explanation: "Force is measured in newtons (N)." },
    { type: "written", subject: "English", topic: "Grammar", difficulty: "medium", stem: "Rewrite this sentence in the past tense: 'She reads every night.'", correctAnswer: "She read every night.", explanation: "Past tense of 'reads' is 'read'." },
    { type: "multiple_choice", subject: "Programming", topic: "Variables", difficulty: "easy", stem: "Which keyword creates a variable in Python?", options: ["var", "let", "assign", "No keyword — use ="], correctAnswer: "No keyword — use =", explanation: "Python uses assignment: name = value." },
    { type: "multiple_choice", subject: "Geography", topic: "Oceans", difficulty: "easy", stem: "Which is the largest ocean on Earth?", options: ["Atlantic", "Indian", "Pacific", "Arctic"], correctAnswer: "Pacific", explanation: "The Pacific Ocean is the largest." },
  ];
  const createdQuestions: string[] = [];
  for (const q of questionDefs) {
    const existing = await Question.findOne({ stem: q.stem, status: "published" }).lean();
    if (existing) { createdQuestions.push(String(existing._id)); continue; }
    const created = await Question.create({ ...q, status: "published", source: "human" });
    createdQuestions.push(String(created._id));
  }
  const quizSlug = "math-quick-check";
  const existingQuiz = await Quiz.findOne({ title: "Mathematics Quick Check" }).lean();
  if (!existingQuiz) await Quiz.create({ title: "Mathematics Quick Check", description: "Original practice questions on integers, equations and fractions.", subject: "Mathematics", topic: "Foundations", type: "timed", timeLimitSeconds: 300, passMark: 50, selection: "all", questionCount: 3, status: "published", questionIds: createdQuestions.slice(0, 3) });
  void quizSlug;

  // Examination categories — original practice content only.
  const examDefs = [
    { title: "WAEC Practice — Mathematics (Original Nexora Set)", category: "WAEC", subject: "Mathematics", daysFromNow: 3 },
    { title: "NECO Practice — Biology (Original Nexora Set)", category: "NECO", subject: "Biology", daysFromNow: 5 },
    { title: "JAMB Practice — Physics (Original Nexora Set)", category: "JAMB", subject: "Physics", daysFromNow: 7 },
    { title: "SAT Practice — Reading & Writing (Original Nexora Set)", category: "SAT", subject: "English", daysFromNow: 10 },
  ];
  for (const e of examDefs) {
    const existing = await Exam.findOne({ title: e.title }).lean();
    if (existing) continue;
    await Exam.create({
      title: e.title, category: e.category, subject: e.subject, status: "published",
      description: "Original Nexora practice examination. This is NOT an official examination-board paper.",
      instructions: "Answer all questions in the time allowed. The examination submits automatically when time expires.",
      opensAt: new Date(Date.now() - 86400000), closesAt: new Date(Date.now() + e.daysFromNow * 86400000),
      durationSeconds: 900, passMark: 50, requiresRegistration: true,
      sections: [{ title: "Section A — Objective", instructions: "Choose the best answer for each question.", timeLimitSeconds: 900, questionIds: createdQuestions.slice(0, 4) }],
    });
  }

  if (env.SEED_ADMIN_EMAIL && env.SEED_ADMIN_PASSWORD) {
    const existing = await User.findOne({ email: env.SEED_ADMIN_EMAIL }).select("_id").lean();
    if (!existing) {
      await User.create({ username: env.SEED_ADMIN_EMAIL.split("@")[0].replace(/[^a-z0-9_]/gi, "_").toLowerCase().slice(0, 24) || "admin", displayName: "Nexora Admin", email: env.SEED_ADMIN_EMAIL, passwordHash: await hashPassword(env.SEED_ADMIN_PASSWORD), role: "admin", emailVerified: true, onboardingCompleted: true });
      logger.info("Seed admin created");
    }
  }
  // World chat channels (Prompt 3) — idempotent by slug.
  for (const [i, ch] of INITIAL_CHANNELS.entries()) {
    await Channel.updateOne({ slug: ch.slug }, { $setOnInsert: { ...ch, position: i + 1, status: "active", moderators: [] } }, { upsert: true });
  }
  logger.info(`Seeded ${INITIAL_CHANNELS.length} world chat channels`);
  logger.info("Seed complete (subjects, courses, modules, lessons, original questions, quizzes, exam categories — no fabricated users, winners or scores)");
  await disconnectDatabase();
}
main().catch((err) => { logger.error(err); process.exit(1); });

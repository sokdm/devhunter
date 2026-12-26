import { Course } from "../models/Course.js";
import { Lesson } from "../models/Lesson.js";
import { Module } from "../models/Module.js";

/**
 * Starter catalogue. A brand-new deployment has no courses, which used to leave
 * the Learning centre full of demo cards whose "View path" links 404'd. This
 * module upserts four real courses with real lessons the first time the
 * catalogue is read, so every card opens a lesson a student can actually study.
 */
const COURSES = [
  {
    slug: "math-foundations",
    title: "Mathematics Foundations",
    description: "Algebra, geometry and problem-solving fundamentals.",
    subject: "Mathematics",
    level: "secondary",
    xpReward: 240,
    lessons: [
      {
        title: "Integers: Adding and Subtracting",
        durationMinutes: 8,
        xpReward: 20,
        objectives: ["Add positive and negative integers"],
        blocks: [
          { type: "text", text: "Integers include whole numbers and their negatives: … -3, -2, -1, 0, 1, 2, 3 … Think of a number line. Adding a positive moves right; adding a negative moves left." },
          { type: "diagram", text: "Number line: -5 -4 -3 -2 -1 0 1 2 3 4 5", caption: "Visualise every calculation on the number line first." },
          { type: "exercise", exercise: { kind: "multiple_choice", prompt: "What is -3 + 5?", options: ["-8", "-2", "2", "8"], correctAnswer: "2", explanation: "Start at -3 and move 5 steps right: you land on 2." } },
        ],
      },
      {
        title: "One-Step Equations",
        durationMinutes: 10,
        xpReward: 20,
        objectives: ["Solve x + a = b"],
        blocks: [
          { type: "text", text: "An equation balances. To solve x + 4 = 11, do the opposite operation to both sides: subtract 4 from each side, leaving x = 7." },
          { type: "exercise", exercise: { kind: "true_false", prompt: "The solution to x - 3 = 5 is x = 2.", correctAnswer: "False", explanation: "x - 3 = 5 means x = 5 + 3 = 8, not 2." } },
        ],
      },
      {
        title: "Fractions Made Simple",
        durationMinutes: 9,
        xpReward: 25,
        objectives: ["Add fractions with the same denominator"],
        blocks: [
          { type: "text", text: "Fractions with the same denominator are like pieces of the same pizza: add the tops, keep the bottom. 1/4 + 2/4 = 3/4." },
          { type: "exercise", exercise: { kind: "fill_blank", prompt: "Complete: 1/5 + 2/5 = ___", correctAnswer: "3/5", explanation: "The denominator stays at 5 and the numerators add." } },
        ],
      },
    ],
  },
  {
    slug: "cs-first-steps",
    title: "Computer Science First Steps",
    description: "Logic, algorithms and your first programs.",
    subject: "Computer Science",
    level: "high_school",
    xpReward: 220,
    lessons: [
      {
        title: "What an Algorithm Really Is",
        durationMinutes: 8,
        xpReward: 20,
        objectives: ["Describe an algorithm as ordered, unambiguous steps"],
        blocks: [
          { type: "text", text: "An algorithm is a finite list of unambiguous steps that turns an input into an output. Recipes, directions and long division are all algorithms." },
          { type: "key_point", title: "Three tests", points: ["Finite — it stops", "Unambiguous — one reading only", "Effective — each step can actually be done"] },
        ],
      },
      {
        title: "Variables and Data Types",
        durationMinutes: 10,
        xpReward: 20,
        objectives: ["Choose a sensible data type"],
        blocks: [
          { type: "text", text: "A variable is a named box that holds a value. The type tells the computer how to store it: whole numbers, decimals, text or true/false." },
          { type: "exercise", exercise: { kind: "multiple_choice", prompt: "Which type suits a student's age in years?", options: ["Text", "Whole number", "True/False", "Colour"], correctAnswer: "Whole number", explanation: "Ages are counted in whole years." } },
        ],
      },
    ],
  },
  {
    slug: "english-fluency-sprint",
    title: "English Fluency Sprint",
    description: "Grammar, vocabulary and confident speaking.",
    subject: "English",
    level: "secondary",
    xpReward: 160,
    lessons: [
      {
        title: "Subject–Verb Agreement",
        durationMinutes: 7,
        xpReward: 15,
        objectives: ["Match singular and plural subjects correctly"],
        blocks: [
          { type: "text", text: "A singular subject takes a singular verb: the student writes. A plural subject takes a plural verb: the students write. Watch out for phrases between the subject and the verb." },
          { type: "exercise", exercise: { kind: "fill_blank", prompt: "The list of names ___ on the desk. (be)", correctAnswer: "is", explanation: "The subject is 'list', not 'names'." } },
        ],
      },
      {
        title: "Building Better Sentences",
        durationMinutes: 9,
        xpReward: 20,
        objectives: ["Join short sentences without losing clarity"],
        blocks: [
          { type: "text", text: "Short sentences are clear but choppy. Link related ideas with because, although, while or which — but keep one main idea per sentence." },
        ],
      },
    ],
  },
  {
    slug: "physics-in-motion",
    title: "Physics in Motion",
    description: "Forces, energy and motion made visual.",
    subject: "Physics",
    level: "high_school",
    xpReward: 280,
    lessons: [
      {
        title: "Speed, Velocity and Acceleration",
        durationMinutes: 9,
        xpReward: 20,
        objectives: ["Distinguish speed, velocity and acceleration"],
        blocks: [
          { type: "formula", latex: "v = \\\\frac{s}{t}", description: "Speed is distance divided by time.", variables: [{ symbol: "v", meaning: "speed (m/s)" }, { symbol: "s", meaning: "distance (m)" }, { symbol: "t", meaning: "time (s)" }] },
          { type: "text", text: "Velocity is speed in a stated direction. Acceleration is how quickly velocity changes — it can be negative when something slows down." },
        ],
      },
      {
        title: "Newton's Second Law",
        durationMinutes: 11,
        xpReward: 25,
        objectives: ["Apply F = ma"],
        blocks: [
          { type: "formula", latex: "F = m a", description: "Force equals mass times acceleration." },
          { type: "exercise", exercise: { kind: "multiple_choice", prompt: "A 2 kg ball accelerates at 3 m/s². What force acts on it?", options: ["1.5 N", "5 N", "6 N", "9 N"], correctAnswer: "6 N", explanation: "F = m × a = 2 × 3 = 6 N." } },
        ],
      },
    ],
  },
] as const;

export async function ensureStarterCatalog() {
  const existing = await Course.countDocuments({ isPublished: true });
  if (existing > 0) return { created: 0 };

  let created = 0;
  for (const definition of COURSES) {
    const course = await Course.findOneAndUpdate(
      { slug: definition.slug },
      {
        $setOnInsert: {
          slug: definition.slug,
          title: definition.title,
          description: definition.description,
          subject: definition.subject,
          category: "academic",
          level: definition.level,
          xpReward: definition.xpReward,
          isPublished: true,
          lessonCount: definition.lessons.length,
        },
      },
      { upsert: true, new: true },
    );
    const module = await Module.findOneAndUpdate(
      { course: course._id, order: 1 },
      { $setOnInsert: { course: course._id, title: "Getting started", order: 1, objectives: [definition.description] } },
      { upsert: true, new: true },
    );
    let previousId: string | null = null;
    for (const [index, lesson] of definition.lessons.entries()) {
      const found = await Lesson.findOne({ course: course._id, order: index + 1 }).select("_id").lean();
      if (found) {
        previousId = String(found._id);
        continue;
      }
      const doc: { _id: unknown } = await Lesson.create({
        course: course._id,
        module: module._id,
        title: lesson.title,
        order: index + 1,
        durationMinutes: lesson.durationMinutes,
        xpReward: lesson.xpReward,
        objectives: lesson.objectives,
        blocks: lesson.blocks,
        prerequisites: previousId ? [previousId] : [],
        isPublished: true,
        contentType: "lesson",
      });
      previousId = String((doc as { _id: unknown })._id);
      created += 1;
    }
    await Course.updateOne({ _id: course._id }, { $set: { lessonCount: definition.lessons.length } });
  }
  return { created };
}

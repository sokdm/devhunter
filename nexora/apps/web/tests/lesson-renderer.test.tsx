import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { QuizGrade } from "@nexora/shared";
import { LessonView } from "@/components/tutor/LessonRenderer";
import { SimulationBlock, pendulumPeriod, projectileSummary, quadraticPoints } from "@/components/tutor/simulation";
import {
  accordionBlock,
  classificationBlocks,
  diagramBlock,
  flashcardsBlock,
  imageBlock,
  interactiveDiagramBlock,
  makeLesson,
  makeQuiz,
  simulationBlock,
  stepsBlock,
  tabsBlock,
  textBlocks,
} from "./fixtures";

// The chart renderer uses ResizeObserver + SVG measurement that jsdom cannot
// provide; the lesson renderer only needs to prove the lazy boundary exists.
vi.mock("next/dynamic", () => ({ default: () => function DynamicStub() { return null; } }));

describe("lesson block renderer", () => {
  it("renders colour-coded classification badges, numbered parts and a stepper", async () => {
    render(<LessonView lesson={makeLesson(classificationBlocks, "Threat modelling")} />);
    expect(screen.getByText("STRIDE categories")).toBeInTheDocument();
    expect(screen.getByText("Spoofing")).toBeInTheDocument();
    expect(screen.getByText("Pretending to be another user")).toBeInTheDocument();
    // Component list keeps its numbering.
    expect(screen.getByText("Crawler")).toBeInTheDocument();
    expect(screen.getByText("Ranker")).toBeInTheDocument();
    expect(screen.getByText("Fetches pages")).toBeInTheDocument();
    // Stepper starts on step 1 and advances.
    expect(screen.getByText("Step 1 / 4")).toBeInTheDocument();
    expect(screen.getByText("Air and fuel enter the cylinder.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: /2\. Compression/ }));
    expect(screen.getByText("The piston squeezes the mixture.")).toBeInTheDocument();
  });

  it("renders colour-coded cards with semantic tones", () => {
    const { container } = render(<LessonView lesson={makeLesson(textBlocks)} />);
    expect(screen.getByRole("heading", { name: "Cell structure" })).toBeInTheDocument();
    expect(screen.getAllByText("Mitochondria").length).toBeGreaterThan(0);
    expect(screen.getByText("Common mistake")).toBeInTheDocument();
    expect(screen.getByText("Use a mnemonic to remember the organelles.")).toBeInTheDocument();
    expect(screen.getByText("Remember")).toBeInTheDocument();
    expect(screen.getByText("Takeaways")).toBeInTheDocument();
    // Semantic palette: emerald key point, red warning, amber tip, blue definition.
    expect(container.querySelector(".border-emerald-200\\/80")).toBeTruthy();
    expect(container.querySelector(".border-red-200")).toBeTruthy();
    expect(container.querySelector(".border-amber-200")).toBeTruthy();
    expect(container.querySelector(".border-blue-200\\/80")).toBeTruthy();
  });

  it("renders markdown and LaTeX safely without injecting HTML", () => {
    const { container } = render(
      <LessonView
        lesson={makeLesson([
          { type: "paragraph", text: "Bold **text** and <img src=x onerror=alert(1)> and $x^2$" },
          { type: "formula", latex: "\\frac{a}{b} = c" },
        ])}
      />,
    );
    expect(container.querySelector("strong")?.textContent).toBe("text");
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector(".katex")).toBeTruthy();
    expect(container.textContent).toContain("Bold");
  });

  it("falls back gracefully when an illustration has no URL", () => {
    const { container } = render(<LessonView lesson={makeLesson([imageBlock])} />);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("A labelled diagram of a plant cell")).toBeInTheDocument();
    expect(screen.getByText("Chloroplasts shown in green")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "A labelled diagram of a plant cell" })).toBeInTheDocument();
  });

  it("renders structured diagrams for desktop and cards for mobile", () => {
    render(<LessonView lesson={makeLesson([diagramBlock])} />);
    expect(screen.getAllByText("Respiration flow").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Glucose").length).toBeGreaterThan(0);
    expect(screen.getAllByText("glycolysis").length).toBeGreaterThan(0);
    expect(document.querySelector("svg[role='img']")).toBeTruthy();
    // Desktop map + mobile cards are both present so the layout degrades by CSS.
    expect(document.querySelector(".hidden.sm\\:block")).toBeTruthy();
    expect(document.querySelector(".sm\\:hidden")).toBeTruthy();
  });

  it("reveals hotspot explanations in interactive diagrams", async () => {
    const user = userEvent.setup();
    render(<LessonView lesson={makeLesson([interactiveDiagramBlock])} />);
    expect(screen.getByText("Pores for gas exchange")).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: /Vein/ })[0]);
    expect(screen.getByText("Transports water")).toBeInTheDocument();
  });

  it("steps through a step-by-step lesson", async () => {
    const user = userEvent.setup();
    render(<LessonView lesson={makeLesson([stepsBlock])} />);
    expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Next/ }));
    expect(screen.getByText("Step 2 of 3")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Back/ }));
    expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
  });

  it("expands accordion answers", async () => {
    const user = userEvent.setup();
    render(<LessonView lesson={makeLesson([accordionBlock])} />);
    const second = screen.getByRole("button", { name: /What about at night/ });
    expect(second).toHaveAttribute("aria-expanded", "false");
    await user.click(second);
    expect(second).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Respiration continues without light.")).toBeInTheDocument();
  });

  it("switches tabs", async () => {
    const user = userEvent.setup();
    render(<LessonView lesson={makeLesson([tabsBlock])} />);
    expect(screen.getByText("Simple explanation")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Exam" }));
    expect(screen.getByText("Exam-ready explanation")).toBeInTheDocument();
  });

  it("flips flashcards and tracks reviewed cards", async () => {
    const user = userEvent.setup();
    render(<LessonView lesson={makeLesson([flashcardsBlock])} />);
    expect(screen.getByText(/0 reviewed/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Question: Chlorophyll/ }));
    expect(screen.getByText("The green pigment")).toBeInTheDocument();
    expect(screen.getByText(/1 reviewed/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Next/ }));
    expect(screen.getByText("Stomata")).toBeInTheDocument();
  });

  it("renders simulations with working controls and reset", async () => {
    const user = userEvent.setup();
    render(<SimulationBlock block={simulationBlock as never} />);
    const slider = screen.getByLabelText("a (x² term)") as HTMLInputElement;
    expect(slider.value).toBe("1");
    fireEvent.change(slider, { target: { value: "2" } });
    expect(slider.value).toBe("2");
    expect(screen.getByText(/y = 2\.0x²/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Reset/ }));
    expect(slider.value).toBe("1");
  });

  it("submits a knowledge check and shows feedback", async () => {
    const user = userEvent.setup();
    const quiz = makeQuiz({ questions: [{ id: "q0", type: "multiple_choice", prompt: "Which organelle releases energy?", options: ["Nucleus", "Mitochondria", "Ribosome"] }] });
    const grade: QuizGrade = {
      results: [{ id: "q0", correct: true, correctAnswer: "Mitochondria", explanation: "The mitochondria releases energy." }],
      correctCount: 1,
      total: 1,
      percentage: 100,
      passed: true,
      pendingManual: 0,
    };
    const onSubmit = vi.fn().mockResolvedValue({ attemptId: "a1", attempt: 1, grade, xpAwarded: 10, bestScore: 100, completed: true });
    render(<LessonView lesson={makeLesson([quiz])} lessonId="lesson-1" quizSubmitOverride={onSubmit} />);
    // Quizzes live in the practice panel rather than the middle of the lesson.
    expect(screen.getByText(/opens in the practice panel/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /opens in the practice panel/ }));
    await user.click(screen.getByRole("button", { name: /Mitochondria/ }));
    await user.click(screen.getByRole("button", { name: /Check my answers/ }));
    expect(onSubmit).toHaveBeenCalledWith({ q0: 1 });
    expect(await screen.findByText(/Knowledge check passed/)).toBeInTheDocument();
    expect(screen.getByText(/1 of 1 correct/)).toBeInTheDocument();
    expect(screen.getByText("The mitochondria releases energy.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Try again/ })).toBeInTheDocument();
  });
});

describe("simulation maths", () => {
  it("computes projectile range, height and flight time", () => {
    const summary = projectileSummary(20, 45, 10);
    expect(summary.range).toBeCloseTo(40, 5);
    expect(summary.maxHeight).toBeCloseTo(10, 5);
    expect(summary.time).toBeCloseTo(2.828, 2);
  });

  it("finds quadratic roots and vertex", () => {
    const plot = quadraticPoints(1, 0, -4);
    expect(plot.roots.sort((a, b) => a - b)).toEqual([-2, 2]);
    expect(plot.vertex?.x).toBeCloseTo(0, 10);
    expect(plot.vertex?.y).toBeCloseTo(-4, 10);
    expect(plot.points).toHaveLength(41);
  });

  it("computes pendulum periods safely", () => {
    expect(pendulumPeriod(1, 9.81)).toBeCloseTo(2.006, 2);
    expect(Number.isFinite(pendulumPeriod(0, 0))).toBe(true);
  });
});

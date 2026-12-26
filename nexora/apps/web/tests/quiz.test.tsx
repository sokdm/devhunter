import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { QuizGrade } from "@nexora/shared";
import { QuizBlock } from "@/components/tutor/quiz";
import { makeQuiz } from "./fixtures";

function gradeFor(results: QuizGrade["results"]): QuizGrade {
  const correctCount = results.filter((result) => result.correct === true).length;
  const percentage = Math.round((correctCount / results.length) * 100);
  return {
    results,
    correctCount,
    total: results.length,
    percentage,
    passed: percentage >= 60,
    pendingManual: results.filter((result) => result.correct === null).length,
  };
}

describe("quiz engine", () => {
  it("renders every supported question type", () => {
    render(<QuizBlock block={makeQuiz()} lessonId="l1" onSubmit={vi.fn()} />);
    expect(screen.getByText("Which organelle releases energy?")).toBeInTheDocument();
    expect(screen.getByText("Pick the plant-only structures")).toBeInTheDocument();
    expect(screen.getByText("Animal cells have a cell wall.")).toBeInTheDocument();
    expect(screen.getByText("The basic unit of life is the ___.")).toBeInTheDocument();
    expect(screen.getByText("Match the organelle")).toBeInTheDocument();
    expect(screen.getByText("Order the steps")).toBeInTheDocument();
    expect(screen.getByText("Describe respiration")).toBeInTheDocument();
    // Ordering starts in the shuffled order shown, matching starts empty.
    expect(screen.getByLabelText("Match Nucleus")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Move Read up/ })).toBeDisabled();
  });

  it("submits multiple-choice answers and shows the explanation", async () => {
    const user = userEvent.setup();
    const quiz = makeQuiz({
      questions: [
        { id: "q0", type: "multiple_choice", prompt: "Which organelle releases energy?", options: ["Nucleus", "Mitochondria"] },
        { id: "q1", type: "true_false", prompt: "Plants respire.", options: ["True", "False"] },
      ],
    });
    const onSubmit = vi.fn().mockImplementation(async () => ({
      attemptId: "a1",
      attempt: 1,
      grade: gradeFor([
        { id: "q0", correct: true, correctAnswer: "Mitochondria", explanation: "Mitochondria release energy." },
        { id: "q1", correct: false, correctAnswer: "True", explanation: "Plants respire all day." },
      ]),
      xpAwarded: 25,
      bestScore: 50,
      completed: false,
    }));
    render(<QuizBlock block={quiz} lessonId="l1" onSubmit={onSubmit} />);
    await user.click(screen.getByRole("button", { name: /Mitochondria/ }));
    await user.click(screen.getByRole("button", { name: /True/ }));
    await user.click(screen.getByRole("button", { name: /Check my answers/ }));
    expect(onSubmit).toHaveBeenCalledWith({ q0: 1, q1: true });
    expect(await screen.findByText(/Keep going/)).toBeInTheDocument();
    expect(screen.getByText("Mitochondria release energy.")).toBeInTheDocument();
    expect(document.body.textContent).toContain("Answer: True");
    expect(screen.getByText(/\+25 XP/)).toBeInTheDocument();
  });

  it("supports matching, ordering and short answers", async () => {
    const user = userEvent.setup();
    const quiz = makeQuiz({
      questions: [
        { id: "m1", type: "matching", prompt: "Match", left: ["Nucleus"], options: ["Control centre"] },
        { id: "o1", type: "ordering", prompt: "Order", items: ["A", "B", "C"] },
        { id: "s1", type: "short_answer", prompt: "Explain", },
      ],
    });
    const onSubmit = vi.fn().mockResolvedValue({
      attemptId: "a2",
      attempt: 1,
      grade: gradeFor([
        { id: "m1", correct: true, correctAnswer: "Nucleus → Control centre" },
        { id: "o1", correct: false, correctAnswer: "A → B → C" },
        { id: "s1", correct: null, correctAnswer: "A model answer" },
      ]),
      xpAwarded: 0,
      bestScore: 50,
      completed: false,
    });
    render(<QuizBlock block={quiz} lessonId="l1" onSubmit={onSubmit} />);
    await user.selectOptions(screen.getByLabelText("Match Nucleus"), "Control centre");
    await user.click(screen.getByRole("button", { name: /Move C up/ }));
    await user.type(screen.getByLabelText("Explain"), "Cells release energy");
    await user.click(screen.getByRole("button", { name: /Check my answers/ }));
    const answers = onSubmit.mock.calls[0][0] as Record<string, unknown>;
    expect(answers.m1).toEqual({ Nucleus: "Control centre" });
    expect(answers.o1).toEqual(["A", "C", "B"]);
    expect(answers.s1).toBe("Cells release energy");
    expect(await screen.findByText(/for your tutor to review/)).toBeInTheDocument();
    expect(screen.getByText("A model answer")).toBeInTheDocument();
  });

  it("resets answers and progress when retrying", async () => {
    const user = userEvent.setup();
    const quiz = makeQuiz({
      questions: [{ id: "q0", type: "multiple_choice", prompt: "Pick one", options: ["Wrong", "Right"] }],
    });
    const onSubmit = vi.fn().mockResolvedValue({
      attemptId: "a3",
      attempt: 1,
      grade: gradeFor([{ id: "q0", correct: false, correctAnswer: "Right", explanation: "Because." }]),
      xpAwarded: 0,
      bestScore: 0,
      completed: false,
    });
    render(<QuizBlock block={quiz} lessonId="l1" onSubmit={onSubmit} />);
    await user.click(screen.getByRole("button", { name: /Wrong/ }));
    await user.click(screen.getByRole("button", { name: /Check my answers/ }));
    expect(await screen.findByText(/Keep going/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Try again/ }));
    expect(screen.queryByText(/Keep going/)).not.toBeInTheDocument();
    expect(screen.getByText(/attempt 2/)).toBeInTheDocument();
    const wrongOption = screen.getByRole("button", { name: /Wrong/ });
    expect(wrongOption).toHaveAttribute("aria-pressed", "false");
    await user.click(wrongOption);
    expect(wrongOption).toHaveAttribute("aria-pressed", "true");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("shows hints on demand and surfaces submission errors", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockRejectedValue(new Error("Daily quiz limit reached"));
    render(<QuizBlock block={makeQuiz({ questions: [{ id: "q0", type: "multiple_choice", prompt: "Pick", options: ["A", "B"], hints: ["Look closer"] }] })} lessonId="l1" onSubmit={onSubmit} />);
    await user.click(screen.getByRole("button", { name: /Hint/ }));
    expect(screen.getByText("Look closer")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Check my answers/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Daily quiz limit reached");
  });

  it("prevents grading without a lesson id or submit handler", async () => {
    const user = userEvent.setup();
    render(<QuizBlock block={makeQuiz({ questions: [{ id: "q0", type: "multiple_choice", prompt: "Pick", options: ["A", "B"] }] })} />);
    await user.click(screen.getByRole("button", { name: /Check my answers/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be submitted");
  });
});

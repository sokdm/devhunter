import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "round-1" }),
  usePathname: () => "/quizzes/round-1",
  useRouter: () => ({ push, back: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

const startQuiz = vi.fn();
const saveQuizAnswers = vi.fn();
const submitQuiz = vi.fn();
vi.mock("@/lib/learning", () => ({
  learningApi: {
    startQuiz: (id: string) => startQuiz(id),
    saveQuizAnswers: (attemptId: string, answers: Record<string, unknown>) => saveQuizAnswers(attemptId, answers),
    submitQuiz: (attemptId: string) => submitQuiz(attemptId),
  },
}));

const { default: TriviaPlayerPage } = await import("@/app/quizzes/[id]/page");

const questions = [
  { id: "q1", type: "multiple_choice", stem: "What is 2 + 2?", options: ["3", "4", "5"], topic: "Arithmetic", difficulty: "easy", marks: 1 },
  { id: "q2", type: "true_false", stem: "Water boils at 100°C at sea level.", options: ["True", "False"], topic: "Heat", difficulty: "easy", marks: 1 },
];

beforeEach(() => {
  push.mockReset();
  startQuiz.mockReset().mockResolvedValue({ attemptId: "attempt-1", timeLimitSeconds: 0, passMark: 50, questions });
  saveQuizAnswers.mockReset().mockResolvedValue(undefined);
  submitQuiz.mockReset().mockResolvedValue({ id: "attempt-1", percentage: 100 });
});

describe("trivia round player", () => {
  it("starts on the first question with the round clock and progress", async () => {
    render(<TriviaPlayerPage />);
    expect(await screen.findByText("What is 2 + 2?")).toBeInTheDocument();
    expect(screen.getByText("Question 1 of 2")).toBeInTheDocument();
    expect(screen.getByText(/25s left/)).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Round progress" })).toBeInTheDocument();
    expect(startQuiz).toHaveBeenCalledWith("round-1");
  });

  it("locks an answer and advances without leaving the round", async () => {
    const user = userEvent.setup();
    render(<TriviaPlayerPage />);
    await user.click(await screen.findByRole("button", { name: /4/ }));
    await waitFor(() => expect(saveQuizAnswers).toHaveBeenCalledWith("attempt-1", { "0": "4" }));
    expect(await screen.findByText("Water boils at 100°C at sea level.")).toBeInTheDocument();
    expect(screen.getByText("Question 2 of 2")).toBeInTheDocument();
    // Answering question one must not submit the whole round.
    expect(submitQuiz).not.toHaveBeenCalled();
  });

  it("submits once the final question is answered and opens the results", async () => {
    const user = userEvent.setup();
    render(<TriviaPlayerPage />);
    await user.click(await screen.findByRole("button", { name: /4/ }));
    await screen.findByText("Water boils at 100°C at sea level.");
    await user.click(screen.getByRole("button", { name: /True/ }));
    await waitFor(() => expect(submitQuiz).toHaveBeenCalledWith("attempt-1"));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/quizzes/results/attempt-1"));
  });

  it("skips a question without recording an answer", async () => {
    const user = userEvent.setup();
    render(<TriviaPlayerPage />);
    await screen.findByText("What is 2 + 2?");
    await user.click(screen.getByRole("button", { name: /Skip/ }));
    expect(await screen.findByText("Water boils at 100°C at sea level.")).toBeInTheDocument();
    expect(screen.getByText("Question 2 of 2")).toBeInTheDocument();
  });

  it("asks the student to sign in when the round cannot start", async () => {
    startQuiz.mockRejectedValue(new Error("401"));
    render(<TriviaPlayerPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Sign in to play this trivia round.");
  });
});

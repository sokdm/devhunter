import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { EntitlementResponse } from "@/lib/tutor";

vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) =>
      React.createElement("a", { href, ...props }, children),
  };
});

/**
 * The tutor is Gemini-first: Free is assigned the cheap Flash Lite model and a
 * paid plan can choose, and is told which model draws the lesson illustration.
 */
const GO: EntitlementResponse = {
  plan: "go",
  name: "Go",
  rank: 1,
  features: {
    visual_lessons: true, interactive_blocks: true, simulations: true, quizzes: true,
    advanced_quizzes: true, flashcards: true, charts: true, diagrams: true, images: true,
    formulas: true, manual_model_selection: true, premium_models: false, save_lessons: true,
    bookmarks: true, uploads: true, voice_tutor: true, lesson_history: true,
  },
  quizTypes: ["multiple_choice", "true_false"],
  limits: { dailyAiMessages: 150, dailyVisualLessons: 40, dailyQuizSubmissions: 25, maxBlocksPerLesson: 20, maxUploadMb: 8, historyDays: 30 },
  usage: { aiMessages: 0, visualLessons: 0, quizSubmissions: 0 },
  remaining: { aiMessages: 150, visualLessons: 40, quizSubmissions: 25 },
  resetAt: "2026-12-27T00:00:00.000Z",
  catalogue: [],
};

function envelope(data: unknown) {
  return new Response(JSON.stringify({ success: true, data }), { status: 200, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith("/tutor/entitlements")) return envelope(GO);
    if (url.endsWith("/tutor/models")) return envelope({
      models: [
        { id: "google/gemini-2.5-flash-lite", name: "Gemini 2.5 Flash Lite", provider: "gemini", premium: false, reasoning: false, isDefault: true, available: true },
        { id: "google/gemini-2.5-flash", name: "Gemini 2.5 Flash", provider: "gemini", premium: false, reasoning: false, isDefault: false, available: true },
      ],
      source: "configured",
      selection: true,
      defaultModel: "google/gemini-2.5-flash-lite",
      reasoning: { perWindow: 40, resetHours: 24 },
      imageModel: { id: "google/gemini-2.5-flash-image", name: "Gemini 2.5 Flash Image" },
      providers: ["gemini"],
    });
    if (url.endsWith("/tutor/conversations")) return envelope([]);
    if (url.includes("/tutor/history")) return envelope({ plan: "go", historyDays: 30, items: [] });
    if (url.endsWith("/tutor/usage")) return envelope({ aiMessages: 0, visualLessons: 0, quizSubmissions: 0 });
    return envelope({});
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("illustration model", () => {
  it("tells a paid plan which Gemini model draws the lesson illustration", async () => {
    const user = userEvent.setup();
    const { TutorChat } = await import("@/components/tutor/chat");
    render(<TutorChat />);
    await user.click(screen.getByRole("button", { name: /Learning controls/ }));
    await waitFor(() => expect(screen.getByLabelText("AI model")).toBeInTheDocument());
    expect(screen.getByText(/Gemini 2\.5 Flash Image draws the lesson illustration/)).toBeInTheDocument();
  });
});

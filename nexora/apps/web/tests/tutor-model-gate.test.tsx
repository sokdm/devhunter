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
 * Free students are assigned a model by the server and must never see a picker.
 * They still get every visual renderer, which is the product promise.
 */
const FREE: EntitlementResponse = {
  plan: "free",
  name: "Free",
  rank: 0,
  features: {
    visual_lessons: true, interactive_blocks: true, simulations: false, quizzes: true,
    advanced_quizzes: false, flashcards: false, charts: true, diagrams: true, images: true,
    formulas: true, manual_model_selection: false, premium_models: false, save_lessons: false,
    bookmarks: false, uploads: false, voice_tutor: true, lesson_history: false,
  },
  quizTypes: ["multiple_choice", "true_false"],
  limits: { dailyAiMessages: 20, dailyVisualLessons: 5, dailyQuizSubmissions: 2, maxBlocksPerLesson: 12, maxUploadMb: 0, historyDays: 3 },
  usage: { aiMessages: 0, visualLessons: 0, quizSubmissions: 0 },
  remaining: { aiMessages: 20, visualLessons: 5, quizSubmissions: 2 },
  resetAt: "2026-12-27T00:00:00.000Z",
  catalogue: [],
};

function envelope(data: unknown) {
  return new Response(JSON.stringify({ success: true, data }), { status: 200, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith("/tutor/entitlements")) return envelope(FREE);
    if (url.endsWith("/tutor/models")) return envelope({
      models: [
        { id: "qwen/qwen-2.5-7b-instruct", name: "Qwen 2.5 7B", provider: "openrouter", premium: false, reasoning: false, isDefault: true, available: true },
        { id: "google/gemini-2.0-flash-001", name: "Gemini 2.0 Flash", provider: "gemini", premium: false, reasoning: false, isDefault: false, available: true },
      ],
      source: "configured",
      selection: false,
      defaultModel: "qwen/qwen-2.5-7b-instruct",
      reasoning: { perWindow: 3, resetHours: 24 },
      providers: ["openrouter", "gemini"],
    });
    if (url.endsWith("/tutor/conversations")) return envelope([]);
    if (url.includes("/tutor/history")) return envelope({ plan: "free", historyDays: 3, items: [] });
    if (url.endsWith("/tutor/usage")) return envelope({ aiMessages: 0, visualLessons: 0, quizSubmissions: 0 });
    return envelope({});
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("model picker gating", () => {
  it("hides the picker on Free and names the assigned model", async () => {
    const user = userEvent.setup();
    const { TutorChat } = await import("@/components/tutor/chat");
    render(<TutorChat />);
    await user.click(screen.getByRole("button", { name: /Learning controls/ }));
    await waitFor(() => expect(screen.getAllByText(/Qwen 2\.5 7B/).length).toBeGreaterThan(0));
    expect(screen.queryByLabelText("AI model")).not.toBeInTheDocument();
    expect(screen.getByText(/Go to change/)).toBeInTheDocument();
    expect(screen.getByText(/Diagrams, maths, charts and animations are still included/)).toBeInTheDocument();
  });
});

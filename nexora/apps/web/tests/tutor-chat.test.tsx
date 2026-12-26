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

const FREE_ENTITLEMENTS: EntitlementResponse = {
  plan: "free",
  name: "Free",
  rank: 0,
  features: {
    visual_lessons: true,
    interactive_blocks: true,
    simulations: false,
    quizzes: true,
    advanced_quizzes: false,
    flashcards: false,
    charts: true,
    diagrams: true,
    images: true,
    formulas: true,
    manual_model_selection: false,
    premium_models: false,
    save_lessons: false,
    bookmarks: false,
    uploads: false,
    voice_tutor: true,
    lesson_history: false,
  },
  quizTypes: ["multiple_choice", "true_false"],
  limits: { dailyAiMessages: 20, dailyVisualLessons: 3, dailyQuizSubmissions: 2, maxBlocksPerLesson: 12, maxUploadMb: 0, historyDays: 3 },
  usage: { aiMessages: 0, visualLessons: 0, quizSubmissions: 0 },
  remaining: { aiMessages: 20, visualLessons: 3, quizSubmissions: 2 },
  resetAt: "2026-12-27T00:00:00.000Z",
  catalogue: [],
};

function envelope(data: unknown) {
  return new Response(JSON.stringify({ success: true, data }), { status: 200, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith("/tutor/entitlements")) return envelope(FREE_ENTITLEMENTS);
    if (url.endsWith("/tutor/models")) return envelope({
      models: [
        { id: "qwen/qwen-2.5-7b-instruct", name: "Qwen 2.5 7B", provider: "openrouter", premium: false, reasoning: false, isDefault: true, available: true },
        { id: "qwen/qwen-2.5-72b-instruct", name: "Qwen 2.5 72B", provider: "openrouter", premium: false, reasoning: false, isDefault: false, available: true },
      ],
      source: "configured",
      selection: true,
      defaultModel: "qwen/qwen-2.5-7b-instruct",
      reasoning: { perWindow: 25, resetHours: 24 },
      providers: ["openrouter"],
    });
    if (url.endsWith("/tutor/conversations")) return envelope([{ id: "c1", title: "Photosynthesis lesson", mode: "science" }]);
    if (url.includes("/tutor/history")) return envelope({ plan: "free", historyDays: 3, items: [] });
    return envelope({});
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("tutor chat shell", () => {
  it("renders the ChatGPT-style empty state with learning prompts", async () => {
    const { TutorChat } = await import("@/components/tutor/chat");
    render(<TutorChat />);
    expect(screen.getByRole("heading", { name: /What are we learning today/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Learn something/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Practise with a quiz/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Upload my notes/ })).toBeInTheDocument();
    expect(screen.getByLabelText("Ask the AI tutor")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
  });

  it("shows the plan badge, usage and existing conversations", async () => {
    const { TutorChat } = await import("@/components/tutor/chat");
    render(<TutorChat />);
    expect(await screen.findByText("Free")).toBeInTheDocument();
    expect(await screen.findByText(/20 of 20 AI messages left today/)).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Photosynthesis lesson" })).toBeInTheDocument();
  });

  it("exposes plan-aware learning controls", async () => {
    const user = userEvent.setup();
    const { TutorChat } = await import("@/components/tutor/chat");
    render(<TutorChat />);
    await user.click(screen.getByRole("button", { name: /Learning controls/ }));
    expect(screen.getByLabelText(/Explanation depth/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Learning level/)).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: /Visual lessons/ })).toHaveAttribute("aria-checked", "true");
    // Free gets an assigned model (no picker) but keeps every visual renderer.
    await waitFor(() => expect(screen.queryByLabelText("AI model")).not.toBeInTheDocument());
    expect(screen.getByText(/Go to change/)).toBeInTheDocument();
    expect(screen.getByText(/Diagrams, maths, charts and animations are still included/)).toBeInTheDocument();
  });

  it("opens the mobile conversation drawer and starts a new chat", async () => {
    const user = userEvent.setup();
    const { TutorChat } = await import("@/components/tutor/chat");
    render(<TutorChat />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Photosynthesis lesson" })).toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Open conversations" }));
    expect(screen.getByRole("button", { name: "New chat" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "New chat" }));
    expect(screen.getByRole("heading", { name: /What are we learning today/ })).toBeInTheDocument();
  });

  it("explains upload restrictions instead of silently failing", async () => {
    const user = userEvent.setup();
    const { TutorChat } = await import("@/components/tutor/chat");
    render(<TutorChat />);
    await waitFor(() => expect(screen.getByText(/20 of 20 AI messages left today/)).toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Attach a file" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/File uploads are not included in your plan/);
  });
});

describe("tutor connection states", () => {
  function respond(handler: (url: string) => Response | Promise<Response>) {
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => handler(String(input))));
  }

  it("asks a signed-out visitor to sign in instead of blaming an API key", async () => {
    respond((url) => {
      if (url.endsWith("/tutor/entitlements")) return new Response(JSON.stringify({ success: false, error: { message: "Authentication required" } }), { status: 401 });
      if (url.endsWith("/tutor/models")) return new Response(JSON.stringify({ success: false, error: { message: "Authentication required" } }), { status: 401 });
      return envelope([]);
    });
    const { TutorChat } = await import("@/components/tutor/chat");
    render(<TutorChat />);
    expect(await screen.findByText(/Sign in to use the AI tutor/)).toBeInTheDocument();
    expect(screen.queryByText(/OPENROUTER_API_KEY/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
    expect(screen.getByLabelText("Ask the AI tutor")).toHaveAttribute("placeholder", "Sign in to ask Tessa a question");
  });

  it("reports an unreachable API and recovers when retried", async () => {
    const user = userEvent.setup();
    let offline = true;
    respond((url) => {
      if (offline) throw new TypeError("Failed to fetch");
      if (url.endsWith("/tutor/entitlements")) return envelope(FREE_ENTITLEMENTS);
      if (url.endsWith("/tutor/models")) return envelope({ models: [{ id: "openai/gpt-4o-mini", name: "GPT-4o mini", premium: false, isDefault: true }], source: "openrouter" });
      return envelope([]);
    });
    const { TutorChat } = await import("@/components/tutor/chat");
    render(<TutorChat />);
    expect(await screen.findByText(/can't reach its API right now/)).toBeInTheDocument();
    offline = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.queryByText(/can't reach its API right now/)).not.toBeInTheDocument());
    expect(await screen.findByText(/20 of 20 AI messages left today/)).toBeInTheDocument();
  });

  it("says OpenRouter needs attention only when the API reports no models", async () => {
    respond((url) => {
      if (url.endsWith("/tutor/entitlements")) return envelope(FREE_ENTITLEMENTS);
      if (url.endsWith("/tutor/models")) return envelope({ models: [], source: "configured" });
      return envelope([]);
    });
    const { TutorChat } = await import("@/components/tutor/chat");
    render(<TutorChat />);
    expect(await screen.findByText(/The AI tutor is not ready on the server/)).toBeInTheDocument();
    expect(screen.getByText(/OPENROUTER_API_KEY/)).toBeInTheDocument();
  });
});

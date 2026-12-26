import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LessonView } from "@/components/tutor/LessonRenderer";
import { actionChipsFor, AILE_ACTION_CHIPS } from "@nexora/shared";
import { makeLesson, makeQuiz, textBlocks } from "./fixtures";

/**
 * The six actions must always be available, whatever the model wrote in
 * `followUps`, so a lesson can never become a dead end.
 */
describe("lesson follow-up action chips", () => {
  it("offers the six fixed actions plus the tutor's own suggestion", () => {
    const lesson = makeLesson(textBlocks);
    render(<LessonView lesson={lesson} onFollowUp={() => {}} />);
    for (const chip of AILE_ACTION_CHIPS) {
      expect(screen.getByRole("button", { name: chip.label })).toBeInTheDocument();
    }
    // The model-authored follow-up from the fixture is added beside them.
    expect(screen.getByRole("button", { name: /Explain the water cycle next/ })).toBeInTheDocument();
  });

  it("sends the canonical prompt, not just the label, when an action is chosen", async () => {
    const user = userEvent.setup();
    const onFollowUp = vi.fn();
    render(<LessonView lesson={makeLesson(textBlocks)} onFollowUp={onFollowUp} />);

    await user.click(screen.getByRole("button", { name: "Explain more simply" }));
    expect(onFollowUp).toHaveBeenCalledWith(AILE_ACTION_CHIPS[0].prompt);

    await user.click(screen.getByRole("button", { name: "Test me" }));
    expect(onFollowUp).toHaveBeenLastCalledWith(AILE_ACTION_CHIPS[3].prompt);
  });

  it("keeps the actions available on lessons that already contain a quiz", () => {
    render(<LessonView lesson={makeLesson([makeQuiz()])} onFollowUp={() => {}} />);
    expect(screen.getByRole("button", { name: "Test me" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next topic" })).toBeInTheDocument();
  });

  it("hides the whole panel when the tutor cannot accept follow-ups", () => {
    render(<LessonView lesson={makeLesson(textBlocks)} />);
    expect(screen.queryByText("Continue learning")).toBeNull();
    expect(screen.queryByRole("button", { name: "Test me" })).toBeNull();
  });

  it("de-duplicates follow-ups that repeat a fixed action", () => {
    const chips = actionChipsFor(["explain more simply", "Show visually", "Practise balancing equations"]);
    const labels = chips.map((chip) => chip.label.toLowerCase());
    expect(labels.filter((label) => label === "explain more simply")).toHaveLength(1);
    expect(labels.filter((label) => label === "show visually")).toHaveLength(1);
    expect(chips).toHaveLength(AILE_ACTION_CHIPS.length + 1);
    expect(chips[chips.length - 1]).toMatchObject({ label: "Practise balancing equations", prompt: "Practise balancing equations" });
  });

  it("ignores blank follow-ups and shortens very long ones", () => {
    const long = "Explain the difference between aerobic and anaerobic respiration in muscle cells during a sprint";
    const chips = actionChipsFor(["   ", "", long]);
    expect(chips).toHaveLength(AILE_ACTION_CHIPS.length + 1);
    const last = chips[chips.length - 1];
    expect(last.label.endsWith("…")).toBe(true);
    expect(last.label.length).toBeLessThanOrEqual(60);
    // The prompt keeps the full text so the tutor still gets the real request.
    expect(last.prompt).toBe(long);
  });

  it("returns only the fixed actions when the tutor wrote none", () => {
    const chips = actionChipsFor([]);
    expect(chips.map((chip) => chip.id)).toEqual(AILE_ACTION_CHIPS.map((chip) => chip.id));
  });
});

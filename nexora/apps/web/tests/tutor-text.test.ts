import { describe, expect, it } from "vitest";
import { humanizeJsonText, sanitizeLessonForDisplay, type LessonDetail } from "@/lib/tutor";
import type { ClientLesson } from "@nexora/shared";

const rawJson =
  '{"schemaVersion":1,"title":"Understanding Photosynthesis","blocks":[{"type":"paragraph","text":"Plants convert light into glucose."},{"type":"multiple_choice","prompt":"Where does it happen?","options":["Roots","Leaves"],"answerIndex":1}]}';

describe("tutor text sanitising", () => {
  it("turns stored JSON into readable prose", () => {
    const text = humanizeJsonText(rawJson);
    expect(text).toContain("Understanding Photosynthesis");
    expect(text).toContain("Plants convert light into glucose.");
    expect(text).toContain("Where does it happen?");
    expect(text).not.toContain("{");
    expect(text).not.toContain("schemaVersion");
  });

  it("leaves normal prose untouched", () => {
    expect(humanizeJsonText("Photosynthesis makes glucose.")).toBe("Photosynthesis makes glucose.");
  });

  it("vows never to render JSON inside a lesson card", () => {
    const lesson = {
      schemaVersion: 1,
      title: "Legacy",
      blocks: [{ type: "paragraph", text: rawJson }],
      followUps: [],
      plainText: rawJson,
    } as unknown as ClientLesson;
    const safe = sanitizeLessonForDisplay(lesson);
    const paragraph = safe.blocks[0];
    expect(paragraph.type).toBe("paragraph");
    expect(paragraph.type === "paragraph" ? paragraph.text : "").not.toContain("{");
    expect(safe.plainText).not.toContain("schemaVersion");
    expect(safe.plainText.length).toBeGreaterThan(0);
  });
});

// Keeps the exported type in use for the fixture above.
export type _LessonDetail = LessonDetail;

import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { Avatar } from "@/components/ui";

/**
 * Chat rows showed tall rounded rectangles instead of circles whenever a student
 * uploaded a portrait photo: Tailwind's preflight sets `img { height: auto }`,
 * which beats the width/height attributes, so the image grew to its natural
 * height inside the flex row. The avatar must be pinned to a square in CSS.
 */
describe("avatar shape", () => {
  it("renders a photo avatar as a fixed-size circle", () => {
    const { container } = render(<Avatar name="T-Rex" src="https://cdn.example.com/tall-portrait.jpg" size={30} />);
    const img = container.querySelector("img");
    expect(img).not.toBeNull();
    expect(img!.style.width).toBe("30px");
    expect(img!.style.height).toBe("30px");
    expect(img!.style.maxHeight).toBe("30px");
    expect(img!.getAttribute("width")).toBe("30");
    expect(img!.getAttribute("height")).toBe("30");
    expect(img!.className).toContain("rounded-full");
    expect(img!.className).toContain("object-cover");
    expect(img!.className).toContain("aspect-square");
    expect(img!.className).toContain("shrink-0");
  });

  it("falls back to initials in the same circle when there is no photo", () => {
    const { container } = render(<Avatar name="T-Rex" size={30} />);
    const span = container.querySelector("span");
    expect(span).not.toBeNull();
    expect(span!.textContent).toBe("T-");
    expect(span!.style.width).toBe("30px");
    expect(span!.style.height).toBe("30px");
    expect(span!.className).toContain("rounded-full");
    expect(span!.className).toContain("shrink-0");
  });
});

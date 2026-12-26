import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ClientBlock } from "@nexora/shared";
import { LessonView } from "@/components/tutor/LessonRenderer";
import ChartBlock from "@/components/tutor/chart";
import { makeLesson, textBlocks } from "./fixtures";

vi.mock("next/dynamic", () => ({ default: () => function DynamicStub() { return null; } }));

/**
 * Block-by-block coverage for the renderers the earlier suites did not touch:
 * definitions, worked examples, comparisons, formulas with variables, images
 * with a real URL, charts and unknown blocks.
 */
describe("individual block renderers", () => {
  it("renders a definition with its example", () => {
    render(<LessonView lesson={makeLesson([{ type: "definition", term: "Osmosis", definition: "Water moves across a membrane.", example: "A raisin swelling in water." }])} />);
    expect(screen.getByText("Osmosis")).toBeInTheDocument();
    expect(screen.getByText("Water moves across a membrane.")).toBeInTheDocument();
    expect(screen.getByText(/A raisin swelling in water/)).toBeInTheDocument();
  });

  it("renders every point of a key point card", () => {
    render(<LessonView lesson={makeLesson([{ type: "key_point", title: "Exam tips", points: ["Label the diagram", "State the units", "Show working"] }])} />);
    expect(screen.getByText("Exam tips")).toBeInTheDocument();
    for (const point of ["Label the diagram", "State the units", "Show working"]) expect(screen.getByText(point)).toBeInTheDocument();
  });

  it("renders a worked example problem, steps and answer", () => {
    render(<LessonView lesson={makeLesson([{ type: "example", title: "Worked example", problem: "Solve 2x = 10", steps: ["Divide both sides by 2"], answer: "x = 5" }])} />);
    expect(screen.getByText("Solve 2x = 10")).toBeInTheDocument();
    expect(screen.getByText("Divide both sides by 2")).toBeInTheDocument();
    expect(screen.getByText(/x = 5/)).toBeInTheDocument();
  });

  it("renders a comparison table with columns and rows", () => {
    render(<LessonView lesson={makeLesson([{ type: "comparison", title: "Plant vs animal", columns: ["Plant", "Animal"], rows: [{ label: "Cell wall", values: ["Yes", "No"] }, { label: "Chloroplast", values: ["Yes", "No"] }] }])} />);
    expect(screen.getByText("Plant vs animal")).toBeInTheDocument();
    // The first column header is the empty corner cell above the row labels.
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["", "Plant", "Animal"]);
    expect(screen.getAllByRole("rowheader").map((cell) => cell.textContent)).toEqual(["Cell wall", "Chloroplast"]);
  });

  it("explains the variables in a formula", () => {
    const { container } = render(<LessonView lesson={makeLesson([{ type: "formula", latex: "v = u + at", description: "Motion under constant acceleration.", variables: [{ symbol: "v", meaning: "final velocity" }, { symbol: "a", meaning: "acceleration" }] }])} />);
    expect(container.querySelector(".katex")).toBeTruthy();
    expect(screen.getByText("final velocity")).toBeInTheDocument();
    expect(screen.getByText("acceleration")).toBeInTheDocument();
  });

  it("renders an illustration when a URL is supplied and keeps the caption", () => {
    const { container } = render(<LessonView lesson={makeLesson([{ type: "image", url: "https://res.cloudinary.com/demo/image/upload/cell.png", alt: "Plant cell", caption: "Plant cell diagram", description: "Shows chloroplasts" }])} />);
    const image = screen.getByRole("img", { name: "Plant cell" });
    expect(image.tagName.toLowerCase()).toBe("img");
    expect(image.getAttribute("src")).toContain("cloudinary");
    expect(container.textContent).toContain("Plant cell diagram");
  });

  it("does not crash on an unknown block and still renders its neighbours", () => {
    const unknown = { type: "hologram", text: "Future block" } as unknown as ClientBlock;
    render(<LessonView lesson={makeLesson([{ type: "heading", text: "Before" }, unknown, { type: "paragraph", text: "After the unknown block" }])} />);
    expect(screen.getByRole("heading", { name: "Before" })).toBeInTheDocument();
    expect(screen.getByText("After the unknown block")).toBeInTheDocument();
  });
});

describe("chart renderer", () => {
  const chartBlock = {
    type: "chart",
    kind: "bar",
    title: "Yield by fertiliser",
    xLabel: "Fertiliser",
    yLabel: "Yield (kg)",
    series: [{ name: "2026", points: [{ x: "A", y: 12 }, { x: "B", y: 18 }] }],
    caption: "Two plots compared",
  } as unknown as Parameters<typeof ChartBlock>[0]["block"];

  it("shows the title, axis labels, caption and a readable data table", () => {
    render(<ChartBlock block={chartBlock} />);
    // The title appears in the caption row and in the table's <caption>.
    expect(screen.getAllByText("Yield by fertiliser").length).toBeGreaterThan(0);
    expect(screen.getByText("Two plots compared")).toBeInTheDocument();
    expect(screen.getByText(/against/)).toBeInTheDocument();
    // The table is the accessible fallback when SVG measurement is unavailable.
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "12" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "18" })).toBeInTheDocument();
  });

  it("renders every block in the shared text fixture without a body error", () => {
    const { container } = render(<LessonView lesson={makeLesson(textBlocks)} />);
    expect(container.textContent).toContain("Plant vs animal");
    expect(container.textContent).toContain("Worked example");
  });
});

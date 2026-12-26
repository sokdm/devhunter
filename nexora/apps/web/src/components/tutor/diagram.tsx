"use client";

import { useMemo, useState } from "react";
import { ChevronRight, MousePointerClick } from "lucide-react";
import type { BlockInteraction, ClientBlockOf } from "./types";

/**
 * Diagrams are rendered from validated node/edge JSON — never from Mermaid
 * strings or raw SVG supplied by the model. This keeps the surface area small
 * (no HTML parsing, no <foreignObject>, no event handlers inside markup) and
 * lets us lay diagrams out responsively: an SVG map on larger screens and
 * accessible node cards on phones.
 */

interface DiagramNode {
  id: string;
  label: string;
  detail?: string;
  group?: string;
}

interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
  style?: "solid" | "dashed";
}

interface Point {
  x: number;
  y: number;
}

/** Deterministic layout: layered for flow/timeline, circle otherwise. */
export function layoutDiagram(
  kind: ClientBlockOf<"diagram">["kind"],
  nodes: DiagramNode[],
  edges: DiagramEdge[] = [],
): Map<string, Point> {
  const positions = new Map<string, Point>();
  const width = 640;
  const height = Math.max(220, Math.min(420, nodes.length * 70));
  if (kind === "cycle") {
    const radius = Math.min(width, height) / 2 - 60;
    nodes.forEach((node, index) => {
      const angle = (index / nodes.length) * Math.PI * 2 - Math.PI / 2;
      positions.set(node.id, {
        x: width / 2 + Math.cos(angle) * radius,
        y: height / 2 + Math.sin(angle) * radius,
      });
    });
    return positions;
  }
  if (kind === "layers") {
    const columnHeight = (height - 40) / Math.max(1, nodes.length);
    nodes.forEach((node, index) => {
      positions.set(node.id, { x: width / 2, y: 28 + index * columnHeight + columnHeight / 2 });
    });
    return positions;
  }
  // Layered flow / concept map / timeline: compute depth from incoming edges.
  const depth = new Map<string, number>();
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const incoming = new Map<string, string[]>();
  for (const edge of edges) {
    if (!byId.has(edge.from) || !byId.has(edge.to)) continue;
    incoming.set(edge.to, [...(incoming.get(edge.to) ?? []), edge.from]);
  }
  const resolveDepth = (id: string, seen = new Set<string>()): number => {
    if (depth.has(id)) return depth.get(id)!;
    if (seen.has(id)) return 0;
    seen.add(id);
    const parents = incoming.get(id) ?? [];
    const value = parents.length ? Math.min(4, Math.max(...parents.map((parent) => resolveDepth(parent, seen) + 1))) : 0;
    depth.set(id, value);
    return value;
  };
  nodes.forEach((node) => resolveDepth(node.id));
  const layers = new Map<number, DiagramNode[]>();
  for (const node of nodes) {
    const level = depth.get(node.id) ?? 0;
    layers.set(level, [...(layers.get(level) ?? []), node]);
  }
  const maxLevel = Math.max(...layers.keys(), 0);
  const rowHeight = (height - 40) / (maxLevel + 1);
  for (const [level, items] of layers) {
    items.forEach((node, index) => {
      positions.set(node.id, {
        x: ((index + 1) / (items.length + 1)) * width,
        y: 28 + level * rowHeight + rowHeight / 2,
      });
    });
  }
  return positions;
}

function NodeCard({ node, index }: { node: DiagramNode; index: number }) {
  return (
    <li className="rounded-xl border border-mist-200 bg-white p-3 dark:border-ink-700 dark:bg-ink-900">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-[11px] font-bold text-brand-700 dark:bg-brand-900 dark:text-brand-200">{index + 1}</span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink-900 dark:text-white">{node.label}</p>
          {node.detail && <p className="mt-0.5 text-xs leading-relaxed text-ink-700 dark:text-mist-200">{node.detail}</p>}
          {node.group && <span className="mt-1.5 inline-block rounded-full bg-mist-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-700 dark:bg-ink-800 dark:text-mist-200">{node.group}</span>}
        </div>
      </div>
    </li>
  );
}

export function StructuredDiagram({ block, interaction }: { block: ClientBlockOf<"diagram">; interaction?: BlockInteraction }) {
  const nodes = block.nodes as DiagramNode[];
  const edges = (block.edges ?? []) as DiagramEdge[];
  const positions = useMemo(() => layoutDiagram(block.kind, nodes, edges), [block.kind, nodes, edges]);
  const width = 640;
  const height = Math.max(220, Math.min(420, nodes.length * 70));
  const nodeById = new Map(nodes.map((node) => [node.id, node]));

  return (
    <figure
      className="rounded-2xl border border-mist-200 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-ink-700 dark:bg-ink-900 sm:p-5"
      onMouseEnter={() => interaction?.onComplete?.(interaction.index ?? -1)}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-ink-900 dark:text-white">{block.title ?? "Diagram"}</p>
        <span className="rounded-full bg-mist-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-ink-700 dark:bg-ink-800 dark:text-mist-200">
          {block.kind.replace("_", " ")}
        </span>
      </div>

      {/* Desktop/tablet map */}
      <div className="hidden sm:block">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full"
          role="img"
          aria-label={`${block.title ?? "Diagram"}: ${nodes.map((node) => node.label).join(", ")}`}
        >
          <defs>
            <marker id="diagram-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" fill="currentColor" className="text-brand-400" />
            </marker>
          </defs>
          {edges.map((edge, index) => {
            const from = positions.get(edge.from);
            const to = positions.get(edge.to);
            if (!from || !to) return null;
            const dx = to.x - from.x;
            const dy = to.y - from.y;
            const length = Math.hypot(dx, dy) || 1;
            const startX = from.x + (dx / length) * 46;
            const startY = from.y + (dy / length) * 26;
            const endX = to.x - (dx / length) * 52;
            const endY = to.y - (dy / length) * 30;
            return (
              <g key={`${edge.from}-${edge.to}-${index}`} className="text-brand-400">
                <line
                  x1={startX}
                  y1={startY}
                  x2={endX}
                  y2={endY}
                  stroke="currentColor"
                  strokeWidth={1.6}
                  strokeDasharray={edge.style === "dashed" ? "5 4" : undefined}
                  markerEnd="url(#diagram-arrow)"
                />
                {edge.label && (
                  <text x={(startX + endX) / 2} y={(startY + endY) / 2 - 5} textAnchor="middle" className="fill-ink-700 text-[11px] dark:fill-mist-200">
                    {edge.label}
                  </text>
                )}
              </g>
            );
          })}
          {nodes.map((node) => {
            const point = positions.get(node.id);
            if (!point) return null;
            const labelWidth = Math.min(168, Math.max(88, node.label.length * 7 + 24));
            return (
              <g key={node.id} transform={`translate(${point.x}, ${point.y})`}>
                <rect x={-labelWidth / 2} y={-19} width={labelWidth} height={38} rx={11} className="fill-brand-50 stroke-brand-300 dark:fill-ink-800 dark:stroke-brand-700" strokeWidth={1.4} />
                <text textAnchor="middle" dominantBaseline="central" className="fill-ink-900 text-[11px] font-semibold dark:fill-white">
                  {node.label.length > 22 ? `${node.label.slice(0, 21)}…` : node.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Mobile: readable node cards + connection list */}
      <div className="sm:hidden">
        <ol className="space-y-2">
          {nodes.map((node, index) => <NodeCard key={node.id} node={node} index={index} />)}
        </ol>
        {edges.length > 0 && (
          <div className="mt-3 rounded-xl bg-mist-50 p-3 dark:bg-ink-800">
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-ink-700/60 dark:text-mist-200/70">Connections</p>
            <ul className="space-y-1">
              {edges.map((edge, index) => {
                const from = nodeById.get(edge.from)?.label ?? edge.from;
                const to = nodeById.get(edge.to)?.label ?? edge.to;
                return (
                  <li key={index} className="flex flex-wrap items-center gap-1 text-xs text-ink-700 dark:text-mist-200">
                    <span className="font-semibold text-ink-900 dark:text-white">{from}</span>
                    <ChevronRight size={12} aria-hidden />
                    <span className="font-semibold text-ink-900 dark:text-white">{to}</span>
                    {edge.label && <span className="text-ink-700/70 dark:text-mist-200/70">({edge.label})</span>}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {block.caption && <figcaption className="mt-3 text-sm text-ink-700 dark:text-mist-200">{block.caption}</figcaption>}
    </figure>
  );
}

export function InteractiveDiagram({ block, interaction }: { block: ClientBlockOf<"interactive_diagram">; interaction?: BlockInteraction }) {
  const nodes = block.nodes as (DiagramNode & { x: number; y: number })[];
  const edges = (block.edges ?? []) as DiagramEdge[];
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const [selected, setSelected] = useState<string>(nodes[0]?.id ?? "");
  const active = nodeById.get(selected) ?? nodes[0];

  function select(id: string) {
    setSelected(id);
    interaction?.onComplete?.(interaction.index ?? -1);
  }

  return (
    <section
      className="rounded-2xl border border-mist-200 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-ink-700 dark:bg-ink-900 sm:p-5"
      aria-label={block.title ?? "Interactive diagram"}
      onMouseEnter={() => interaction?.onComplete?.(interaction.index ?? -1)}
    >
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-ink-900 dark:text-white">{block.title ?? "Explore the diagram"}</p>
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-brand-700 dark:bg-brand-900/60 dark:text-brand-200">
          <MousePointerClick size={11} aria-hidden /> Interactive
        </span>
      </div>
      <p className="mb-3 text-sm text-ink-700 dark:text-mist-200">{block.prompt ?? "Select a part to see what it does."}</p>

      <div className="relative overflow-hidden rounded-xl border border-mist-200 bg-gradient-to-br from-mist-50 to-white dark:border-ink-700 dark:from-ink-800 dark:to-ink-900">
        <div className="relative aspect-[4/3] w-full sm:aspect-[16/9]">
          <svg viewBox="0 0 100 75" className="absolute inset-0 h-full w-full" aria-hidden preserveAspectRatio="none">
            {edges.map((edge, index) => {
              const from = nodeById.get(edge.from);
              const to = nodeById.get(edge.to);
              if (!from || !to) return null;
              return (
                <line key={index} x1={from.x} y1={from.y * 0.75} x2={to.x} y2={to.y * 0.75}
                  className="stroke-brand-300 dark:stroke-brand-700" strokeWidth={0.5} strokeDasharray={edge.style === "dashed" ? "2 1.5" : undefined} />
              );
            })}
          </svg>
          {nodes.map((node) => {
            const isActive = node.id === active?.id;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => select(node.id)}
                aria-pressed={isActive}
                aria-label={`${node.label}: ${node.detail}`}
                className={`absolute flex min-h-[2.25rem] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border px-2.5 py-1.5 text-[11px] font-semibold shadow-sm transition focus-visible:ring-2 focus-visible:ring-brand-400 sm:text-xs ${
                  isActive
                    ? "z-10 scale-105 border-brand-600 bg-brand-600 text-white"
                    : "border-brand-200 bg-white text-ink-900 hover:border-brand-400 hover:bg-brand-50 dark:border-ink-600 dark:bg-ink-900 dark:text-mist-100 dark:hover:bg-ink-800"
                }`}
                style={{ left: `${node.x}%`, top: `${node.y}%`, maxWidth: "46%" }}
              >
                {node.label}
              </button>
            );
          })}
        </div>
      </div>

      {active && (
        <div className="mt-3 rounded-xl border border-brand-100 bg-brand-50/60 p-3 dark:border-brand-900/60 dark:bg-brand-950/30" aria-live="polite">
          <p className="text-sm font-bold text-ink-900 dark:text-white">{active.label}</p>
          <p className="mt-1 text-sm leading-relaxed text-ink-800 dark:text-mist-100">{active.detail}</p>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Diagram parts">
        {nodes.map((node) => (
          <button
            key={node.id}
            type="button"
            onClick={() => select(node.id)}
            className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
              node.id === active?.id
                ? "border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-600 dark:bg-brand-900/50 dark:text-brand-200"
                : "border-mist-200 text-ink-700 hover:border-brand-300 dark:border-ink-700 dark:text-mist-200"
            }`}
          >
            {node.label}
          </button>
        ))}
      </div>
      {block.caption && <p className="mt-2 text-xs text-ink-700/70 dark:text-mist-200/80">{block.caption}</p>}
    </section>
  );
}

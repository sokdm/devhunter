"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import type { ClientBlockOf } from "./types";

const PALETTE = ["#5b55ec", "#0ea5e9", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444"];

interface Row {
  x: string;
  [series: string]: string | number;
}

function buildRows(block: ClientBlockOf<"chart">): Row[] {
  const rows = new Map<string, Row>();
  block.series.forEach((series) => {
    series.points.forEach((point) => {
      const key = String(point.x);
      const row = rows.get(key) ?? { x: key };
      row[series.name] = point.y;
      rows.set(key, row);
    });
  });
  return [...rows.values()];
}

function DataTable({ block, rows }: { block: ClientBlockOf<"chart">; rows: Row[] }) {
  return (
    <table className="sr-only">
      <caption>{block.title ?? "Chart data"}</caption>
      <thead>
        <tr>
          <th scope="col">{block.xLabel ?? "Category"}</th>
          {block.series.map((series) => <th key={series.name} scope="col">{series.name}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.x}>
            <th scope="row">{row.x}</th>
            {block.series.map((series) => <td key={series.name}>{row[series.name] ?? "—"}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function ChartBlock({ block }: { block: ClientBlockOf<"chart"> }) {
  const rows = useMemo(() => buildRows(block), [block]);
  const height = 240;
  const grid = <CartesianGrid strokeDasharray="3 3" className="stroke-mist-200 dark:stroke-ink-700" vertical={false} />;
  const axisProps = {
    tick: { fontSize: 11 },
    className: "text-ink-700 dark:text-mist-200",
    tickLine: false,
    axisLine: false,
  } as const;
  const tooltipStyle = {
    contentStyle: { borderRadius: 12, fontSize: 12, border: "1px solid rgba(120,120,160,0.2)" },
    labelStyle: { fontWeight: 600 },
  } as const;

  return (
    <figure className="rounded-2xl border border-mist-200 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-ink-700 dark:bg-ink-900 sm:p-5">
      {block.title && <p className="mb-1 font-semibold text-ink-900 dark:text-white">{block.title}</p>}
      <div className="mt-2 w-full" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          {block.kind === "bar" ? (
            <BarChart data={rows} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
              {grid}
              <XAxis dataKey="x" {...axisProps} />
              <YAxis {...axisProps} />
              <Tooltip {...tooltipStyle} />
              {block.series.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
              {block.series.map((series, index) => (
                <Bar key={series.name} dataKey={series.name} fill={PALETTE[index % PALETTE.length]} radius={[6, 6, 0, 0]} maxBarSize={42} />
              ))}
            </BarChart>
          ) : block.kind === "line" ? (
            <LineChart data={rows} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
              {grid}
              <XAxis dataKey="x" {...axisProps} />
              <YAxis {...axisProps} />
              <Tooltip {...tooltipStyle} />
              {block.series.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
              {block.series.map((series, index) => (
                <Line key={series.name} type="monotone" dataKey={series.name} stroke={PALETTE[index % PALETTE.length]} strokeWidth={2.2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              ))}
            </LineChart>
          ) : block.kind === "area" ? (
            <AreaChart data={rows} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
              {grid}
              <XAxis dataKey="x" {...axisProps} />
              <YAxis {...axisProps} />
              <Tooltip {...tooltipStyle} />
              {block.series.map((series, index) => (
                <Area key={series.name} type="monotone" dataKey={series.name} stroke={PALETTE[index % PALETTE.length]} fill={PALETTE[index % PALETTE.length]} fillOpacity={0.18} strokeWidth={2} />
              ))}
            </AreaChart>
          ) : block.kind === "pie" ? (
            <PieChart>
              <Tooltip {...tooltipStyle} />
              <Pie
                data={(block.series[0]?.points ?? []).map((point) => ({ name: String(point.x), value: point.y }))}
                dataKey="value"
                nameKey="name"
                innerRadius="42%"
                outerRadius="78%"
                paddingAngle={2}
                label={({ name, percent }) => `${name} ${Math.round((percent ?? 0) * 100)}%`}
                labelLine={false}
              >
                {(block.series[0]?.points ?? []).map((point, index) => (
                  <Cell key={String(point.x)} fill={PALETTE[index % PALETTE.length]} stroke="transparent" />
                ))}
              </Pie>
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          ) : (
            <ScatterChart margin={{ top: 4, right: 12, bottom: 4, left: -18 }}>
              {grid}
              <XAxis dataKey="x" name={block.xLabel ?? "x"} {...axisProps} type="category" allowDuplicatedCategory={false} />
              <YAxis dataKey="y" name={block.yLabel ?? "y"} {...axisProps} />
              <ZAxis range={[60, 60]} />
              <Tooltip {...tooltipStyle} cursor={{ strokeDasharray: "3 3" }} />
              {block.series.map((series, index) => (
                <Scatter
                  key={series.name}
                  name={series.name}
                  data={series.points.map((point) => ({ x: String(point.x), y: point.y }))}
                  fill={PALETTE[index % PALETTE.length]}
                />
              ))}
            </ScatterChart>
          )}
        </ResponsiveContainer>
      </div>
      {(block.xLabel || block.yLabel) && (
        <p className="mt-1 text-center text-[11px] text-ink-700/70 dark:text-mist-200/80">
          {block.yLabel}{block.xLabel ? ` against ${block.xLabel}` : ""}
        </p>
      )}
      {block.caption && <figcaption className="mt-2 text-sm text-ink-700 dark:text-mist-200">{block.caption}</figcaption>}
      <DataTable block={block} rows={rows} />
    </figure>
  );
}

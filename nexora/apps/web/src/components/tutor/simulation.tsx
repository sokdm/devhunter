"use client";

import { useEffect, useMemo, useState } from "react";
import { Play, RotateCcw, SlidersHorizontal } from "lucide-react";
import type { ClientBlockOf } from "./types";

/* Pure helpers — also covered by the renderer tests. */

export function clampParam(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function projectileSummary(speed: number, angleDeg: number, gravity = 9.81) {
  const angle = (angleDeg * Math.PI) / 180;
  const v = Math.max(0, speed);
  const g = gravity > 0 ? gravity : 9.81;
  return {
    range: (v * v * Math.sin(2 * angle)) / g,
    maxHeight: (v * v * Math.sin(angle) ** 2) / (2 * g),
    time: (2 * v * Math.sin(angle)) / g,
  };
}

export function quadraticPoints(a: number, b: number, c: number, from = -5, to = 5, steps = 41) {
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i < steps; i += 1) {
    const x = from + ((to - from) * i) / (steps - 1);
    points.push({ x, y: a * x * x + b * x + c });
  }
  const discriminant = b * b - 4 * a * c;
  const roots = a === 0 ? (b === 0 ? [] : [-c / b]) : discriminant < 0 ? [] : discriminant === 0 ? [-b / (2 * a)] : [(-b - Math.sqrt(discriminant)) / (2 * a), (-b + Math.sqrt(discriminant)) / (2 * a)];
  const vertexX = -b / (2 * a);
  return { points, roots, vertex: a === 0 ? null : { x: Object.is(vertexX, -0) ? 0 : vertexX, y: c - (b * b) / (4 * a) } };
}

export const ohmCurrent = (voltage: number, resistance: number) => (resistance > 0 ? voltage / resistance : 0);
export const gasPressure = (moles: number, temperature: number, volume: number) => (volume > 0 ? (moles * 8.314 * temperature) / (volume / 1000) : 0);
export const pendulumPeriod = (length: number, gravity = 9.81) => 2 * Math.PI * Math.sqrt(Math.max(0.01, length) / Math.max(0.01, gravity));
export const populationAt = (initial: number, rate: number, time: number) => initial * Math.exp(rate * time);

interface Control {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  initial: number;
  unit?: string;
}

const CONTROLS: Record<ClientBlockOf<"simulation">["kind"], Control[]> = {
  projectile_motion: [
    { key: "speed", label: "Launch speed", min: 5, max: 50, step: 1, initial: 22, unit: "m/s" },
    { key: "angle", label: "Launch angle", min: 5, max: 85, step: 1, initial: 45, unit: "°" },
    { key: "gravity", label: "Gravity", min: 1.6, max: 24.8, step: 0.1, initial: 9.8, unit: "m/s²" },
  ],
  function_plot: [
    { key: "a", label: "a (x² term)", min: -3, max: 3, step: 0.1, initial: 1 },
    { key: "b", label: "b (x term)", min: -5, max: 5, step: 0.1, initial: 0 },
    { key: "c", label: "c (constant)", min: -5, max: 5, step: 0.1, initial: -4 },
  ],
  ohm_law: [
    { key: "voltage", label: "Voltage", min: 1, max: 24, step: 0.5, initial: 6, unit: "V" },
    { key: "resistance", label: "Resistance", min: 1, max: 100, step: 1, initial: 12, unit: "Ω" },
  ],
  ideal_gas: [
    { key: "moles", label: "Amount of gas", min: 0.1, max: 2, step: 0.1, initial: 1, unit: "mol" },
    { key: "temperature", label: "Temperature", min: 100, max: 600, step: 5, initial: 300, unit: "K" },
    { key: "volume", label: "Volume", min: 1, max: 20, step: 0.5, initial: 10, unit: "L" },
  ],
  pendulum: [
    { key: "length", label: "Pendulum length", min: 0.2, max: 3, step: 0.1, initial: 1, unit: "m" },
    { key: "gravity", label: "Gravity", min: 1.6, max: 24.8, step: 0.1, initial: 9.8, unit: "m/s²" },
    { key: "amplitude", label: "Starting amplitude", min: 5, max: 45, step: 1, initial: 25, unit: "°" },
  ],
  population_growth: [
    { key: "initial", label: "Starting population", min: 10, max: 1000, step: 10, initial: 100 },
    { key: "rate", label: "Growth rate", min: 0.01, max: 0.5, step: 0.01, initial: 0.15, unit: "per unit time" },
    { key: "time", label: "Time", min: 1, max: 20, step: 1, initial: 10 },
  ],
  concept_balance: [
    { key: "left", label: "Left mass", min: 0, max: 10, step: 0.5, initial: 4, unit: "kg" },
    { key: "right", label: "Right mass", min: 0, max: 10, step: 0.5, initial: 6, unit: "kg" },
  ],
};

function initialValues(block: ClientBlockOf<"simulation">): Record<string, number> {
  const controls = CONTROLS[block.kind] ?? [];
  const values: Record<string, number> = {};
  for (const control of controls) {
    const provided = block.params.find((param) => param.key === control.key);
    values[control.key] = clampParam(provided?.value ?? control.initial, control.min, control.max);
  }
  return values;
}

function Slider({ control, value, onChange }: { control: Control; value: number; onChange: (next: number) => void }) {
  const id = `${control.key}-slider`;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-semibold text-ink-700 dark:text-mist-200">{control.label}</label>
        <span className="rounded-md bg-mist-100 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-ink-900 dark:bg-ink-800 dark:text-white">
          {value}{control.unit ? ` ${control.unit}` : ""}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={control.min}
        max={control.max}
        step={control.step}
        value={value}
        onChange={(event) => onChange(clampParam(Number(event.target.value), control.min, control.max))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-mist-200 accent-brand-600 dark:bg-ink-700"
        aria-valuetext={`${value} ${control.unit ?? ""}`.trim()}
      />
    </div>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-lg bg-white/80 px-2.5 py-1.5 text-center dark:bg-ink-950/50">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-700/60 dark:text-mist-200/70">{label}</p>
      <p className="text-sm font-bold tabular-nums text-ink-900 dark:text-white">{value}<span className="ml-0.5 text-[10px] font-medium text-ink-700/70 dark:text-mist-200">{unit}</span></p>
    </div>
  );
}

/* ------------------------------------------------------------------ views */

function ProjectileView({ values }: { values: Record<string, number> }) {
  const summary = projectileSummary(values.speed, values.angle, values.gravity);
  const [progress, setProgress] = useState(1);
  const [run, setRun] = useState(0);
  useEffect(() => {
    setProgress(0);
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const next = Math.min(1, (now - start) / 1100);
      setProgress(next);
      if (next < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [run, values.speed, values.angle, values.gravity]);

  const angle = (values.angle * Math.PI) / 180;
  const width = 320;
  const height = 150;
  const maxRange = Math.max(1, summary.range);
  const trail: string[] = [];
  for (let i = 0; i <= 30; i += 1) {
    const t = (i / 30) * summary.time;
    const x = values.speed * Math.cos(angle) * t;
    const y = values.speed * Math.sin(angle) * t - 0.5 * values.gravity * t * t;
    trail.push(`${(x / maxRange) * (width - 20) + 10},${height - 14 - Math.max(0, y) * 26}`);
  }
  const px = (values.speed * Math.cos(angle) * summary.time * progress) / maxRange;
  const py = values.speed * Math.sin(angle) * summary.time * progress - 0.5 * values.gravity * (summary.time * progress) ** 2;
  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full rounded-lg bg-gradient-to-b from-sky-50 to-white dark:from-ink-800 dark:to-ink-900" role="img" aria-label={`Projectile path reaching ${summary.range.toFixed(1)} metres`}>
        <line x1="0" y1={height - 14} x2={width} y2={height - 14} className="stroke-mist-300 dark:stroke-ink-700" strokeWidth="1.5" />
        <polyline points={trail.join(" ")} fill="none" className="stroke-brand-500" strokeWidth="2" strokeDasharray="4 3" />
        <circle cx={(px * (width - 20)) + 10} cy={height - 14 - Math.max(0, py) * 26} r="5" className="fill-brand-600" />
      </svg>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <Stat label="Range" value={summary.range.toFixed(1)} unit="m" />
        <Stat label="Max height" value={summary.maxHeight.toFixed(1)} unit="m" />
        <Stat label="Flight time" value={summary.time.toFixed(2)} unit="s" />
      </div>
      <button
        type="button"
        onClick={() => setRun((value) => value + 1)}
        className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-500"
      >
        <Play size={12} aria-hidden /> Replay launch
      </button>
    </div>
  );
}

function FunctionPlotView({ values }: { values: Record<string, number> }) {
  const { points, roots, vertex } = quadraticPoints(values.a, values.b, values.c);
  const width = 300;
  const height = 160;
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const minY = Math.min(...ys, -1);
  const maxY = Math.max(...ys, 1);
  const toSvg = (x: number, y: number) => ({
    x: ((x - Math.min(...xs)) / (Math.max(...xs) - Math.min(...xs))) * (width - 20) + 10,
    y: height - 14 - ((y - minY) / (maxY - minY)) * (height - 30),
  });
  const path = points.map((point) => { const { x, y } = toSvg(point.x, point.y); return `${x},${y}`; }).join(" ");
  const zeroY = toSvg(0, 0).y;
  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full rounded-lg bg-white dark:bg-ink-950/60" role="img" aria-label="Graph of the quadratic function">
        <line x1="10" y1={zeroY} x2={width - 10} y2={zeroY} className="stroke-mist-300 dark:stroke-ink-700" strokeWidth="1" />
        <line x1={toSvg(0, 0).x} y1="10" x2={toSvg(0, 0).x} y2={height - 10} className="stroke-mist-300 dark:stroke-ink-700" strokeWidth="1" />
        <polyline points={path} fill="none" className="stroke-brand-500" strokeWidth="2.4" />
        {roots.map((root) => {
          const point = toSvg(root, 0);
          return <circle key={root} cx={point.x} cy={point.y} r="3.5" className="fill-emerald-500" />;
        })}
        {vertex && (
          <circle cx={toSvg(vertex.x, vertex.y).x} cy={toSvg(vertex.x, vertex.y).y} r="3.5" className="fill-violet-500" />
        )}
      </svg>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Stat label="Roots" value={roots.length ? roots.map((root) => root.toFixed(2)).join(", ") : "none"} />
        <Stat label="Vertex" value={vertex ? `(${vertex.x.toFixed(2)}, ${vertex.y.toFixed(2)})` : "—"} />
      </div>
      <p className="mt-2 rounded-lg bg-mist-50 px-2.5 py-1.5 font-mono text-xs text-ink-800 dark:bg-ink-950/60 dark:text-mist-100">
        y = {values.a.toFixed(1)}x² {values.b >= 0 ? "+" : "−"} {Math.abs(values.b).toFixed(1)}x {values.c >= 0 ? "+" : "−"} {Math.abs(values.c).toFixed(1)}
      </p>
    </div>
  );
}

function OhmView({ values }: { values: Record<string, number> }) {
  const current = ohmCurrent(values.voltage, values.resistance);
  const power = current * values.voltage;
  return (
    <div>
      <div className="rounded-lg bg-white p-3 dark:bg-ink-950/60">
        <div className="flex items-center justify-between text-xs font-semibold text-ink-700 dark:text-mist-200">
          <span>Circuit</span><span>{values.voltage} V · {values.resistance} Ω</span>
        </div>
        <svg viewBox="0 0 260 90" className="mt-2 w-full" role="img" aria-label="Simple series circuit">
          <rect x="10" y="15" width="240" height="60" rx="8" fill="none" className="stroke-brand-400" strokeWidth="2" />
          <rect x="108" y="4" width="44" height="22" rx="4" className="fill-amber-100 stroke-amber-500 dark:fill-amber-900/40" strokeWidth="1.5" />
          <text x="130" y="19" textAnchor="middle" className="fill-ink-900 text-[10px] font-bold dark:fill-white">{values.voltage} V</text>
          <rect x="200" y="34" width="26" height="22" rx="3" className="fill-mist-100 stroke-brand-500 dark:fill-ink-800" strokeWidth="1.5" />
          <text x="213" y="68" textAnchor="middle" className="fill-ink-700 text-[9px] dark:fill-mist-200">{values.resistance} Ω</text>
          <circle cx="70" cy="45" r="13" fill="none" className="stroke-brand-500" strokeWidth="1.5" />
          <text x="70" y="48" textAnchor="middle" className="fill-ink-900 text-[9px] font-bold dark:fill-white">{current.toFixed(2)} A</text>
        </svg>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Stat label="Current" value={current.toFixed(2)} unit="A" />
        <Stat label="Power" value={power.toFixed(1)} unit="W" />
      </div>
      <p className="mt-2 text-xs text-ink-700 dark:text-mist-200">I = V ÷ R = {values.voltage} ÷ {values.resistance} = {current.toFixed(3)} A</p>
    </div>
  );
}

function GasView({ values }: { values: Record<string, number> }) {
  const pressure = gasPressure(values.moles, values.temperature, values.volume);
  const fill = Math.round(clampParam((values.moles * values.temperature) / 60, 10, 90));
  return (
    <div>
      <div className="relative h-32 overflow-hidden rounded-lg border border-mist-200 bg-white dark:border-ink-700 dark:bg-ink-950/60">
        <div className="absolute inset-x-0 bottom-0 bg-sky-100/70 transition-all dark:bg-sky-900/30" style={{ height: `${fill}%` }} />
        {Array.from({ length: 22 }).map((_, index) => {
          const seed = (index * 37 + Math.round(values.temperature)) % 97;
          return (
            <span key={index} className="absolute h-1.5 w-1.5 rounded-full bg-brand-500/70"
              style={{ left: `${(seed * 7) % 92 + 3}%`, top: `${(seed * 13) % 80 + 6}%` }} />
          );
        })}
        <span className="absolute bottom-1 right-2 text-[10px] font-semibold text-ink-700 dark:text-mist-200">piston</span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Stat label="Pressure" value={(pressure / 1000).toFixed(1)} unit="kPa" />
        <Stat label="Temperature" value={values.temperature.toFixed(0)} unit="K" />
      </div>
      <p className="mt-2 text-xs text-ink-700 dark:text-mist-200">pV = nRT → p = ({values.moles} × 8.314 × {values.temperature}) ÷ {(values.volume / 1000).toFixed(3)} m³</p>
    </div>
  );
}

function PendulumView({ values }: { values: Record<string, number> }) {
  const period = pendulumPeriod(values.length, values.gravity);
  const [amplitude, setAmplitude] = useState(values.amplitude);
  useEffect(() => {
    setAmplitude(values.amplitude);
    const id = window.setInterval(() => {
      setAmplitude((current) => -current);
    }, (period * 1000) / 2);
    return () => window.clearInterval(id);
  }, [period, values.amplitude]);
  const angle = (amplitude * Math.PI) / 180;
  const lengthPx = 40 + (values.length / 3) * 60;
  const x = 130 + Math.sin(angle) * lengthPx;
  const y = 20 + Math.cos(angle) * lengthPx;
  return (
    <div>
      <svg viewBox="0 0 260 140" className="w-full rounded-lg bg-white dark:bg-ink-950/60" role="img" aria-label="Pendulum swinging">
        <line x1="110" y1="20" x2="150" y2="20" className="stroke-mist-300 dark:stroke-ink-700" strokeWidth="3" />
        <line x1="130" y1="20" x2={x} y2={y} className="stroke-brand-500" strokeWidth="2" />
        <circle cx={x} cy={y} r="9" className="fill-brand-600" />
        <path d={`M 130 20 A ${lengthPx} ${lengthPx} 0 0 1 ${130 + Math.sin((values.amplitude * Math.PI) / 180) * lengthPx} ${20 + Math.cos((values.amplitude * Math.PI) / 180) * lengthPx}`} fill="none" className="stroke-brand-200 dark:stroke-brand-900" strokeDasharray="3 3" />
      </svg>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Stat label="Period" value={period.toFixed(2)} unit="s" />
        <Stat label="Frequency" value={(1 / period).toFixed(2)} unit="Hz" />
      </div>
      <p className="mt-2 text-xs text-ink-700 dark:text-mist-200">T = 2π√(L ÷ g) = 2π√({values.length} ÷ {values.gravity})</p>
    </div>
  );
}

function GrowthView({ values }: { values: Record<string, number> }) {
  const series = Array.from({ length: 25 }).map((_, index) => {
    const t = (index / 24) * values.time;
    return { t, value: populationAt(values.initial, values.rate, t) };
  });
  const max = Math.max(...series.map((point) => point.value));
  const path = series.map((point, index) => `${(index / 24) * 280 + 10},${140 - (point.value / max) * 120}`).join(" ");
  const final = populationAt(values.initial, values.rate, values.time);
  return (
    <div>
      <svg viewBox="0 0 300 150" className="w-full rounded-lg bg-white dark:bg-ink-950/60" role="img" aria-label="Exponential growth curve">
        <line x1="10" y1="140" x2="290" y2="140" className="stroke-mist-300 dark:stroke-ink-700" />
        <line x1="10" y1="20" x2="10" y2="140" className="stroke-mist-300 dark:stroke-ink-700" />
        <polyline points={path} fill="none" className="stroke-emerald-500" strokeWidth="2.5" />
      </svg>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Stat label={`After ${values.time} steps`} value={Math.round(final).toLocaleString()} />
        <Stat label="Growth rate" value={`${(values.rate * 100).toFixed(0)}%`} />
      </div>
      <p className="mt-2 text-xs text-ink-700 dark:text-mist-200">N = N₀e^(rt) = {values.initial} × e^({values.rate} × {values.time})</p>
    </div>
  );
}

function BalanceView({ values }: { values: Record<string, number> }) {
  const difference = values.right - values.left;
  const tilt = clampParam(difference * 2.2, -16, 16);
  return (
    <div>
      <svg viewBox="0 0 260 140" className="w-full rounded-lg bg-white dark:bg-ink-950/60" role="img" aria-label="Balance scale">
        <polygon points="130,120 120,60 140,60" className="fill-mist-200 dark:fill-ink-700" />
        <g transform={`rotate(${tilt} 130 60)`}>
          <line x1="60" y1="60" x2="200" y2="60" className="stroke-brand-500" strokeWidth="3" />
          <circle cx="60" cy="60" r="4" className="fill-brand-600" />
          <circle cx="200" cy="60" r="4" className="fill-brand-600" />
          <rect x="32" y="60" width="56" height="26" rx="4" className="fill-emerald-100 stroke-emerald-500 dark:fill-emerald-900/40" strokeWidth="1.5" />
          <text x="60" y="77" textAnchor="middle" className="fill-ink-900 text-[10px] font-bold dark:fill-white">{values.left} kg</text>
          <rect x="172" y="60" width="56" height="26" rx="4" className="fill-violet-100 stroke-violet-500 dark:fill-violet-900/40" strokeWidth="1.5" />
          <text x="200" y="77" textAnchor="middle" className="fill-ink-900 text-[10px] font-bold dark:fill-white">{values.right} kg</text>
        </g>
        <line x1="105" y1="120" x2="155" y2="120" className="stroke-mist-300 dark:stroke-ink-700" strokeWidth="3" />
      </svg>
      <p className="mt-2 rounded-lg bg-mist-50 px-2.5 py-1.5 text-xs text-ink-800 dark:bg-ink-950/60 dark:text-mist-100" aria-live="polite">
        {Math.abs(difference) < 0.01
          ? "Balanced — both sides are equal."
          : `${difference > 0 ? "Right" : "Left"} side is heavier by ${Math.abs(difference).toFixed(1)} kg.`}
      </p>
    </div>
  );
}

export function SimulationBlock({ block }: { block: ClientBlockOf<"simulation"> }) {
  const controls = CONTROLS[block.kind] ?? [];
  const [values, setValues] = useState<Record<string, number>>(() => initialValues(block));
  const reset = () => setValues(initialValues(block));

  const view = useMemo(() => {
    switch (block.kind) {
      case "projectile_motion": return <ProjectileView values={values} />;
      case "function_plot": return <FunctionPlotView values={values} />;
      case "ohm_law": return <OhmView values={values} />;
      case "ideal_gas": return <GasView values={values} />;
      case "pendulum": return <PendulumView values={values} />;
      case "population_growth": return <GrowthView values={values} />;
      case "concept_balance": return <BalanceView values={values} />;
      default: return null;
    }
  }, [block.kind, values]);

  return (
    <section className="rounded-2xl border border-mist-200 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-ink-700 dark:bg-ink-900 sm:p-5" aria-label={block.title}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-100 text-violet-700 dark:bg-violet-900/60 dark:text-violet-200"><SlidersHorizontal size={15} aria-hidden /></span>
          <div>
            <p className="font-semibold text-ink-900 dark:text-white">{block.title}</p>
            <p className="text-[11px] uppercase tracking-wide text-ink-700/60 dark:text-mist-200/70">Interactive simulation</p>
          </div>
        </div>
        <button type="button" onClick={reset} className="inline-flex items-center gap-1 rounded-full border border-mist-200 px-2.5 py-1 text-xs font-semibold text-ink-700 transition hover:bg-mist-50 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800">
          <RotateCcw size={12} aria-hidden /> Reset
        </button>
      </div>

      {block.description && <p className="mt-2 text-sm text-ink-700 dark:text-mist-200">{block.description}</p>}

      <div className="mt-3 rounded-xl bg-mist-50 p-3 dark:bg-ink-800/60">{view}</div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {controls.map((control) => (
          <Slider key={control.key} control={control} value={values[control.key] ?? control.initial} onChange={(next) => setValues((current) => ({ ...current, [control.key]: next }))} />
        ))}
      </div>

      {block.observation && <p className="mt-3 rounded-xl bg-violet-50 px-3 py-2 text-xs text-violet-900 dark:bg-violet-950/40 dark:text-violet-100">{block.observation}</p>}
    </section>
  );
}

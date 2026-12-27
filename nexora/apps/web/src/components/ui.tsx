"use client";
import { useState, type ReactNode } from "react";
import { ChevronDown, Inbox, Search, X } from "lucide-react";
import Link from "next/link";

export function Button({ children, href, variant = "primary", className = "", ...props }: { children: ReactNode; href?: string; variant?: "primary" | "secondary" | "ghost" | "accent"; className?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const styles = {
    primary: "bg-brand-600 text-white hover:bg-brand-500 shadow-soft disabled:opacity-50",
    secondary: "bg-mist-100 text-ink-900 hover:bg-mist-200 dark:bg-ink-800 dark:text-white dark:hover:bg-ink-700 disabled:opacity-50",
    ghost: "text-ink-700 hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800",
    accent: "bg-accent-500 text-ink-950 hover:bg-accent-400 font-semibold disabled:opacity-50",
  }[variant];
  const cls = `inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${styles} ${className}`;
  if (href) return <Link href={href} className={cls}>{children}</Link>;
  return <button className={cls} {...props}>{children}</button>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl3 border border-mist-200 bg-white p-5 shadow-soft dark:border-ink-700 dark:bg-ink-900 ${className}`}>{children}</div>;
}

export function Badge({ children, tone = "brand" }: { children: ReactNode; tone?: "brand" | "amber" | "green" | "red" | "neutral" }) {
  const tones = {
    brand: "bg-brand-50 text-brand-700 dark:bg-brand-900 dark:text-brand-200",
    amber: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
    green: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
    red: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
    neutral: "bg-mist-100 text-ink-700 dark:bg-ink-800 dark:text-mist-200",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${tones}`}>{children}</span>;
}

/**
 * A circle, always. Tailwind's preflight sets `img { height: auto }`, so a
 * portrait photo used to stretch into a tall rounded rectangle inside a chat
 * row; the explicit width/height here crop it into the same circle the initials
 * avatar uses.
 */
export function Avatar({ name, src, size = 44 }: { name: string; src?: string; size?: number }) {
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        style={{ width: size, height: size, minWidth: size, maxWidth: size, minHeight: size, maxHeight: size }}
        className="aspect-square shrink-0 rounded-full object-cover ring-2 ring-brand-200"
      />
    );
  }
  return (
    <span aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-violet-500 font-bold text-white ring-2 ring-brand-200" style={{ width: size, height: size, fontSize: Math.max(13, size / 3) }}>
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}

const inputCls = "w-full rounded-xl border border-mist-200 bg-white px-3.5 py-2.5 text-sm text-ink-900 placeholder:text-mist-300 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-200 dark:border-ink-700 dark:bg-ink-800 dark:text-white";
export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) { return <input {...props} className={`${inputCls} ${props.className ?? ""}`} />; }
export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) { return <textarea {...props} className={`${inputCls} ${props.className ?? ""}`} />; }
export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) { return <select {...props} className={`${inputCls} ${props.className ?? ""}`} />; }
export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink-700 dark:text-mist-200">{children}</label>;
}

export function ProgressBar({ value, max = 100, label }: { value: number; max?: number; label?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div>
      {label && <p className="mb-1.5 text-xs font-medium text-ink-700 dark:text-mist-200">{label}</p>}
      <div className="h-2.5 overflow-hidden rounded-full bg-mist-100 dark:bg-ink-800" role="progressbar" aria-valuenow={value} aria-valuemax={max}>
        <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-violet-500 transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-mist-100 dark:bg-ink-800 ${className}`} aria-hidden />;
}
export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl3 border border-dashed border-mist-200 px-6 py-10 text-center dark:border-ink-700">
      <Inbox className="text-mist-300" size={36} />
      <p className="font-semibold text-ink-900 dark:text-white">{title}</p>
      {body && <p className="max-w-md text-sm text-ink-700/80 dark:text-mist-200">{body}</p>}
      {action}
    </div>
  );
}
export function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div role="alert" className="rounded-xl3 border border-red-200 bg-red-50 p-5 dark:border-red-900 dark:bg-red-950">
      <p className="font-semibold text-red-800 dark:text-red-200">Something went wrong</p>
      <p className="mt-1 text-sm text-red-700 dark:text-red-300">{message}</p>
      {retry && <Button variant="secondary" className="mt-4" onClick={retry}>Try again</Button>}
    </div>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/60 p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="w-full max-w-lg rounded-t-xl3 bg-white p-6 shadow-lift dark:bg-ink-900 sm:rounded-xl3" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink-900 dark:text-white">{title}</h2>
          <button onClick={onClose} aria-label="Close dialog" className="rounded-full p-1.5 hover:bg-mist-100 dark:hover:bg-ink-800"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Dropdown({ label, items }: { label: ReactNode; items: { label: string; href?: string; onClick?: () => void }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-ink-700 hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800" aria-haspopup="menu" aria-expanded={open}>
        {label}<ChevronDown size={16} />
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-1 w-52 overflow-hidden rounded-xl border border-mist-200 bg-white py-1 shadow-lift dark:border-ink-700 dark:bg-ink-900" role="menu" onBlur={() => setOpen(false)}>
          {items.map((item) => item.href ? (
            <Link key={item.label} href={item.href} className="block px-4 py-2 text-sm text-ink-900 hover:bg-mist-100 dark:text-white dark:hover:bg-ink-800">{item.label}</Link>
          ) : (
            <button key={item.label} onClick={() => { item.onClick?.(); setOpen(false); }} className="block w-full px-4 py-2 text-left text-sm text-ink-900 hover:bg-mist-100 dark:text-white dark:hover:bg-ink-800">{item.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export function SearchBar({ placeholder = "Search courses, students, competitions…" }: { placeholder?: string }) {
  const [value, setValue] = useState("");
  return (
    <form className="relative w-full max-w-md" onSubmit={(e) => { e.preventDefault(); }} role="search">
      <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mist-300" size={17} />
      <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} aria-label="Global search" className="rounded-full pl-9" />
      {value && <p className="mt-1 text-xs text-ink-700/70 dark:text-mist-200">Search results arrive with the Learn release — try “{value}” in Courses.</p>}
    </form>
  );
}

export function SectionHeading({ eyebrow, title, body }: { eyebrow?: string; title: string; body?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      {eyebrow && <p className="mb-2 text-xs font-bold uppercase tracking-widest text-brand-600 dark:text-brand-300">{eyebrow}</p>}
      <h2 className="text-3xl font-extrabold tracking-tight text-ink-900 dark:text-white sm:text-4xl">{title}</h2>
      {body && <p className="mt-3 text-base leading-relaxed text-ink-700/80 dark:text-mist-200">{body}</p>}
    </div>
  );
}

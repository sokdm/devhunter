"use client";
import { useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { Input, Label } from "./ui";

export function passwordStrength(password: string): { score: number; label: string } {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;
  return { score, label: ["Too short", "Weak", "Fair", "Good", "Strong"][score] };
}

export function PasswordField({ id, label, value, onChange, autoComplete, showStrength = false, placeholder = "••••••••", required = true, minLength, onKeyDown }: {
  id: string; label: string; value: string; onChange: (v: string) => void;
  autoComplete?: string; showStrength?: boolean; placeholder?: string; required?: boolean; minLength?: number;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
}) {
  const [visible, setVisible] = useState(false);
  const strength = passwordStrength(value);
  const barColors = ["bg-red-500", "bg-amber-500", "bg-amber-400", "bg-emerald-400", "bg-emerald-500"];
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mist-300" size={17} />
        <Input
          id={id} type={visible ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete} required={required} minLength={minLength} placeholder={placeholder}
          className="pl-10 pr-11"
        />
        <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? "Hide password" : "Show password"} aria-pressed={visible}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-2 text-ink-700/60 hover:bg-mist-100 hover:text-ink-900 dark:text-mist-200 dark:hover:bg-ink-700">
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {showStrength && value.length > 0 && (
        <div className="mt-2" aria-live="polite">
          <div className="flex gap-1.5" aria-hidden>
            {[0, 1, 2, 3].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i < strength.score ? barColors[strength.score] : "bg-mist-100 dark:bg-ink-800"}`} />)}
          </div>
          <p className="mt-1.5 text-xs text-ink-700/70 dark:text-mist-200">Strength: <strong>{strength.label}</strong> — use 12+ characters with letters, numbers and a symbol.</p>
        </div>
      )}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminPlansApi, type AdminPlan } from "@/lib/api";
import { ArrowDown, ArrowUp, Plus, Save, Trash2, Eye } from "lucide-react";

const INTERVALS: { value: AdminPlan["interval"]; label: string }[] = [
  { value: "month", label: "per month" },
  { value: "year", label: "per year" },
  { value: "one_time", label: "one-time" },
  { value: "none", label: "no interval" },
];

interface FormState {
  name: string;
  tagline: string;
  description: string;
  tier: string;
  priceLabel: string;
  currency: string;
  interval: AdminPlan["interval"];
  features: string;
  badge: string;
  highlight: boolean;
  active: boolean;
  ctaLabel: string;
  checkoutUrl: string;
}

const BLANK: FormState = {
  name: "",
  tagline: "",
  description: "",
  tier: "go",
  priceLabel: "",
  currency: "",
  interval: "month",
  features: "",
  badge: "",
  highlight: false,
  active: true,
  ctaLabel: "",
  checkoutUrl: "",
};

function toForm(plan: AdminPlan): FormState {
  return {
    name: plan.name,
    tagline: plan.tagline,
    description: plan.description,
    tier: plan.tier,
    priceLabel: plan.priceLabel,
    currency: plan.currency ?? "",
    interval: plan.interval,
    features: plan.features.join("\n"),
    badge: plan.badge,
    highlight: plan.highlight,
    active: plan.active,
    ctaLabel: plan.ctaLabel,
    checkoutUrl: plan.checkoutUrl,
  };
}

function payload(form: FormState) {
  return {
    name: form.name.trim(),
    tagline: form.tagline.trim(),
    description: form.description.trim(),
    tier: form.tier,
    // A price is only ever what the administrator typed. Empty means "not priced
    // yet", which the storefront shows as coming soon rather than inventing one.
    priceLabel: form.priceLabel.trim(),
    currency: form.currency.trim() ? form.currency.trim().toUpperCase() : undefined,
    interval: form.interval,
    features: form.features.split("\n").map((line) => line.trim()).filter(Boolean),
    badge: form.badge.trim(),
    highlight: form.highlight,
    active: form.active,
    ctaLabel: form.ctaLabel.trim(),
    checkoutUrl: form.checkoutUrl.trim(),
  };
}

/**
 * The plan catalogue students see. Anything saved here appears on the landing
 * page and in the dashboard upgrade panel on the next request — no deploy.
 * Prices are entered by hand; `checkoutUrl` stays optional until a payment
 * gateway is connected.
 */
export default function AdminPlansPage() {
  const [plans, setPlans] = useState<AdminPlan[]>([]);
  const [tiers, setTiers] = useState<{ id: string; name: string; rank: number }[]>([]);
  const [form, setForm] = useState<FormState>(BLANK);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await adminPlansApi.list();
      setPlans(result.plans ?? []);
      setTiers(result.tiers ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load plans.");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function startEdit(plan: AdminPlan) {
    setEditing(plan.id);
    setForm(toForm(plan));
    setShowPreview(true);
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function reset() {
    setEditing(null);
    setForm(BLANK);
    setShowPreview(false);
  }

  async function save() {
    if (!form.name.trim()) { setError("A plan needs a name."); return; }
    setBusy(true);
    setError("");
    try {
      if (editing) {
        const updated = await adminPlansApi.update(editing, payload(form));
        setPlans((list) => list.map((plan) => (plan.id === editing ? updated : plan)));
        setNotice(`${updated.name} updated. Students see the change immediately.`);
      } else {
        const created = await adminPlansApi.create(payload(form));
        setPlans((list) => [...list, created]);
        setNotice(`${created.name} published. It is already on the landing page and in the dashboard upgrade panel.`);
      }
      reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That plan could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(plan: AdminPlan) {
    setBusy(true);
    try {
      const updated = await adminPlansApi.update(plan.id, { active: !plan.active });
      setPlans((list) => list.map((item) => (item.id === plan.id ? updated : item)));
      setNotice(updated.active ? `${updated.name} is live.` : `${updated.name} is hidden from students.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That plan could not be changed.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(plan: AdminPlan) {
    if (!window.confirm(`Delete ${plan.name}? Existing subscribers keep their tier; only the advert disappears.`)) return;
    setBusy(true);
    try {
      await adminPlansApi.remove(plan.id);
      setPlans((list) => list.filter((item) => item.id !== plan.id));
      setNotice(`${plan.name} deleted.`);
      if (editing === plan.id) reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That plan could not be deleted.");
    } finally {
      setBusy(false);
    }
  }

  async function move(plan: AdminPlan, direction: "up" | "down") {
    setBusy(true);
    try {
      await adminPlansApi.move(plan.id, direction);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The order could not be changed.");
    } finally {
      setBusy(false);
    }
  }

  const pricePreview = form.priceLabel.trim() || "Price not set";

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Plans</h1>
          <p className="mt-1 max-w-2xl text-sm text-white/60">
            Plans you publish here appear on the landing page and in the student dashboard upgrade panel straight away.
            Each plan points at an enforced tier, so what you advertise is exactly what the API grants.
          </p>
        </div>
        <button type="button" onClick={reset} className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-500">
          <Plus size={16} aria-hidden /> New plan
        </button>
      </div>

      {error && <p role="alert" className="mt-4 rounded-xl border border-red-900/60 bg-red-950/50 px-4 py-3 text-sm text-red-200">{error}</p>}
      {notice && (
        <p role="status" className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-900/60 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} className="text-xs font-semibold text-emerald-300 hover:underline">Dismiss</button>
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-white/50">{editing ? "Edit plan" : "Create a plan"}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-white/70">
                Plan name
                <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Go" className="mt-1 w-full rounded-lg border border-white/15 bg-ink-950 px-3 py-2 text-sm text-white placeholder:text-white/30" />
              </label>
              <label className="text-xs font-semibold text-white/70">
                Enforced tier
                <select value={form.tier} onChange={(event) => setForm({ ...form, tier: event.target.value })} className="mt-1 w-full rounded-lg border border-white/15 bg-ink-950 px-3 py-2 text-sm text-white">
                  {(tiers.length ? tiers : [{ id: "free", name: "Free", rank: 0 }, { id: "go", name: "Go", rank: 1 }, { id: "pro", name: "Pro", rank: 2 }, { id: "plus", name: "Plus", rank: 3 }]).map((tier) => (
                    <option key={tier.id} value={tier.id}>{tier.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-white/70 sm:col-span-2">
                Tagline
                <input value={form.tagline} onChange={(event) => setForm({ ...form, tagline: event.target.value })} placeholder="Everything in Free, with 150 tutor messages a day" className="mt-1 w-full rounded-lg border border-white/15 bg-ink-950 px-3 py-2 text-sm text-white placeholder:text-white/30" />
              </label>
              <label className="text-xs font-semibold text-white/70 sm:col-span-2">
                Description (optional)
                <textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} rows={2} className="mt-1 w-full rounded-lg border border-white/15 bg-ink-950 px-3 py-2 text-sm text-white" />
              </label>
              <label className="text-xs font-semibold text-white/70">
                Price shown to students
                <input value={form.priceLabel} onChange={(event) => setForm({ ...form, priceLabel: event.target.value })} placeholder="₦2,500" className="mt-1 w-full rounded-lg border border-white/15 bg-ink-950 px-3 py-2 text-sm text-white placeholder:text-white/30" />
                <span className="mt-1 block text-[11px] font-normal text-white/40">Shown exactly as typed. Leave empty until you know the price — nothing is invented.</span>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-white/70">
                  Currency
                  <input value={form.currency} onChange={(event) => setForm({ ...form, currency: event.target.value })} placeholder="NGN" maxLength={3} className="mt-1 w-full rounded-lg border border-white/15 bg-ink-950 px-3 py-2 text-sm uppercase text-white placeholder:text-white/30" />
                </label>
                <label className="text-xs font-semibold text-white/70">
                  Billing
                  <select value={form.interval} onChange={(event) => setForm({ ...form, interval: event.target.value as AdminPlan["interval"] })} className="mt-1 w-full rounded-lg border border-white/15 bg-ink-950 px-3 py-2 text-sm text-white">
                    {INTERVALS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
              </div>
              <label className="text-xs font-semibold text-white/70 sm:col-span-2">
                Features (one per line)
                <textarea value={form.features} onChange={(event) => setForm({ ...form, features: event.target.value })} rows={5} placeholder={"150 AI tutor messages a day\n40 visual lessons a day\nChoose your AI model"} className="mt-1 w-full rounded-lg border border-white/15 bg-ink-950 px-3 py-2 font-mono text-xs text-white placeholder:text-white/30" />
              </label>
              <label className="text-xs font-semibold text-white/70">
                Badge (optional)
                <input value={form.badge} onChange={(event) => setForm({ ...form, badge: event.target.value })} placeholder="Most popular" className="mt-1 w-full rounded-lg border border-white/15 bg-ink-950 px-3 py-2 text-sm text-white placeholder:text-white/30" />
              </label>
              <label className="text-xs font-semibold text-white/70">
                Button label (optional)
                <input value={form.ctaLabel} onChange={(event) => setForm({ ...form, ctaLabel: event.target.value })} placeholder="Choose Go" className="mt-1 w-full rounded-lg border border-white/15 bg-ink-950 px-3 py-2 text-sm text-white placeholder:text-white/30" />
              </label>
              <label className="text-xs font-semibold text-white/70 sm:col-span-2">
                Checkout URL (optional — add when your gateway is live)
                <input value={form.checkoutUrl} onChange={(event) => setForm({ ...form, checkoutUrl: event.target.value })} placeholder="https://pay.example.com/checkout?plan=go" className="mt-1 w-full rounded-lg border border-white/15 bg-ink-950 px-3 py-2 text-sm text-white placeholder:text-white/30" />
                <span className="mt-1 block text-[11px] font-normal text-white/40">Empty means students see “Payments coming soon” — the plan is still advertised.</span>
              </label>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-white/70">
                <input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} className="h-4 w-4 rounded border-white/30 bg-ink-950" />
                Live for students
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-white/70">
                <input type="checkbox" checked={form.highlight} onChange={(event) => setForm({ ...form, highlight: event.target.checked })} className="h-4 w-4 rounded border-white/30 bg-ink-950" />
                Highlight this card
              </label>
              <button type="button" onClick={() => setShowPreview((value) => !value)} className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-white/70 hover:text-white">
                <Eye size={13} aria-hidden /> {showPreview ? "Hide preview" : "Preview"}
              </button>
              <div className="ml-auto flex gap-2">
                {editing && <button type="button" onClick={reset} className="rounded-full border border-white/20 px-3 py-1.5 text-xs text-white/70">Cancel</button>}
                <button type="button" onClick={() => void save()} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                  <Save size={13} aria-hidden /> {editing ? "Save changes" : "Publish plan"}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {plans.length === 0 && <p className="rounded-2xl border border-white/10 px-4 py-8 text-center text-sm text-white/50">No plans yet. Create one above — the first four tier defaults seed automatically.</p>}
            {plans.map((plan, index) => (
              <div key={plan.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-white">
                    {plan.name}
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white/60">{plan.tierName} tier</span>
                    {plan.badge && <span className="rounded-full bg-brand-600/25 px-2 py-0.5 text-[10px] font-bold text-brand-200">{plan.badge}</span>}
                    {!plan.active && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">hidden</span>}
                  </p>
                  <p className="truncate text-xs text-white/45">
                    {plan.tagline || "No tagline"} · {plan.priceLabel || "price not set"} {plan.intervalLabel}
                    {plan.checkoutEnabled ? " · checkout connected" : " · payments pending"}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => void move(plan, "up")} disabled={busy || index === 0} aria-label={`Move ${plan.name} up`} className="rounded-full border border-white/15 p-1.5 text-white/60 disabled:opacity-30"><ArrowUp size={13} /></button>
                  <button type="button" onClick={() => void move(plan, "down")} disabled={busy || index === plans.length - 1} aria-label={`Move ${plan.name} down`} className="rounded-full border border-white/15 p-1.5 text-white/60 disabled:opacity-30"><ArrowDown size={13} /></button>
                  <button type="button" onClick={() => void toggleActive(plan)} disabled={busy} className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold text-white/70">{plan.active ? "Hide" : "Publish"}</button>
                  <button type="button" onClick={() => startEdit(plan)} className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold text-white/70">Edit</button>
                  <button type="button" onClick={() => void remove(plan)} disabled={busy} aria-label={`Delete ${plan.name}`} className="rounded-full border border-red-500/40 p-1.5 text-red-300"><Trash2 size={13} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <aside className="space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/35">Student preview</p>
          <div className={`rounded-2xl border p-5 ${form.highlight ? "border-brand-500/60 bg-brand-600/10" : "border-white/10 bg-white/[0.02]"}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-white">{form.name || "Plan name"}</h3>
              {form.badge && <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-white">{form.badge}</span>}
            </div>
            <p className="mt-1 text-xs text-white/50">{form.tagline || "Tagline appears here"}</p>
            <p className="mt-4 text-2xl font-extrabold text-white">{pricePreview}</p>
            <p className="text-[11px] text-white/45">{INTERVALS.find((option) => option.value === form.interval)?.label}</p>
            <ul className="mt-4 space-y-1.5 text-xs text-white/70">
              {(form.features.split("\n").map((line) => line.trim()).filter(Boolean).length
                ? form.features.split("\n").map((line) => line.trim()).filter(Boolean)
                : ["Features you type will appear here"]
              ).map((feature) => (
                <li key={feature} className="flex gap-2"><span className="text-emerald-400">✓</span><span>{feature}</span></li>
              ))}
            </ul>
            <div className={`mt-5 rounded-full px-4 py-2 text-center text-xs font-semibold ${form.checkoutUrl ? "bg-brand-600 text-white" : "border border-white/20 text-white/50"}`}>
              {form.checkoutUrl ? (form.ctaLabel || "Choose plan") : "Payments coming soon"}
            </div>
            {!form.active && <p className="mt-2 text-center text-[10px] font-bold uppercase tracking-wide text-amber-300">Hidden from students</p>}
          </div>
          <p className="text-[11px] leading-relaxed text-white/40">
            Limits come from the {tiers.find((tier) => tier.id === form.tier)?.name ?? form.tier} tier, so a plan can never
            promise more than the API enforces. Add a checkout URL once your gateway and webhook are ready.
          </p>
        </aside>
      </div>
    </AdminShell>
  );
}

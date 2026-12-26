"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { fetchPlans, type PlanCard } from "@/lib/plans";

/**
 * The storefront card grid. Shared by the landing page, /pricing and the
 * dashboard upgrade panel so a plan an administrator adds can never look
 * different in the three places.
 *
 * A plan without a price shows "Payments coming soon" instead of a number the
 * application invented, and a plan with a checkout URL links straight to it.
 */
export function PlanCards({
  currentTier,
  compact = false,
  heading,
  subheading,
}: {
  currentTier?: string;
  compact?: boolean;
  heading?: string;
  subheading?: string;
}) {
  const [plans, setPlans] = useState<PlanCard[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    fetchPlans()
      .then((result) => { if (live) setPlans(result); })
      .catch(() => { if (live) setError("Plans could not be loaded right now. Please refresh in a moment."); });
    return () => { live = false; };
  }, []);

  if (error) {
    return <p role="alert" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">{error}</p>;
  }

  if (!plans) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Loading plans">
        {[0, 1, 2, 3].map((key) => <div key={key} className="h-64 animate-pulse rounded-2xl border border-mist-200 bg-mist-100 dark:border-ink-700 dark:bg-ink-800" />)}
      </div>
    );
  }

  if (plans.length === 0) {
    return <p className="rounded-xl bg-mist-100 px-4 py-3 text-sm text-ink-700 dark:bg-ink-800 dark:text-mist-200">No plans are published yet. Check back soon.</p>;
  }

  return (
    <div>
      {(heading || subheading) && (
        <div className="mb-5">
          {heading && <h2 className="text-xl font-extrabold sm:text-2xl">{heading}</h2>}
          {subheading && <p className="mt-1 max-w-2xl text-sm text-ink-700/75 dark:text-mist-200">{subheading}</p>}
        </div>
      )}
      <div className={`grid gap-4 ${compact ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
        {plans.map((plan) => {
          const isCurrent = currentTier === plan.tier;
          return (
            <article
              key={plan.id}
              className={`relative flex flex-col rounded-2xl border p-5 transition ${
                plan.highlight
                  ? "border-brand-400 bg-gradient-to-b from-brand-50 to-white shadow-soft dark:border-brand-700 dark:from-brand-950/50 dark:to-ink-900"
                  : "border-mist-200 bg-white dark:border-ink-700 dark:bg-ink-900"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-lg font-extrabold">{plan.name}</h3>
                {plan.badge && (
                  <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">{plan.badge}</span>
                )}
              </div>
              <p className="mt-1 min-h-[2.5rem] text-xs text-ink-700/70 dark:text-mist-200">{plan.tagline}</p>
              <p className="mt-3 text-2xl font-extrabold">
                {plan.priceLabel || <span className="text-base font-semibold text-ink-700/60 dark:text-mist-200">Price to be announced</span>}
              </p>
              <p className="text-[11px] text-ink-700/55 dark:text-mist-200/70">{plan.intervalLabel}</p>
              <ul className="mt-4 flex-1 space-y-1.5 text-xs">
                {plan.features.slice(0, compact ? 4 : 7).map((feature) => (
                  <li key={feature} className="flex gap-2">
                    <Check size={13} className="mt-0.5 shrink-0 text-emerald-500" aria-hidden />
                    <span className="text-ink-700/85 dark:text-mist-200">{feature}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-5">
                {isCurrent ? (
                  <span className="block rounded-full border border-emerald-300 bg-emerald-50 px-4 py-2 text-center text-xs font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                    Your current plan
                  </span>
                ) : plan.checkoutEnabled ? (
                  <a
                    href={plan.checkoutUrl}
                    className="block rounded-full bg-brand-600 px-4 py-2 text-center text-xs font-semibold text-white transition hover:bg-brand-500"
                  >
                    {plan.ctaLabel}
                  </a>
                ) : (
                  <Link
                    href="/contact"
                    className="block rounded-full border border-mist-300 px-4 py-2 text-center text-xs font-semibold text-ink-700 transition hover:border-brand-400 hover:text-brand-700 dark:border-ink-600 dark:text-mist-200"
                  >
                    {plan.tier === "free" ? (plan.ctaLabel || "Start free") : "Payments coming soon"}
                  </Link>
                )}
              </div>
              {plan.highlight && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-accent-500 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                  Recommended
                </span>
              )}
            </article>
          );
        })}
      </div>
      <p className="mt-4 flex items-center gap-1.5 text-[11px] text-ink-700/55 dark:text-mist-200/70">
        <Sparkles size={12} aria-hidden /> Diagrams, charts, maths and animations are included on every plan, including Free.
      </p>
    </div>
  );
}

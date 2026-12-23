import { StaticPage, Prose } from "@/components/StaticPage";
import { Card } from "@/components/ui";
import { HOW_IT_WORKS } from "@/lib/content";
export default function HowItWorksPage() {
  return (
    <StaticPage eyebrow="How it works" title="From sign-up to your first streak" intro="No complicated setup. Create an account, personalise it, and learn at your own pace.">
      <div className="grid gap-4 md:grid-cols-2">{HOW_IT_WORKS.map((s) => <Card key={s.step}><p className="text-3xl font-extrabold text-brand-600 dark:text-brand-300">{s.step}</p><h3 className="mt-2 font-bold">{s.title}</h3><p className="mt-1 text-sm text-ink-700/80 dark:text-mist-200">{s.body}</p></Card>)}</div>
      <Prose title="Age-appropriate onboarding"><p>Onboarding asks only what helps us recommend learning: username, display name, country, preferred language, level, subjects and goals. Younger students can keep their country hidden and their profile private.</p></Prose>
    </StaticPage>
  );
}

import { StaticPage } from "@/components/StaticPage";
import { Card } from "@/components/ui";
import { CATEGORIES } from "@/lib/content";
export default function CategoriesPage() {
  return (
    <StaticPage eyebrow="Categories" title="Learning categories" intro="Structured paths by subject and level. Course content is seeded into the catalogue as the platform grows.">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{CATEGORIES.map((c) => (
        <Card key={c.slug}><p className="text-3xl">{c.icon}</p><h3 className="mt-2 font-bold">{c.title}</h3><p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">{c.blurb}</p><p className="mt-3 text-xs font-semibold text-brand-600 dark:text-brand-300">{c.lessons}</p></Card>
      ))}</div>
    </StaticPage>
  );
}

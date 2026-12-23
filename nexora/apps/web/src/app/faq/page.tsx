import { StaticPage } from "@/components/StaticPage";
import { Card } from "@/components/ui";
import { FAQS } from "@/lib/content";
export default function FaqPage() {
  return (
    <StaticPage eyebrow="FAQ" title="Frequently asked questions" intro="Answers to the questions students and parents ask most.">
      <div className="space-y-3">{FAQS.map((f) => (
        <Card key={f.q}><h3 className="font-bold">{f.q}</h3><p className="mt-2 text-sm leading-relaxed text-ink-700/85 dark:text-mist-200">{f.a}</p></Card>
      ))}</div>
    </StaticPage>
  );
}

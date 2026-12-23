import { StaticPage, Prose } from "@/components/StaticPage";
import { Card } from "@/components/ui";
import { FEATURES } from "@/lib/content";
export default function FeaturesPage() {
  return (
    <StaticPage eyebrow="Features" title="Everything a modern student needs" intro="One platform for learning, assessment, competition and community — with a native-app feel in the browser.">
      <div className="grid gap-4 sm:grid-cols-2">{FEATURES.map((f) => <Card key={f.title}><h3 className="font-bold">{f.title}</h3><p className="mt-2 text-sm leading-relaxed text-ink-700/80 dark:text-mist-200">{f.body}</p></Card>)}</div>
      <Prose title="Coming in later prompts"><p>Voice-to-voice AI tutoring, live international chat, private study groups, full tournament brackets, rewards and admin tooling are planned and will be released only after review.</p></Prose>
    </StaticPage>
  );
}

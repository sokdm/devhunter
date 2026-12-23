import { StaticPage, Prose } from "@/components/StaticPage";
import { Badge, Card } from "@/components/ui";
export default function CompetitionsPage() {
  return (
    <StaticPage eyebrow="Competitions" title="Compete internationally, fairly" intro="Subject tournaments with published rules and start times. Winners are announced only after a competition closes.">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card><div className="flex items-center justify-between"><h3 className="font-bold">Nexora Mathematics Sprint</h3><Badge tone="amber">Upcoming</Badge></div><p className="mt-2 text-sm text-ink-700/80 dark:text-mist-200">Timed mathematics quiz · Global leaderboard · Secondary &amp; high school.</p></Card>
        <Card><div className="flex items-center justify-between"><h3 className="font-bold">First Code Challenge</h3><Badge tone="amber">Upcoming</Badge></div><p className="mt-2 text-sm text-ink-700/80 dark:text-mist-200">Beginner problem-solving · Solo &amp; team formats.</p></Card>
      </div>
      <Prose title="How competitions work"><ul className="list-disc space-y-2 pl-5"><li>Each competition publishes its subject, format, start and end times before it opens.</li><li>Scores come only from attempts recorded during the competition window.</li><li>Leaderboards are recomputed from stored results — never edited by hand.</li><li>Moderators can review flagged attempts under the community guidelines.</li></ul></Prose>
      <Prose title="No invented results"><p>Nexora does not display fabricated winners, scores or testimonials. Until a competition runs, its card simply says “Upcoming”.</p></Prose>
    </StaticPage>
  );
}

import { StaticPage, Prose } from "@/components/StaticPage";
import { Card } from "@/components/ui";
export default function CommunityOverviewPage() {
  return (
    <StaticPage eyebrow="Community" title="Students learning together, worldwide" intro="Friends, study groups and public chat — designed for encouragement, not noise.">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><h3 className="font-bold">Public international chat</h3><p className="mt-2 text-sm text-ink-700/80 dark:text-mist-200">Channel-based chat across time zones. Arrives with the realtime release.</p></Card>
        <Card><h3 className="font-bold">Private study groups</h3><p className="mt-2 text-sm text-ink-700/80 dark:text-mist-200">Small groups with moderators, shared goals and group leaderboards.</p></Card>
        <Card><h3 className="font-bold">Friends &amp; profiles</h3><p className="mt-2 text-sm text-ink-700/80 dark:text-mist-200">Follow learners, see their progress and celebrate milestones together.</p></Card>
      </div>
      <Prose title="Safety first"><p>Community moderators enforce the guidelines, profiles are privacy-controlled, and younger students get extra protections. Chat features are deliberately not enabled until moderation tooling ships.</p></Prose>
    </StaticPage>
  );
}

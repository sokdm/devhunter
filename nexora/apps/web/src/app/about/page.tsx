import { StaticPage, Prose } from "@/components/StaticPage";
export default function AboutPage() {
  return (
    <StaticPage eyebrow="About" title="Nexora exists so no student learns alone" intro="We are building a global learning, competition and student community platform — for every country, every level, every device.">
      <Prose title="Our mission"><p>Nexora brings interactive lessons, AI tutoring, quizzes, international competitions and real student communities into one accessible platform.</p><p>We believe motivation comes from progress, people and fair competition — not from being left behind by expensive textbooks or disconnected courses.</p></Prose>
      <Prose title="What we believe"><ul className="list-disc space-y-2 pl-5"><li>Learning should be free at its core.</li><li>Competition should be transparent — real results only.</li><li>Younger students deserve age-appropriate privacy and safety.</li><li>Technology should adapt to the learner, never the other way round.</li></ul></Prose>
      <Prose title="Where we are"><p>This is Prompt 1 of the Nexora build: foundation, design system, authentication, dashboard and PWA. AI tutoring, voice chat, live competitions and communities arrive in subsequent, reviewed releases.</p></Prose>
    </StaticPage>
  );
}

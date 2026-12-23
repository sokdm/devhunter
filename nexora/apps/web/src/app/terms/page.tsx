import { StaticPage, Prose } from "@/components/StaticPage";
export default function TermsPage() {
  return (
    <StaticPage eyebrow="Terms" title="Terms of service" intro="Last updated: 23 December 2026. Plain-language terms for using Nexora.">
      <Prose title="Your account"><p>You are responsible for keeping your password secret. One account per person. Accounts may be suspended for cheating, harassment or abuse of other students.</p></Prose>
      <Prose title="Fair play"><p>Quizzes and competitions must be completed by you. Using another person, AI or external help to produce assessed answers, or manipulating scores, is prohibited and may void results.</p></Prose>
      <Prose title="Content"><p>Be kind. Do not post harmful, harassing or inappropriate content. Moderators may remove content and restrict accounts under the community guidelines.</p></Prose>
      <Prose title="Service"><p>Nexora is provided “as is” during its early releases. Features described as upcoming are not yet available. The PWA install is a convenience — Nexora is not an App Store / Play Store application.</p></Prose>
    </StaticPage>
  );
}

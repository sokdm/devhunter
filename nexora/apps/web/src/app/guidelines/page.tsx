import { StaticPage, Prose } from "@/components/StaticPage";
export default function GuidelinesPage() {
  return (
    <StaticPage eyebrow="Community" title="Community guidelines" intro="How we keep Nexora a place where students help each other learn.">
      <Prose title="Be kind and respectful"><p>No harassment, bullying, hate speech or discrimination. Disagree about ideas, never about people.</p></Prose>
      <Prose title="Help, don’t do the work"><p>Explain, hint and encourage. Posting complete answers to assessed quizzes or exams undermines fair competition.</p></Prose>
      <Prose title="Keep it appropriate"><p>No sexual, violent or extremist content. No spam, scams, self-promotion or solicitation.</p></Prose>
      <Prose title="Protect privacy"><p>Do not share other students’ private information. Respect profile visibility choices.</p></Prose>
      <Prose title="Enforcement"><p>Moderators may warn, remove content, mute or suspend accounts. Serious or repeated violations lead to permanent removal. Report concerns via Contact.</p></Prose>
    </StaticPage>
  );
}

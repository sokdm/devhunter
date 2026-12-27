import { StaticPage, Prose } from "@/components/StaticPage";
export default function PrivacyPage() {
  return (
    <StaticPage eyebrow="Privacy" title="Privacy policy" intro="Last updated: 23 December 2026. This policy explains what Nexora collects and why.">
      <Prose title="What we collect"><p>Account details you provide at registration (username, display name, email, country, preferred language, level, interests, goals), learning activity (lessons, quizzes, XP, streaks), and technical data needed to run the service securely.</p></Prose>
      <Prose title="Younger students"><p>We ask only for information needed to personalise learning. Students can hide their country, limit profile visibility, and parents/guardians should supervise accounts for younger children. We do not sell personal data.</p></Prose>
      <Prose title="Cookies &amp; security"><p>We use secure session cookies to keep you signed in. Passwords are protected, and uploaded media is stored securely. AI learning tools are designed to protect your account and activity.</p></Prose>
      <Prose title="Your rights"><p>Contact us to access, correct or delete your account data. You can change visibility at any time in Profile → Privacy.</p></Prose>
    </StaticPage>
  );
}

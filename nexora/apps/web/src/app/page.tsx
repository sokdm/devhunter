import Link from "next/link";
import { ArrowRight, Bot, CheckCircle2, ChevronRight, Flame, Globe2, Mic, PlayCircle, Sparkles, Trophy, Users, Zap } from "lucide-react";
import { PublicHeader, Footer } from "@/components/layout";
import { Badge, Button, Card, ProgressBar, SectionHeading } from "@/components/ui";
import { CountUp, FloatingCard, Marquee, Reveal } from "@/components/Animated";
import { CATEGORIES, FEATURES, HOW_IT_WORKS } from "@/lib/content";
import { PlanCards } from "@/components/plans/PlanCards";

const COUNTRIES = [
  "🇳🇬 Nigeria", "🇰🇪 Kenya", "🇬🇭 Ghana", "🇿🇦 South Africa", "🇮🇳 India", "🇵🇭 Philippines",
  "🇧🇷 Brazil", "🇲🇽 Mexico", "🇬🇧 United Kingdom", "🇺🇸 United States", "🇯🇵 Japan",
  "🇦🇺 Australia", "🇨🇦 Canada", "🇫🇷 France", "🇩🇪 Germany", "🇳🇱 Netherlands",
];

const SHOWCASE = [
  {
    img: "/images/hero-students.jpg", alt: "Diverse international students studying together in a library",
    eyebrow: "One global classroom", title: "Learn with students in 40+ countries",
    body: "Nexora is not built for one country or one exam board. Lessons, competitions and communities span Africa, Asia, Europe, the Americas and beyond — in one shared, fair leaderboard.",
    points: ["WAEC · NECO · JAMB · SAT preparation", "English first, more languages coming", "Works on phones, tablets and desktops"],
  },
  {
    img: "/images/mobile-learning.jpg", alt: "Student learning on a smartphone",
    eyebrow: "Mobile first", title: "Your classroom fits in your pocket",
    body: "Start a lesson on the bus, finish it at home. Nexora is an installable web app that adapts to any screen, works offline, and keeps your streak alive wherever you are.",
    points: ["Installable — add to home screen", "Offline lessons for patchy connections", "Large touch targets, thumb-friendly"],
  },
  {
    img: "/images/science-lab.jpg", alt: "Student conducting a science experiment",
    eyebrow: "Real learning", title: "Interactive lessons, not PDFs",
    body: "Step-by-step explanations, diagrams, exercises and quizzes in every lesson — with an AI tutor that explains ideas instead of handing out answers.",
    points: ["Text, image, video, audio & diagram blocks", "Instant practice feedback", "Adaptive revision recommendations"],
  },
  {
    img: "/images/coding-students.jpg", alt: "Students learning to code together",
    eyebrow: "From school to career", title: "Programming, business & life skills",
    body: "Beyond academic subjects: programming, technology, business, entrepreneurship and professional skills — with the same XP, streaks and competitions.",
    points: ["Programming & technology paths", "Business & entrepreneurship", "Professional and practical skills"],
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen overflow-x-clip">
      <PublicHeader />
      <main>
        {/* ── HERO ─────────────────────────────────────────────── */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute -top-32 left-1/2 h-96 w-[36rem] -translate-x-1/2 rounded-full bg-brand-500/25 blur-3xl animate-drift dark:bg-brand-600/20" />
          <div aria-hidden className="pointer-events-none absolute right-[-6rem] top-40 h-72 w-72 rounded-full bg-accent-500/20 blur-3xl animate-floatSlow" />
          <div className="relative mx-auto max-w-7xl px-4 pb-12 pt-10 sm:px-6 sm:pb-20 sm:pt-16">
            <div className="mx-auto max-w-3xl text-center">
              <Reveal>
                <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-700 ring-1 ring-brand-200 dark:bg-brand-900/50 dark:text-brand-200">
                  <Sparkles size={15} className="text-accent-500" /> New · The global student community is open
                </span>
              </Reveal>
              <Reveal delay={90}>
                <h1 className="mt-6 font-display text-[2.75rem] font-extrabold leading-[1.02] tracking-tight text-ink-900 dark:text-white sm:text-6xl lg:text-7xl">
                  Learn together.
                  <span className="block bg-gradient-to-r from-brand-500 via-violet-500 to-accent-500 bg-clip-text text-transparent">Compete globally.</span>
                </h1>
              </Reveal>
              <Reveal delay={180}>
                <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-ink-700/85 dark:text-mist-200 sm:text-lg">
                  Interactive lessons, an AI tutor, quizzes, international competitions and a worldwide student community — built for every country, every level, and every device.
                </p>
              </Reveal>
              <Reveal delay={260}>
                <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
                  <Button href="/register" className="px-7 py-3.5 text-base shadow-glow">Start learning free <ArrowRight size={18} /></Button>
                  <Button href="/how-it-works" variant="secondary" className="px-7 py-3.5 text-base"><PlayCircle size={18} /> See how it works</Button>
                </div>
                <p className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm text-ink-700/75 dark:text-mist-200">
                  <span className="flex items-center gap-1.5"><CheckCircle2 size={15} className="text-emerald-500" /> Free core learning</span>
                  <span className="flex items-center gap-1.5"><CheckCircle2 size={15} className="text-emerald-500" /> No card required</span>
                  <span className="flex items-center gap-1.5"><CheckCircle2 size={15} className="text-emerald-500" /> Installable app</span>
                </p>
              </Reveal>
            </div>

            {/* Hero image + floating cards */}
            <Reveal delay={320} className="relative mt-10 sm:mt-14">
              <div className="relative overflow-hidden rounded-xl3 shadow-lift ring-1 ring-black/10 dark:ring-white/10">
                <img src="/images/hero-students.jpg" alt="Diverse international students laughing and studying together in a bright library" className="aspect-[4/3] w-full object-cover sm:aspect-[16/8]" loading="eager" />
                <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink-950/55 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3 text-white sm:bottom-6 sm:left-6 sm:right-6">
                  <p className="flex items-center gap-2 text-sm font-semibold sm:text-base"><Globe2 size={18} /> One platform · every continent</p>
                  <span className="hidden items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur sm:inline-flex"><span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulseGlow" /> Live worldwide</span>
                </div>
              </div>
              <FloatingCard className="absolute -top-4 left-3 px-4 py-3 sm:-left-4 sm:top-10" style={{ animationDelay: "0.6s" }}>
                <p className="flex items-center gap-2 text-sm font-bold"><Flame className="text-accent-500" size={17} /> 12-day streak</p>
                <p className="text-xs text-ink-700/70 dark:text-mist-200">Keep it alive today</p>
              </FloatingCard>
              <FloatingCard className="absolute -top-4 right-3 px-4 py-3 sm:-right-4 sm:top-16" style={{ animationDelay: "1.2s" }}>
                <p className="flex items-center gap-2 text-sm font-bold"><Zap className="text-brand-500" size={17} /> +1,240 XP</p>
                <p className="text-xs text-ink-700/70 dark:text-mist-200">Level 5 · Champion</p>
              </FloatingCard>
              <FloatingCard className="absolute -bottom-5 left-3 hidden px-4 py-3 sm:block lg:-left-8" style={{ animationDelay: "1.8s" }}>
                <p className="flex items-center gap-2 text-sm font-bold"><Trophy className="text-amber-500" size={17} /> Weekly rank #24</p>
                <p className="text-xs text-ink-700/70 dark:text-mist-200">Global leaderboard</p>
              </FloatingCard>
            </Reveal>

            {/* Animated stats */}
            <div className="mx-auto mt-14 grid max-w-3xl grid-cols-2 gap-3 sm:mt-16 sm:gap-4 lg:grid-cols-4">
              {[
                { value: 40, suffix: "+", label: "Countries" },
                { value: 12, suffix: "+", label: "Subject categories" },
                { value: 120, suffix: "+", label: "Lesson types & formats" },
                { value: 24, suffix: "/7", label: "AI tutor availability" },
              ].map((s, i) => (
                <Reveal key={s.label} delay={i * 90}>
                  <div className="rounded-xl2 border border-mist-200 bg-white px-4 py-5 text-center shadow-soft dark:border-ink-700 dark:bg-ink-900">
                    <p className="text-2xl font-extrabold text-brand-600 dark:text-brand-300 sm:text-3xl"><CountUp to={s.value} suffix={s.suffix} /></p>
                    <p className="mt-1 text-xs font-medium text-ink-700/70 dark:text-mist-200">{s.label}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ── COUNTRY MARQUEE ──────────────────────────────────── */}
        <section className="border-y border-mist-200 bg-white py-5 dark:border-ink-700 dark:bg-ink-900" aria-label="Countries">
          <p className="mb-3 text-center text-xs font-bold uppercase tracking-widest text-ink-700/60 dark:text-mist-200">Students learning in</p>
          <Marquee items={COUNTRIES} className="bg-mist-50 text-ink-800 ring-mist-200 dark:bg-ink-800 dark:text-white dark:ring-ink-700" />
        </section>

        {/* ── SHOWCASE ─────────────────────────────────────────── */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
          <SectionHeading eyebrow="Why Nexora" title="More than a course catalogue" body="A complete learning ecosystem: lessons that teach, competitions that motivate, and people who keep you going — anywhere on Earth." />
          <div className="mt-12 space-y-10 sm:mt-16 sm:space-y-16">
            {SHOWCASE.map((item, i) => (
              <Reveal key={item.title} delay={80}>
                <article className={`grid items-center gap-6 sm:gap-10 lg:grid-cols-2 ${i % 2 ? "lg:[direction:rtl]" : ""}`}>
                  <div className="[direction:ltr] relative overflow-hidden rounded-xl3 shadow-lift ring-1 ring-black/10 dark:ring-white/10">
                    <img src={item.img} alt={item.alt} className="aspect-[4/3] w-full object-cover transition-transform duration-700 hover:scale-105" loading="lazy" />
                    <span className="absolute left-4 top-4 rounded-full bg-ink-950/70 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">{item.eyebrow}</span>
                  </div>
                  <div className="[direction:ltr]">
                    <h3 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{item.title}</h3>
                    <p className="mt-3 leading-relaxed text-ink-700/85 dark:text-mist-200">{item.body}</p>
                    <ul className="mt-5 space-y-2.5">
                      {item.points.map((p) => <li key={p} className="flex items-center gap-2.5 text-sm font-medium"><CheckCircle2 size={17} className="shrink-0 text-emerald-500" /> {p}</li>)}
                    </ul>
                    <Link href="/register" className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 hover:underline dark:text-brand-300">Start free <ArrowRight size={15} /></Link>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ── FEATURES ─────────────────────────────────────────── */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-20">
          <SectionHeading eyebrow="Features" title="Everything a modern student needs" body="One platform for learning, assessment, competition and community — with a native-app feel in the browser." />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.slice(0, 8).map((f, i) => (
              <Reveal key={f.title} delay={(i % 4) * 80}>
                <Card className="h-full transition duration-300 hover:-translate-y-1.5 hover:shadow-lift">
                  <h3 className="font-bold">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-700/80 dark:text-mist-200">{f.body}</p>
                </Card>
              </Reveal>
            ))}
          </div>
          <div className="mt-8 text-center"><Button href="/features" variant="secondary">Explore all features <ArrowRight size={16} /></Button></div>
        </section>

        {/* ── AI TUTOR SPLIT ───────────────────────────────────── */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-20">
          <Reveal>
            <div className="overflow-hidden rounded-xl3 bg-gradient-to-br from-ink-950 via-brand-900 to-violet-800 p-6 text-white shadow-lift sm:p-10 lg:p-12">
              <div className="grid items-center gap-8 lg:grid-cols-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-brand-200">AI tutor · Text &amp; voice</p>
                  <h2 className="mt-3 text-3xl font-extrabold sm:text-4xl">Stuck at 2 a.m.? Your tutor is awake.</h2>
                  <p className="mt-3 leading-relaxed text-white/85">Ask anything — in text or by voice. The tutor explains step by step, adapts the difficulty, and asks follow-up questions. It never just hands out answers.</p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Button href="/tutor" variant="accent" className="px-6 py-3">Try the AI tutor <ArrowRight size={16} /></Button>
                    <Button href="/tutor" variant="secondary" className="bg-white/10 px-6 py-3 text-white ring-1 ring-white/30 hover:bg-white/20"><Mic size={16} /> Voice mode</Button>
                  </div>
                  <div className="mt-6 grid grid-cols-3 gap-3 text-center">
                    {[["6", "Tutor modes"], ["3", "Difficulty levels"], ["100%", "Backend-secured"]].map(([v, l]) => (
                      <div key={l} className="rounded-xl bg-white/10 px-3 py-3 ring-1 ring-white/15"><p className="font-extrabold">{v}</p><p className="text-[11px] text-white/75">{l}</p></div>
                    ))}
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="animate-fadeUp rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur">
                    <p className="flex items-center gap-2 text-sm font-bold"><Users size={15} /> You</p>
                    <p className="mt-1 text-sm text-white/90">I don&apos;t get why x + 5 = 12 means x = 7…</p>
                  </div>
                  <div className="animate-fadeUp rounded-2xl bg-white p-4 text-ink-900 shadow-lift" style={{ animationDelay: "150ms" }}>
                    <p className="flex items-center gap-2 text-sm font-bold"><Bot size={15} className="text-brand-600" /> Nexora Tutor</p>
                    <p className="mt-1 text-sm leading-relaxed">Think of it as a balance. The 5 is <em>added</em> to x — so to uncover x, we remove 5 from both sides: 12 − 5 = 7. Shall we try one together?</p>
                  </div>
                  <div className="animate-fadeUp rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur" style={{ animationDelay: "300ms" }}>
                    <p className="flex items-center gap-2 text-sm font-bold"><Sparkles size={15} className="text-accent-400" /> Next step</p>
                    <p className="mt-1 text-sm text-white/90">Try: solve y − 3 = 9. Hint: undo the subtraction first.</p>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* ── CATEGORIES ───────────────────────────────────────── */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-20">
          <SectionHeading eyebrow="Categories" title="Find your subject" body="From mathematics to robotics — every path is structured, leveled and built for progress." />
          <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {CATEGORIES.slice(0, 8).map((c, i) => (
              <Reveal key={c.slug} delay={(i % 4) * 80}>
                <Link href="/categories" className="block h-full">
                  <Card className="h-full transition duration-300 hover:-translate-y-1.5 hover:shadow-lift">
                    <p className="text-3xl" aria-hidden>{c.icon}</p>
                    <h3 className="mt-2 font-bold">{c.title}</h3>
                    <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">{c.blurb}</p>
                    <p className="mt-3 flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-300">{c.lessons} <ChevronRight size={13} /></p>
                  </Card>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ── HOW IT WORKS ──────────────────────────────────────── */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-20">
          <SectionHeading eyebrow="How it works" title="Four steps to your first win" />
          <div className="relative mt-10 grid gap-4 sm:grid-cols-2 md:grid-cols-4">
            <div aria-hidden className="absolute left-0 right-0 top-10 hidden border-t-2 border-dashed border-brand-200 md:block dark:border-brand-800" />
            {HOW_IT_WORKS.map((s, i) => (
              <Reveal key={s.step} delay={i * 120}>
                <Card className="relative text-center">
                  <span className="relative z-10 mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-violet-500 text-lg font-extrabold text-white shadow-soft">{s.step}</span>
                  <h3 className="mt-3 font-bold">{s.title}</h3>
                  <p className="mt-1 text-sm text-ink-700/80 dark:text-mist-200">{s.body}</p>
                </Card>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ── DASHBOARD PREVIEW ─────────────────────────────────── */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-20">
          <Reveal>
            <Card className="p-5 sm:p-7">
              <div className="flex flex-wrap items-center gap-4">
                <img src="/logo.png" alt="Nexora logo" width={60} height={60} className="rounded-2xl" />
                <div className="flex-1">
                  <p className="font-bold text-lg">Your learning hub</p>
                  <p className="text-sm text-ink-700/70 dark:text-mist-200">Illustrative preview — your real progress starts after sign-up.</p>
                </div>
                <Badge tone="brand">Live dashboard</Badge>
              </div>
              <div className="mt-6 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-mist-50 p-3 dark:bg-ink-800"><Flame className="mx-auto text-accent-500" size={20} /><p className="mt-1 font-bold">12</p><p className="text-xs text-ink-700/60 dark:text-mist-200">Day streak</p></div>
                <div className="rounded-xl bg-mist-50 p-3 dark:bg-ink-800"><Zap className="mx-auto text-brand-500" size={20} /><p className="mt-1 font-bold">1,240</p><p className="text-xs text-ink-700/60 dark:text-mist-200">XP</p></div>
                <div className="rounded-xl bg-mist-50 p-3 dark:bg-ink-800"><Trophy className="mx-auto text-amber-500" size={20} /><p className="mt-1 font-bold">#24</p><p className="text-xs text-ink-700/60 dark:text-mist-200">Weekly rank</p></div>
              </div>
              <div className="mt-5 space-y-3">
                <ProgressBar value={68} max={100} label="Mathematics Foundations — 68% complete" />
                <ProgressBar value={42} max={100} label="Computer Science First Steps — 42% complete" />
              </div>
              <div className="mt-5 flex items-center gap-2 rounded-xl bg-brand-50 px-4 py-3 text-sm dark:bg-brand-900/40">
                <Bot size={17} className="shrink-0 text-brand-600 dark:text-brand-300" /> AI tutor: “Stuck on quadratic equations? Let&apos;s work one together.”
              </div>
            </Card>
          </Reveal>
        </section>

        {/* ── PLANS ─────────────────────────────────────────────── */}
        <section id="plans" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
          <Reveal>
            <PlanCards
              heading="Plans that grow with your studying"
              subheading="Start free. Move up when you want more tutor messages, deeper reasoning and model choice. Every plan includes diagrams, charts, maths and animations."
            />
            <div className="mt-4">
              <Link href="/pricing" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline dark:text-brand-300">
                Compare every plan <ChevronRight size={15} />
              </Link>
            </div>
          </Reveal>
        </section>

        {/* ── CTA ───────────────────────────────────────────────── */}
        <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
          <Reveal>
            <div className="relative overflow-hidden rounded-xl3 bg-gradient-to-br from-brand-700 via-brand-600 to-violet-600 p-6 text-white shadow-lift sm:p-10 lg:p-12">
              <img src="/images/hero-students.jpg" alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-20" loading="lazy" />
              <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
                <div>
                  <h2 className="text-3xl font-extrabold sm:text-4xl">Your classmates are already here.</h2>
                  <p className="mt-2 max-w-lg text-white/85">Create a free account, complete onboarding in under a minute, and join your first competition — wherever you live.</p>
                </div>
                <Button href="/register" variant="accent" className="shrink-0 px-7 py-3 text-base">Create free account <ArrowRight size={17} /></Button>
              </div>
            </div>
          </Reveal>
        </section>
      </main>
      <Footer />
    </div>
  );
}

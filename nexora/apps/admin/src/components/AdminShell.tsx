"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { LayoutDashboard, Users, Trophy, ShieldAlert, BookOpen, ClipboardList, LibraryBig, Zap, Award, Crown, Gift, Megaphone, Swords, KeyRound, MessagesSquare, CalendarDays } from "lucide-react";
import { adminApi } from "@/lib/api";

export function AdminShell({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    adminApi.me().then((r) => setRole(r.user.role)).catch(() => setRole(null)).finally(() => setChecked(true));
  }, []);
  if (!checked) return <main className="mx-auto max-w-3xl px-4 py-16 text-center text-white/70">Checking session…</main>;
  if (role !== "admin" && role !== "super_admin") {
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-2xl border border-red-900 bg-red-950 p-6">
          <ShieldAlert className="text-red-300" size={28} />
          <h1 className="mt-3 text-xl font-bold">Administrator access required</h1>
          <p className="mt-2 text-sm text-red-200">This console is only for admin and super-admin accounts. The API enforces this independently of this screen.</p>
          <Link href="/login" className="mt-4 inline-block rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold">Log in as admin</Link>
        </div>
      </main>
    );
  }
  const nav = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/users", label: "Users", icon: Users },
    { href: "/competitions", label: "Competitions", icon: Trophy },
    { href: "/subjects", label: "Subjects", icon: LibraryBig },
    { href: "/quizzes", label: "Quizzes & Questions", icon: ClipboardList },
    { href: "/exams", label: "Exams", icon: BookOpen },
    { href: "/gamification", label: "XP & Levels", icon: Zap },
    { href: "/badges", label: "Badges", icon: Award },
    { href: "/leagues", label: "Leagues", icon: Crown },
    { href: "/tournaments", label: "Tournaments", icon: Swords },
    { href: "/prizes", label: "Prizes & Rewards", icon: Gift },
    { href: "/events", label: "Events", icon: CalendarDays },
    { href: "/community", label: "Community", icon: MessagesSquare },
    { href: "/announcements", label: "Announcements", icon: Megaphone },
    { href: "/security", label: "Security", icon: KeyRound },
  ];
  return (
    <div className="min-h-screen">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3"><img src="/logo.png" alt="" width={36} height={36} className="rounded-lg" /><span className="font-bold">Nexora <span className="text-brand-500">Admin</span></span></div>
          <nav className="flex items-center gap-1" aria-label="Admin">
            {nav.map((n) => <Link key={n.href} href={n.href} className="flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-white/80 hover:bg-white/10"><n.icon size={16} />{n.label}</Link>)}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}

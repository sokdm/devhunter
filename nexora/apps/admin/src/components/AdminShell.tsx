"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Award,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ClipboardList,
  Crown,
  Gift,
  KeyRound,
  LayoutDashboard,
  LibraryBig,
  LogOut,
  Megaphone,
  Menu,
  MessagesSquare,
  ShieldAlert,
  ShieldCheck,
  Swords,
  Trophy,
  Users,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { adminApi } from "@/lib/api";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  description: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard, description: "Live platform counts" },
      { href: "/users", label: "Users", icon: Users, description: "Accounts, roles and access" },
    ],
  },
  {
    title: "Learning",
    items: [
      { href: "/subjects", label: "Subjects", icon: LibraryBig, description: "Curriculum structure" },
      { href: "/quizzes", label: "Trivia & questions", icon: ClipboardList, description: "Rounds and the question bank" },
      { href: "/exams", label: "Exams", icon: BookOpen, description: "Scheduled assessments" },
    ],
  },
  {
    title: "Competition",
    items: [
      { href: "/events", label: "Events", icon: CalendarDays, description: "Create competitions and tournaments" },
      { href: "/competitions", label: "Competitions", icon: Trophy, description: "Weekly leagues and standings" },
      { href: "/tournaments", label: "Tournaments", icon: Swords, description: "Rounds and results" },
      { href: "/leagues", label: "Leagues", icon: Crown, description: "Promotion and demotion" },
    ],
  },
  {
    title: "Commercial",
    items: [
      { href: "/plans", label: "Plans", icon: ShieldCheck, description: "Subscription catalogue and pricing" },
    ],
  },
  {
    title: "Rewards",
    items: [
      { href: "/gamification", label: "XP & levels", icon: Zap, description: "Economy tuning" },
      { href: "/badges", label: "Badges", icon: Award, description: "Achievements" },
      { href: "/prizes", label: "Prizes", icon: Gift, description: "Reward fulfilment" },
    ],
  },
  {
    title: "Platform",
    items: [
      { href: "/community", label: "Community", icon: MessagesSquare, description: "Rooms and moderation" },
      { href: "/announcements", label: "Announcements", icon: Megaphone, description: "Broadcasts to students" },
      { href: "/security", label: "Security", icon: KeyRound, description: "Sessions and MFA" },
    ],
  },
];

function findItem(pathname: string): NavItem | undefined {
  const all = NAV.flatMap((group) => group.items);
  // Exact match first, then the longest prefix (so /events/123 highlights Events).
  return all.find((item) => item.href === pathname) ?? all.filter((item) => item.href !== "/" && pathname.startsWith(item.href)).sort((a, b) => b.href.length - a.href.length)[0];
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const [role, setRole] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [checked, setChecked] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    adminApi.me()
      .then((r) => { setRole(r.user.role); setDisplayName(r.user.displayName || r.user.username); })
      .catch(() => setRole(null))
      .finally(() => setChecked(true));
  }, []);

  useEffect(() => {
    try { setCollapsed(window.localStorage.getItem("nexora-admin-sidebar") === "collapsed"); } catch { /* ignore */ }
  }, []);

  useEffect(() => { setDrawerOpen(false); }, [pathname]);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((value) => {
      const next = !value;
      try { window.localStorage.setItem("nexora-admin-sidebar", next ? "collapsed" : "expanded"); } catch { /* ignore */ }
      return next;
    });
  }, []);

  async function signOut() {
    await adminApi.logout().catch(() => undefined);
    router.replace("/login");
  }

  const active = useMemo(() => findItem(pathname), [pathname]);

  if (!checked) {
    return (
      <main className="grid min-h-screen place-items-center bg-ink-950 text-white/60">
        <div className="flex items-center gap-3"><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> Checking session…</div>
      </main>
    );
  }

  if (role !== "admin" && role !== "super_admin") {
    return (
      <main className="grid min-h-screen place-items-center bg-ink-950 px-4">
        <div className="w-full max-w-md rounded-2xl border border-red-900/70 bg-red-950/60 p-6 text-white">
          <ShieldAlert className="text-red-300" size={28} aria-hidden />
          <h1 className="mt-3 text-xl font-bold">Administrator access required</h1>
          <p className="mt-2 text-sm text-red-200">This console is only for admin and super-admin accounts. The API enforces this independently of this screen.</p>
          <Link href="/login" className="mt-4 inline-block rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold">Log in as admin</Link>
        </div>
      </main>
    );
  }

  const sidebar = (
    <div className="flex h-full flex-col gap-4">
      <div className={`flex items-center gap-3 px-1 ${collapsed ? "lg:justify-center" : ""}`}>
        <img src="/logo.png" alt="" width={38} height={38} className="rounded-xl ring-1 ring-white/10" />
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold tracking-tight text-white">Nexora <span className="text-brand-400">Admin</span></p>
            <p className="truncate text-[11px] text-white/45">Control centre</p>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto pr-1" aria-label="Admin sections">
        {NAV.map((group) => (
          <div key={group.title}>
            {!collapsed && <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white/35">{group.title}</p>}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = active?.href === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      title={collapsed ? item.label : undefined}
                      className={`group flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm transition ${
                        isActive
                          ? "bg-brand-600/15 font-semibold text-white ring-1 ring-brand-500/40"
                          : "text-white/70 hover:bg-white/5 hover:text-white"
                      } ${collapsed ? "lg:justify-center" : ""}`}
                    >
                      <item.icon size={17} aria-hidden className={isActive ? "text-brand-300" : "text-white/50 group-hover:text-white/80"} />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-2 border-t border-white/10 pt-3">
        <div className={`flex items-center gap-2.5 rounded-xl bg-white/5 px-2.5 py-2 ${collapsed ? "lg:justify-center" : ""}`}>
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-600/25 text-xs font-bold text-brand-200">
            {(displayName || "A").slice(0, 1).toUpperCase()}
          </span>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{displayName || "Administrator"}</p>
              <p className="truncate text-[10px] uppercase tracking-wide text-white/40">{role === "super_admin" ? "Super admin" : "Admin"}</p>
            </div>
          )}
          {!collapsed && (
            <button type="button" onClick={signOut} aria-label="Sign out" className="rounded-lg p-1.5 text-white/50 transition hover:bg-white/10 hover:text-white">
              <LogOut size={15} aria-hidden />
            </button>
          )}
        </div>
        <button type="button" onClick={toggleCollapsed} className="hidden w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-white/45 transition hover:bg-white/5 hover:text-white lg:flex">
          <ChevronLeft size={15} aria-hidden className={`transition ${collapsed ? "rotate-180" : ""}`} />
          {!collapsed && "Collapse menu"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-ink-950 text-white">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-64 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(91,85,236,0.25),transparent)]" aria-hidden />

      {/* Desktop sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 hidden border-r border-white/10 bg-ink-950/95 px-3 py-4 backdrop-blur lg:block ${collapsed ? "w-[76px]" : "w-[248px]"}`}>
        {sidebar}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close menu" onClick={() => setDrawerOpen(false)} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="absolute inset-y-0 left-0 w-[272px] border-r border-white/10 bg-ink-950 px-3 py-4 shadow-2xl">
            <div className="mb-2 flex justify-end">
              <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close menu" className="rounded-lg p-2 text-white/60 hover:bg-white/10"><X size={18} /></button>
            </div>
            {sidebar}
          </div>
        </div>
      )}

      <div className={collapsed ? "lg:pl-[76px]" : "lg:pl-[248px]"}>
        <header className="sticky top-0 z-30 border-b border-white/10 bg-ink-950/85 backdrop-blur">
          <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
            <button type="button" onClick={() => setDrawerOpen(true)} aria-label="Open menu" className="rounded-xl border border-white/10 p-2 text-white/70 lg:hidden">
              <Menu size={18} />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-base font-bold tracking-tight text-white">{active?.label ?? "Admin"}</h1>
              <p className="truncate text-[11px] text-white/45">{active?.description ?? "Nexora administration"}</p>
            </div>
            <Link href="/" className="hidden rounded-full border border-white/10 px-3 py-1.5 text-xs font-semibold text-white/70 transition hover:bg-white/5 sm:inline-flex">
              Live stats
            </Link>
            <button type="button" onClick={signOut} className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15">
              Sign out
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

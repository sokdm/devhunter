"use client";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  Bell, BookOpen, Bot, ClipboardList, Compass, Crown, Flame, Gift, GraduationCap, Home, LogOut, Medal, Menu,
  Globe2, MessagesSquare, PanelLeftClose, PanelLeftOpen, Rocket, ShieldCheck, Sparkles, Swords, Trophy, Trophy as TrophyIcon, UserRoundPlus, Users, UsersRound, X, Zap, CircleUserRound,
} from "lucide-react";
import { ThemeToggle } from "./ThemeProvider";
import { SearchBar } from "./ui";
import { usePathname } from "next/navigation";
import { authApi, api, type SessionUser } from "@/lib/api";
import { Avatar } from "./ui";

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="Nexora home">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="" width={size} height={size} className="rounded-[10px] ring-1 ring-white/10" />
      <span className="font-display text-xl font-extrabold tracking-tight text-ink-900 dark:text-white">Nexora</span>
    </Link>
  );
}

const PUBLIC_LINKS = [
  { href: "/features", label: "Features" },
  { href: "/categories", label: "Categories" },
  { href: "/competitions", label: "Competitions" },
  { href: "/community-overview", label: "Community" },
  { href: "/about", label: "About" },
  { href: "/faq", label: "FAQ" },
];

export function PublicHeader() {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  useEffect(() => { authApi.me().then((r) => setUser(r.user)).catch(() => {}); }, []);
  return (
    <header className="sticky top-0 z-40 border-b border-mist-200/70 bg-white/85 backdrop-blur dark:border-ink-700/70 dark:bg-ink-950/85">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Public">
          {PUBLIC_LINKS.map((l) => <Link key={l.href} href={l.href} className="rounded-full px-3 py-2 text-sm font-medium text-ink-700 hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800">{l.label}</Link>)}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <div className="hidden xl:block"><SearchBar /></div>
          <ThemeToggle />
          {user ? (
            <Link href="/dashboard" className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">{user.displayName}</Link>
          ) : (
            <>
              <Link href="/login" className="hidden rounded-full px-3 py-2 text-sm font-semibold text-ink-900 dark:text-white sm:block">Log in</Link>
              <Link href="/register" className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">Get started</Link>
            </>
          )}
          <button className="p-2 lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={20} /></button>
        </div>
      </div>
      {open && (
        <div className="border-t border-mist-200 bg-white p-4 dark:border-ink-700 dark:bg-ink-900 lg:hidden">
          <div className="mb-3"><SearchBar /></div>
          {PUBLIC_LINKS.map((l) => <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 font-medium">{l.label}</Link>)}
          <button onClick={() => setOpen(false)} aria-label="Close menu" className="mt-2 p-2"><X /></button>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  const cols: { title: string; links: { label: string; href: string }[] }[] = [
    { title: "Learn", links: [{ label: "Features", href: "/features" }, { label: "Categories", href: "/categories" }, { label: "How it works", href: "/how-it-works" }] },
    { title: "Community", links: [{ label: "Community", href: "/community" }, { label: "Competitions", href: "/competitions" }, { label: "Guidelines", href: "/guidelines" }] },
    { title: "Trust", links: [{ label: "Privacy policy", href: "/privacy" }, { label: "Terms of service", href: "/terms" }, { label: "About Nexora", href: "/about" }] },
    { title: "Support", links: [{ label: "FAQ", href: "/faq" }, { label: "Contact", href: "/contact" }, { label: "Log in", href: "/login" }] },
  ];
  return (
    <footer className="border-t border-mist-200 dark:border-ink-700">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-5">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-700/80 dark:text-mist-200">A global learning, competition and student community platform. Learn together, compete fairly, grow faster.</p>
            <p className="mt-4 flex items-center gap-2 text-sm text-ink-700/80 dark:text-mist-200"><Globe2 size={16} /> English first — more languages coming.</p>
          </div>
          {cols.map((c) => (
            <div key={c.title}>
              <p className="mb-3 font-semibold text-ink-900 dark:text-white">{c.title}</p>
              <ul className="space-y-2 text-sm">{c.links.map((l) => <li key={l.href}><Link className="text-ink-700/80 hover:text-brand-600 dark:text-mist-200" href={l.href}>{l.label}</Link></li>)}</ul>
            </div>
          ))}
        </div>
        <p className="mt-10 border-t border-mist-200 pt-6 text-xs text-ink-700/60 dark:border-ink-700 dark:text-mist-200">© {new Date().getFullYear()} Nexora. Installable as a Progressive Web App — not a replacement for App Store / Play Store releases.</p>
      </div>
    </footer>
  );
}


const SIDEBAR_SECTIONS: { title: string; items: { href: string; label: string; icon: typeof Home; badge?: string }[] }[] = [
  {
    title: "Main",
    items: [
      { href: "/dashboard", label: "Home", icon: Home },
      { href: "/learn", label: "Learn", icon: BookOpen },
      { href: "/rankings", label: "Rankings", icon: Trophy },
      { href: "/community", label: "Community", icon: MessagesSquare },
    ],
  },
  {
    title: "Community",
    items: [
      { href: "/community", label: "GLOBAL NEXORA", icon: MessagesSquare },
      { href: "/friends", label: "Friends", icon: UserRoundPlus },
      { href: "/groups", label: "Groups", icon: UsersRound },
      { href: "/discover", label: "Discover", icon: Compass },
      { href: "/moderation", label: "Safety", icon: ShieldCheck },
      { href: "/leaderboard", label: "Leaderboards", icon: Medal },
      { href: "/leagues", label: "Leagues", icon: Crown },
      { href: "/tournaments", label: "Tournaments", icon: Swords },
      { href: "/battle", label: "Live battles", icon: Flame },
      { href: "/rewards", label: "Rewards", icon: Gift },
    ],
  },
  {
    title: "Account",
    items: [
      // Plans are opened from here (or the dashboard button) — never pushed into
      // the dashboard feed, which should stay about today's studying.
      { href: "/pricing", label: "Upgrade", icon: Rocket },
      { href: "/profile", label: "Profile", icon: CircleUserRound },
    ],
  },
  {
    title: "Learning tools",
    items: [
      { href: "/quizzes", label: "Quizzes", icon: ClipboardList },
      { href: "/exams", label: "Examinations", icon: GraduationCap },
      { href: "/tutor", label: "AI Tutor", icon: Bot, badge: "AI" },
      { href: "/analytics", label: "Analytics", icon: Sparkles },
      { href: "/notifications", label: "Notifications", icon: Bell },
    ],
  },
];

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarContent({ user, collapsed, unread, unreadChat = 0, onNavigate, onLogout }: {
  user: SessionUser | null; collapsed: boolean; unread: number; unreadChat?: number;
  onNavigate?: () => void; onLogout: () => void;
}) {
  const pathname = usePathname();
  return (
    <div className="flex h-full flex-col">
      <div className={`flex items-center gap-2.5 px-5 pb-5 pt-6 ${collapsed ? "justify-center px-2" : ""}`}>
        <Logo size={36} />
        {!collapsed && (
          <button onClick={onLogout} aria-label="Log out" title="Log out" className="ml-auto rounded-full p-2 text-ink-700/60 transition hover:bg-mist-100 hover:text-ink-900 dark:text-mist-200 dark:hover:bg-ink-800">
            <LogOut size={17} />
          </button>
        )}
      </div>
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-4" aria-label="App sidebar">
        {SIDEBAR_SECTIONS.map((section) => (
          <div key={section.title}>
            {!collapsed && <p className="px-3 pb-2 text-[11px] font-bold uppercase tracking-widest text-ink-700/45 dark:text-mist-200/60">{section.title}</p>}
            <ul className="space-y-1">
              {section.items.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? item.label : undefined}
                      className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                        active
                          ? "bg-gradient-to-r from-brand-600 to-brand-500 font-semibold text-white shadow-soft"
                          : "text-ink-700 hover:bg-mist-100 hover:text-ink-900 dark:text-mist-200 dark:hover:bg-ink-800"
                      } ${collapsed ? "justify-center px-2" : ""}`}
                    >
                      {active && <span aria-hidden className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent-400" />}
                      <item.icon size={19} className={`shrink-0 transition ${active ? "text-white" : "text-ink-700/60 group-hover:text-brand-600 dark:text-mist-200 dark:group-hover:text-brand-300"}`} />
                      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                      {!collapsed && item.href === "/notifications" && unread > 0 && (
                        <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>
                      )}
                      {!collapsed && item.href === "/community" && unreadChat > 0 && (
                        <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white">{unreadChat > 99 ? "99+" : unreadChat}</span>
                      )}
                      {!collapsed && item.badge && <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-700 dark:bg-brand-900 dark:text-brand-200">{item.badge}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      {user && (
        <div className={`border-t border-mist-200 px-4 pb-5 pt-4 dark:border-ink-700 ${collapsed ? "px-2" : ""}`}>
          <Link href="/profile" onClick={onNavigate} className={`flex items-center gap-3 rounded-xl p-2 transition hover:bg-mist-100 dark:hover:bg-ink-800 ${collapsed ? "justify-center" : ""}`} title={collapsed ? user.displayName : undefined}>
            <Avatar name={user.displayName} src={user.avatarUrl} size={40} />
            {!collapsed && (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{user.displayName}</span>
                <span className="block truncate text-xs text-ink-700/65 dark:text-mist-200">
                  Level {Number(user.level) || 1} · {(Number(user.totalXp) || 0).toLocaleString()} XP
                </span>
              </span>
            )}
          </Link>
          {!collapsed && (
            <p className="mt-2 flex items-center gap-1.5 px-2 text-xs text-ink-700/60 dark:text-mist-200">
              <Flame size={13} className="text-accent-500" /> {Number(user.currentStreak) || 0}-day streak
              <span className="mx-1 text-ink-700/30 dark:text-mist-200/40">·</span>
              <Zap size={13} className="text-brand-500" /> {user.levelName}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [unread, setUnread] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);
  const [bellOpen, setBellOpen] = useState(false);
  const [recent, setRecent] = useState<{ id: string; title: string; body: string; read: boolean; createdAt?: string }[]>([]);
  const bellRef = useRef<HTMLDivElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  // Full-height chat routes manage their own scroll area on mobile.
  const isChatRoute = pathname === "/tutor";

  useEffect(() => {
    try { setCollapsed(window.localStorage.getItem("nexora-sidebar-collapsed") === "true"); } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    authApi.me().then((r) => setUser(r.user)).catch(() => {});
    api.get<{ count: number }>("/notifications/unread-count").then((r) => setUnread(r.count)).catch(() => {});
  }, []);

  // The bell panel loads on demand so the topbar stays cheap on every page.
  const loadRecentNotifications = () => {
    api.get<{ id: string; title: string; body: string; read: boolean; createdAt?: string }[]>("/notifications")
      .then((items) => setRecent((Array.isArray(items) ? items : []).slice(0, 5)))
      .catch(() => setRecent([]));
  };

  // Tapping anywhere outside the bell closes it (a second tap on the bell closes
  // it too, handled by the button itself).
  useEffect(() => {
    if (!bellOpen) return;
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (bellRef.current && !bellRef.current.contains(event.target as Node)) setBellOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setBellOpen(false); };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [bellOpen]);

  // Red dot on Community for unread channel/group messages. Polled gently and
  // refreshed when the tab regains focus, so the badge is current without a
  // realtime connection on every page.
  useEffect(() => {
    let live = true;
    const load = () => {
      api.get<{ total: number }>("/community/unread")
        .then((r) => { if (live) setUnreadChat(Number(r.total) || 0); })
        .catch(() => {});
    };
    load();
    const timer = window.setInterval(load, 60_000);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      live = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [pathname]);
  useEffect(() => { setDrawerOpen(false); }, [pathname]);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const apply = () => document.documentElement.style.setProperty("--app-nav", `${Math.round(nav.getBoundingClientRect().height)}px`);
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(nav);
    return () => observer.disconnect();
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      try { window.localStorage.setItem("nexora-sidebar-collapsed", String(!prev)); } catch { /* ignore */ }
      return !prev;
    });
  }
  async function logout() {
    await authApi.logout().catch(() => {});
    window.location.href = "/login";
  }

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 hidden border-r border-mist-200 bg-white/95 backdrop-blur transition-all duration-300 md:flex md:flex-col dark:border-ink-700 dark:bg-ink-950/95 ${
          collapsed ? "w-20" : "w-72"
        }`}
        aria-label="Sidebar"
      >
        <SidebarContent user={user} collapsed={collapsed} unread={unread} unreadChat={unreadChat} onLogout={logout} />
        <button
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-24 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-mist-200 bg-white text-ink-700 shadow-soft transition hover:bg-mist-100 dark:border-ink-700 dark:bg-ink-900 dark:text-mist-200"
        >
          {collapsed ? <PanelLeftOpen size={13} /> : <PanelLeftClose size={13} />}
        </button>
      </aside>

      {/* Mobile slide-over drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <button aria-label="Close menu" onClick={() => setDrawerOpen(false)} className="absolute inset-0 bg-ink-950/60 backdrop-blur-sm" />
          <div className="relative h-full w-80 max-w-[85vw] animate-fadeUp overflow-hidden bg-white shadow-lift dark:bg-ink-950">
            <button onClick={() => setDrawerOpen(false)} aria-label="Close menu" className="absolute right-3 top-5 z-10 rounded-full p-2 hover:bg-mist-100 dark:hover:bg-ink-800">
              <X size={19} />
            </button>
            <SidebarContent user={user} collapsed={false} unread={unread} unreadChat={unreadChat} onNavigate={() => setDrawerOpen(false)} onLogout={logout} />
          </div>
        </div>
      )}

      <div
        className={`transition-all duration-300 ${collapsed ? "md:pl-20" : "md:pl-72"} ${
          isChatRoute ? "flex h-[100dvh] flex-col overflow-hidden md:block md:h-auto md:overflow-visible" : ""
        }`}
      >
        {/* Topbar */}
        <header className={`sticky top-0 z-30 border-b border-mist-200/70 bg-white/85 backdrop-blur dark:border-ink-700/70 dark:bg-ink-950/85 ${isChatRoute ? "shrink-0" : ""}`}>
          <div className="flex items-center gap-2 px-4 py-3 sm:px-6">
            <button onClick={() => setDrawerOpen(true)} aria-label="Open menu" className="rounded-full p-2 hover:bg-mist-100 dark:hover:bg-ink-800 md:hidden">
              <Menu size={20} />
            </button>
            <div className="hidden lg:block"><SearchBar /></div>
            <div className="ml-auto flex items-center gap-1">
              {/* Tap once to open the bell, tap again to close it. */}
              <div ref={bellRef} className="relative">
                <button
                  type="button"
                  onClick={() => { setBellOpen((open) => !open); if (!bellOpen) loadRecentNotifications(); }}
                  aria-expanded={bellOpen}
                  aria-controls="notification-popover"
                  aria-label={`${bellOpen ? "Close" : "Open"} notifications${unread ? `, ${unread} unread` : ""}`}
                  className="relative rounded-full p-2 transition hover:bg-mist-100 dark:hover:bg-ink-800"
                >
                  <Bell size={19} />
                  {unread > 0 && (
                    <span className="absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                      {unread > 9 ? "9+" : unread}
                    </span>
                  )}
                </button>
                {bellOpen && (
                  <div id="notification-popover" role="dialog" aria-label="Recent notifications" className="absolute right-0 top-12 z-50 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-mist-200 bg-white shadow-xl dark:border-ink-700 dark:bg-ink-900">
                    <div className="flex items-center justify-between gap-2 border-b border-mist-100 px-3 py-2 dark:border-ink-800">
                      <p className="text-sm font-bold">Notifications</p>
                      <button type="button" onClick={() => setBellOpen(false)} className="text-xs font-semibold text-ink-700/70 underline dark:text-mist-200">Close</button>
                    </div>
                    {recent.length === 0 ? (
                      <p className="px-3 py-4 text-sm text-ink-700/70 dark:text-mist-200">Nothing new right now.</p>
                    ) : (
                      <ul className="max-h-80 divide-y divide-mist-100 overflow-y-auto dark:divide-ink-800">
                        {recent.map((item) => (
                          <li key={item.id} className={`px-3 py-2 ${item.read ? "" : "bg-brand-50/60 dark:bg-brand-950/30"}`}>
                            <p className="text-sm font-semibold">{item.title}</p>
                            <p className="mt-0.5 line-clamp-2 text-xs text-ink-700/75 dark:text-mist-200">{item.body}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                    <Link href="/notifications" onClick={() => setBellOpen(false)} className="block border-t border-mist-100 px-3 py-2 text-center text-xs font-bold text-brand-700 dark:border-ink-800 dark:text-brand-300">
                      Open notification centre
                    </Link>
                  </div>
                )}
              </div>
              <ThemeToggle />
              <Link href="/profile" className="ml-1 hidden items-center gap-2 rounded-full bg-mist-100 py-1.5 pl-1.5 pr-3 text-sm font-semibold transition hover:bg-mist-200 dark:bg-ink-800 dark:hover:bg-ink-700 sm:flex">
                <Avatar name={user?.displayName ?? "N"} src={user?.avatarUrl} size={28} />
                {user?.displayName}
              </Link>
            </div>
          </div>
        </header>
        <main
          className={
            isChatRoute
              ? "min-h-0 flex-1 overflow-hidden px-0 py-0 pb-[var(--app-nav)] md:mx-auto md:max-w-7xl md:overflow-visible md:px-6 md:py-6 md:pb-10"
              : "mx-auto max-w-7xl px-4 py-6 pb-28 sm:px-6 md:pb-10"
          }
        >
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation — centre AI Tutor raised */}
      <nav ref={navRef} className="fixed inset-x-0 bottom-0 z-40 border-t border-mist-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-ink-700 dark:bg-ink-950/95 md:hidden" aria-label="App mobile">
        <div className="relative grid grid-cols-5">
          {[
            { href: "/dashboard", label: "Home", icon: Home },
            { href: "/learn", label: "Learn", icon: BookOpen },
            { href: "/tutor", label: "AI Tutor", icon: Bot },
            { href: "/rankings", label: "Rankings", icon: TrophyIcon },
            { href: "/profile", label: "Profile", icon: CircleUserRound },
          ].map((n, i) => {
            const active = isActive(pathname, n.href);
            const isCentre = i === 2;
            return (
              <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition ${active ? "text-brand-600 dark:text-brand-300" : "text-ink-700 dark:text-mist-200"} ${isCentre ? "-mt-5" : ""}`}>
                {isCentre ? (
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-500 text-white shadow-lift ring-4 ring-white dark:ring-ink-950">
                    <Bot size={22} />
                  </span>
                ) : (
                  <span className={`relative flex h-8 w-10 items-center justify-center rounded-full transition ${active ? "bg-brand-50 dark:bg-brand-900/50" : ""}`}>
                    <n.icon size={20} />
                  </span>
                )}
                {n.label}
                {active && !isCentre && <span className="absolute -bottom-0 h-1 w-6 rounded-full bg-brand-500" aria-hidden />}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

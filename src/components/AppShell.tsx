"use client";

import {
  Award,
  Bell,
  Bot,
  BookOpen,
  BookOpenCheck,
  Building2,
  Calendar,
  Crown,
  FileBadge,
  FileCheck2,
  Flame,
  FlaskConical,
  GraduationCap,
  House,
  Kanban,
  Landmark,
  LogOut,
  Mail,
  Map,
  Menu,
  Mic,
  PlaneTakeoff,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Snowflake,
  Target,
  Trophy,
  UserPen,
  User,
  Users,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { MotionConfig } from "framer-motion";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { BrandLogo } from "@/components/Navbar";
import { NotificationRow, notificationHref } from "@/components/notifications";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar, FullScreenLoader, Modal, Skeleton } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { GamificationProvider, useGamification } from "@/context/GamificationContext";
import { useT, type Dict } from "@/i18n";
import { gamificationApi } from "@/lib/api";
import { useApplyMotionAttr, useUserMotionOff } from "@/lib/hooks";
import { can, displayNameOf, isStaff } from "@/lib/roles";
import { cn } from "@/lib/utils";
import type { AppNotification, ApplicantProfile } from "@/types/api";

interface NavItem {
  href: string;
  label: (t: Dict) => string;
  icon: LucideIcon;
  exact?: boolean;
  highlight?: boolean;
}

const PRIMARY: NavItem[] = [
  { href: "/dashboard", label: (t) => t.nav.learn, icon: House, exact: true },
  { href: "/dashboard/lessons", label: (t) => t.nav.tracks, icon: BookOpen },
  { href: "/dashboard/diagnostics", label: (t) => t.nav.diagnostics, icon: FlaskConical },
  { href: "/dashboard/exams", label: (t) => t.ecoNav.exams, icon: BookOpenCheck },
  { href: "/dashboard/speaking", label: (t) => t.nav.speaking, icon: Mic },
  { href: "/dashboard/streak", label: (t) => t.nav.streak, icon: Flame },
];

const ADMISSIONS: NavItem[] = [
  { href: "/dashboard/roadmap", label: (t) => t.ecoNav.roadmap, icon: Calendar },
  { href: "/dashboard/universities", label: (t) => t.nav.universities, icon: Building2 },
  { href: "/dashboard/scholarships", label: (t) => t.ecoNav.scholarships, icon: GraduationCap },
  { href: "/dashboard/applications", label: (t) => t.ecoNav.applications, icon: Kanban },
  { href: "/dashboard/documents", label: (t) => t.nav.documents, icon: FileCheck2 },
  { href: "/dashboard/portfolio", label: (t) => t.ecoNav.portfolio, icon: FileBadge },
  { href: "/dashboard/mentor", label: (t) => t.nav.mentor, icon: Bot },
  { href: "/dashboard/mentors", label: (t) => t.ecoNav.mentors, icon: UsersRound },
  { href: "/dashboard/visa", label: (t) => t.ecoNav.visa, icon: PlaneTakeoff },
  { href: "/dashboard/library", label: (t) => t.nav.library, icon: Map },
  { href: "/dashboard/community", label: (t) => t.nav.community, icon: Users },
];

const BOTTOM_TABS: NavItem[] = [
  { href: "/dashboard", label: (t) => t.nav.learn, icon: House, exact: true },
  { href: "/dashboard/lessons", label: (t) => t.nav.tracks, icon: BookOpen },
  { href: "/dashboard/diagnostics", label: (t) => t.nav.diagnostics, icon: FlaskConical },
  { href: "/dashboard/documents", label: (t) => t.nav.documents, icon: FileCheck2 },
  { href: "/dashboard/profile", label: (t) => t.nav.profile, icon: User },
];

export function isModerator(profile: ApplicantProfile | null): boolean {
  return can(profile, "community.moderate");
}

function isActive(pathname: string, item: NavItem) {
  if (item.href === "/dashboard/lessons" && (pathname === "/dashboard/tracks" || pathname.startsWith("/dashboard/tracks/"))) {
    return true;
  }
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}


/* ------------------------------------------------------------------ Side navigation */
function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { t } = useT();
  const { profile, logout } = useAuth();
  const extra: NavItem[] = [
    ...(isStaff(profile) ? [{ href: "/admin", label: (d: Dict) => d.guard.adminEntry, icon: ShieldCheck }] : []),
    { href: "/dashboard/profile", label: (d: Dict) => d.nav.profile, icon: User },
    { href: "/dashboard/settings", label: (d: Dict) => d.nav.settings, icon: Settings },
  ];

  const renderItem = (item: NavItem) => {
    // community root shouldn't light up while on moderation
    const active =
      isActive(pathname, item) &&
      !(item.href === "/dashboard/community" && pathname.startsWith("/dashboard/community/moderation"));
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn("side-nav__item", active && "is-active")}
      >
        <Icon strokeWidth={1.9} />
        <span className="flex-1 truncate">{item.label(t)}</span>
        {item.highlight && !active && <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />}
      </Link>
    );
  };

  return (
    <div className="flex flex-col h-full">
      <nav className="side-nav" aria-label={t.nav.menu}>
        {PRIMARY.map(renderItem)}
      </nav>
      <div className="side-group">{t.nav.admissions}</div>
      <nav className="side-nav" aria-label={t.nav.admissions}>{ADMISSIONS.map(renderItem)}</nav>
      <div className="flex-1 min-h-4" />
      <nav className="side-nav pt-3 mt-3 border-t border-[var(--border-muted)]" aria-label={t.nav.profile}>
        {extra.map(renderItem)}
        <button type="button" className="side-nav__item" onClick={logout}>
          <LogOut strokeWidth={1.9} />
          {t.nav.logout}
        </button>
      </nav>
    </div>
  );
}

/* ------------------------------------------------------------------ Notifications */
function NotificationsBell() {
  const { t, f } = useT();
  const router = useRouter();
  const { summary, patchSummary } = useGamification();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const unread = summary?.notifications_unread ?? 0;

  const load = () => {
    setFailed(false);
    gamificationApi
      .notifications({ page: 1 })
      .then((res) => {
        setItems(res.results.slice(0, 6));
        patchSummary((s) => ({ ...s, notifications_unread: res.unread_count }));
      })
      .catch(() => setFailed(true));
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const openItem = (n: AppNotification) => {
    if (!n.is_read) {
      gamificationApi
        .readNotification(n.id)
        .then((r) => patchSummary((s) => ({ ...s, notifications_unread: r.unread_count })))
        .catch(() => {});
    }
    setOpen(false);
    router.push(notificationHref(n));
  };

  const readAll = () => {
    gamificationApi
      .readAllNotifications()
      .then(() => {
        setItems((list) => list?.map((n) => ({ ...n, is_read: true })) ?? list);
        patchSummary((s) => ({ ...s, notifications_unread: 0 }));
      })
      .catch(() => {});
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        className="hud-stat relative"
        aria-label={f(t.hud.notificationsLabel, { n: unread })}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          if (!open) load();
        }}
      >
        <Bell strokeWidth={1.9} />
        {unread > 0 && (
          <span className="count-dot absolute top-0.5 right-0.5">{unread > 9 ? "9+" : unread}</span>
        )}
      </button>
      {open && (
        <div
          className="dropdown hud-pop max-sm:fixed max-sm:left-3 max-sm:right-3 max-sm:top-[60px] max-sm:w-auto"
          role="dialog"
          aria-label={t.hud.notificationsLabel.replace("{n}", String(unread))}
        >
          <div className="between px-4 py-3 border-b border-[var(--border-subtle)]">
            <span className="t-h4">{t.nav.notifications}</span>
            <button type="button" className="btn-chunky btn-chunky--ghost btn-chunky--sm" onClick={readAll} disabled={unread === 0}>
              {t.hud.markAllRead}
            </button>
          </div>
          <div className="max-h-[420px] overflow-y-auto">
            {items === null && !failed && (
              <div className="p-4 grid gap-3" aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex gap-3 items-center">
                    <Skeleton circle className="w-10 h-10" />
                    <div className="flex-1 grid gap-2">
                      <Skeleton text className="w-4/5" />
                      <Skeleton text className="w-1/3" />
                    </div>
                  </div>
                ))}
              </div>
            )}
            {failed && (
              <div className="p-5 text-center grid gap-2 justify-items-center">
                <p className="t-small sec2">{t.common.errorGeneric}</p>
                <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--sm" onClick={load}>
                  {t.common.retry}
                </button>
              </div>
            )}
            {items && items.length === 0 && (
              <div className="empty-state !py-8">
                <span className="w-14 h-14 rounded-[16px] grid place-items-center bg-[var(--bg-surface-elevated)]">
                  <Bell className="w-7 h-7" />
                </span>
                <div className="t-h4">{t.hud.noNotifications}</div>
              </div>
            )}
            {items?.map((n) => <NotificationRow key={n.id} n={n} onOpen={openItem} />)}
          </div>
          <div className="px-4 py-2.5 border-t border-[var(--border-subtle)]">
            <Link href="/dashboard/notifications" className="t-small font-semibold" onClick={() => setOpen(false)}>
              {t.hud.allNotifications}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ User menu */
function UserMenu({ name }: { name: string }) {
  const { t } = useT();
  const { profile, logout } = useAuth();
  const { summary } = useGamification();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const items = [
    { href: "/dashboard/profile", label: t.nav.profile, icon: User },
    { href: "/dashboard/profile/edit", label: t.prof.edit, icon: UserPen },
    ...(isStaff(profile) ? [{ href: "/admin", label: t.guard.adminEntry, icon: ShieldCheck }] : []),
    { href: "/dashboard/settings", label: t.nav.settings, icon: Settings },
  ];
  return (
    <div ref={ref} className="relative ml-1">
      <button
        type="button"
        className="rounded-full focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
        aria-label={t.nav.profile}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Avatar name={name} size="sm" src={profile?.avatar_url} frame={summary?.equipped_frame ?? null} />
      </button>
      {open && (
        <div className="menu hud-pop" role="menu">
          <div className="menu__label truncate-1">{profile?.handle ? `@${profile.handle}` : name}</div>
          {items.map((it) => {
            const Icon = it.icon;
            return (
              <Link key={it.href} href={it.href} role="menuitem" className="menu__item" onClick={() => setOpen(false)}>
                <Icon aria-hidden="true" />
                {it.label}
              </Link>
            );
          })}
          <div className="menu__sep" />
          <button type="button" role="menuitem" className="menu__item menu__item--danger" onClick={logout}>
            <LogOut aria-hidden="true" />
            {t.nav.logout}
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Streak popover */
function StreakStat() {
  const { t, f, plural } = useT();
  const { summary } = useGamification();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!summary) return <Skeleton className="w-12 h-8 rounded-lg" />;
  const s = summary.streak;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t.nav.streak}
        aria-expanded={open}
        className={cn(
          "inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-[13px] font-semibold transition-colors cursor-pointer",
          s.today_completed
            ? "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#D97706] dark:text-[#FBBF24]"
            : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]"
        )}
      >
        <Flame className={cn("w-4 h-4", s.today_completed && "fill-current")} />
        <span className="font-mono-num">{s.current}</span>
      </button>

      {open && (
        <div className="dropdown hud-pop !w-[260px] p-4 grid gap-3">
          <div className="between">
            <span className="t-h4 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-[#F59E0B]" />
              {s.current} {plural(s.current, t.common.days)}
            </span>
            <span className="pill pill--sm" title={f(t.dashboard.freezes, { n: s.freezes })}>
              <Snowflake className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              {s.freezes}
            </span>
          </div>
          <p className="t-small sec2">
            {s.today_completed ? t.dashHome.hudStreakDone : t.dashHome.hudStreakTodo}
          </p>
          <div className="text-[12px] text-[var(--text-tertiary)]">
            {t.dashHome.hudStreakRecord} <strong className="text-[var(--text-primary)]">{s.longest}</strong> {plural(s.longest, t.common.days)}
          </div>
          <Link
            href="/dashboard/streak"
            onClick={() => setOpen(false)}
            className="btn-chunky btn-chunky--secondary btn-chunky--sm btn-chunky--block"
          >
            {t.nav.streak}
          </Link>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ HUD */
function QuickJumpModal({ onClose }: { onClose: () => void }) {
  const { t } = useT();
  const { profile } = useAuth();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);

  const routes: { href: string; label: string; icon: LucideIcon; keywords: string }[] = [
    ...PRIMARY.map((i) => ({ href: i.href, label: i.label(t), icon: i.icon, keywords: i.href })),
    ...ADMISSIONS.map((i) => ({ href: i.href, label: i.label(t), icon: i.icon, keywords: i.href })),
    { href: "/dashboard/universities?tab=discover", label: t.discover.tabLabel, icon: Building2, keywords: "discover choose help career advisor" },
    { href: "/dashboard/quests", label: t.nav.quests, icon: Target, keywords: "quests tasks" },
    { href: "/dashboard/league", label: t.nav.league, icon: Trophy, keywords: "league leaderboard" },
    { href: "/dashboard/achievements", label: t.nav.achievements, icon: Award, keywords: "achievements milestones" },
    { href: "/dashboard/shop", label: t.nav.shop, icon: ShoppingBag, keywords: "shop store gems" },
    { href: "/dashboard/profile", label: t.nav.profile, icon: User, keywords: "profile" },
    { href: "/dashboard/settings", label: t.nav.settings, icon: Settings, keywords: "settings pro" },
    ...(isStaff(profile) ? [{ href: "/admin", label: t.guard.adminEntry, icon: ShieldCheck, keywords: "admin moderation analytics" }] : []),
  ];

  const q = query.trim().toLowerCase();
  const matches = q
    ? routes.filter((r) => r.label.toLowerCase().includes(q) || r.keywords.toLowerCase().includes(q))
    : routes;

  const safeIdx = Math.min(activeIdx, Math.max(0, matches.length - 1));

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <Modal open onClose={onClose} label={t.dashHome.quickJumpBtn} className="!max-w-[480px] !p-4">
      <div className="grid gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" && matches.length > 0) {
                e.preventDefault();
                setActiveIdx((i) => (i + 1) % matches.length);
              } else if (e.key === "ArrowUp" && matches.length > 0) {
                e.preventDefault();
                setActiveIdx((i) => (i - 1 + matches.length) % matches.length);
              } else if (e.key === "Enter" && matches[safeIdx]) {
                e.preventDefault();
                go(matches[safeIdx].href);
              }
            }}
            placeholder={t.dashHome.quickJumpPh}
            className="input pl-9 w-full"
          />
        </div>

        <div className="max-h-[55vh] overflow-y-auto flex flex-col gap-1">
          {matches.length === 0 ? (
            <p className="t-small sec2 py-6 text-center">{t.dashHome.quickJumpEmpty}</p>
          ) : (
            matches.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === safeIdx;
              return (
                <button
                  key={item.href}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => go(item.href)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-left text-[13.5px] font-semibold cursor-pointer transition-colors",
                    selected
                      ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                      : "text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.9} />
                  <span className="flex-1 truncate">{item.label}</span>
                  <span className="text-[11px] font-mono-num text-[var(--text-muted)]">{item.href.replace("/dashboard", "") || "/"}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}

function GameHud({ title, onMenu, onQuickJump }: { title: string; onMenu: () => void; onQuickJump: () => void }) {
  const { t } = useT();
  const { profile } = useAuth();
  const name = profile ? displayNameOf(profile) : "";

  return (
    <header className="hud">
      <button type="button" className="hud-stat lg:hidden !px-2" aria-label={t.nav.menu} onClick={onMenu}>
        <Menu strokeWidth={1.9} />
      </button>
      <span className="hidden lg:block t-h4 truncate">{title}</span>
      <div className="flex-1" />
      <button
        type="button"
        onClick={onQuickJump}
        className="hud-stat hidden md:inline-flex gap-1.5"
        aria-label={t.dashHome.quickJumpBtn}
        title={`${t.dashHome.quickJumpBtn} (Ctrl+K)`}
      >
        <Search className="w-3.5 h-3.5" />
        <span className="text-[12px] text-[var(--text-secondary)]">{t.dashHome.quickJumpBtn}</span>
        <kbd className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
          ⌘K
        </kbd>
      </button>
      {profile?.is_subscribed && (
        <Link href="/dashboard/settings#subscription" className="pro-badge max-md:hidden">
          <Crown className="w-3.5 h-3.5" />
          PRO
        </Link>
      )}
      <StreakStat />
      <LanguageSwitcher className="max-sm:hidden" compact />
      <div className="max-sm:hidden">
        <ThemeToggle />
      </div>
      <NotificationsBell />
      <UserMenu name={name} />
    </header>
  );
}

/* ------------------------------------------------------------------ Shell */
function ShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { t, f } = useT();
  const { profile } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hideVerify, setHideVerify] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuickJumpOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const all = [...PRIMARY, ...ADMISSIONS, ...BOTTOM_TABS];
  const match = [...all]
    .sort((a, b) => b.href.length - a.href.length)
    .find((i) => isActive(pathname, i));
  const extraTitles: Record<string, string> = {
    "/dashboard/lessons": t.nav.tracks,
    "/dashboard/tracks": t.nav.tracks,
    "/dashboard/exams": t.ecoNav.exams,
    "/dashboard/roadmap": t.ecoNav.roadmap,
    "/dashboard/scholarships": t.ecoNav.scholarships,
    "/dashboard/applications": t.ecoNav.applications,
    "/dashboard/portfolio": t.ecoNav.portfolio,
    "/dashboard/mentors": t.ecoNav.mentors,
    "/dashboard/visa": t.ecoNav.visa,
    "/dashboard/streak": t.nav.streak,
    "/dashboard/settings": t.nav.settings,
    "/dashboard/notifications": t.nav.notifications,
    "/dashboard/community/moderation": t.nav.moderation,
    "/dashboard/profile": t.nav.profile,
  };
  const title =
    Object.entries(extraTitles).find(([href]) => pathname.startsWith(href))?.[1] ?? (match ? match.label(t) : t.nav.learn);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[var(--sidebar-width)_minmax(0,1fr)]">
      <aside className="hidden lg:flex flex-col sticky top-0 h-screen overflow-y-auto border-r border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-5 gap-5">
        <div className="px-2">
          <BrandLogo href="/dashboard" />
        </div>
        <SideNav />
      </aside>

      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label={t.nav.menu}>
          <div className="absolute inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-[288px] max-w-[85vw] bg-[var(--bg-canvas)] border-r border-[var(--border-subtle)] p-4 overflow-y-auto flex flex-col gap-4 animate-[toast-in_var(--dur-base)_var(--ease-out)]">
            <div className="between">
              <BrandLogo href="/dashboard" />
              <button type="button" className="hud-stat" aria-label={t.common.close} onClick={() => setDrawerOpen(false)}>
                <X />
              </button>
            </div>
            <div className="row sm:hidden">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
            <SideNav onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      <div className="min-w-0 flex flex-col">
        <GameHud title={title} onMenu={() => setDrawerOpen(true)} onQuickJump={() => setQuickJumpOpen(true)} />
        {quickJumpOpen && <QuickJumpModal onClose={() => setQuickJumpOpen(false)} />}
        <main className="flex-1 w-full max-w-[var(--content-max)] mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-[calc(var(--bottom-nav-height)+24px)] lg:pb-10 flex flex-col gap-6">
          {profile && profile.email_verified === false && !hideVerify && !pathname.startsWith("/dashboard/settings") && (
            <div className="banner banner--info flex-wrap" role="status">
              <Mail className="w-5 h-5 shrink-0 text-[var(--accent-text)]" />
              <span className="flex-1 min-w-[160px] t-small">{t.auth.banner}</span>
              <Link href="/verify-email" className="btn-chunky btn-chunky--primary btn-chunky--sm">
                {t.auth.bannerCta}
              </Link>
              <button type="button" className="hud-stat !h-9 !px-2" aria-label={t.common.close} onClick={() => setHideVerify(true)}>
                <X className="!w-4 !h-4" />
              </button>
            </div>
          )}
          {profile && profile.target_universities_complete === false && !pathname.startsWith("/dashboard/profile/edit") && (
            <div className="banner banner--pending flex-wrap" role="status">
              <Landmark className="w-5 h-5 shrink-0 text-[var(--warning)]" aria-hidden="true" />
              <span className="flex-1 min-w-[160px] t-small">
                <b className="block">{t.guard.targetsTitle}</b>
                {f(t.guard.targetsText, { n: Math.max(1, 3 - (profile.target_universities?.length ?? 0)) })}
              </span>
              <Link
                href={profile.onboarding_completed ? "/dashboard/profile/edit#targets" : "/onboarding"}
                className="btn-chunky btn-chunky--primary btn-chunky--sm"
              >
                {t.guard.targetsCta}
              </Link>
            </div>
          )}
          {children}
        </main>
      </div>

      <nav className="bottom-nav lg:hidden" aria-label={t.nav.menu}>
        {BOTTOM_TABS.map((item) => {
          const active = isActive(pathname, item);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn("bottom-nav__item", active && "is-active")}
            >
              <Icon strokeWidth={1.9} />
              {item.label(t)}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { profile, isAuthenticated, isLoading } = useAuth();
  const motionOff = useUserMotionOff();
  useApplyMotionAttr();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const here = window.location.pathname + window.location.search;
      router.replace(`/login?next=${encodeURIComponent(here)}`);
    } else if (!isLoading && isAuthenticated && profile && profile.email_verified === false) {
      router.replace("/verify-email");
    }
  }, [isLoading, isAuthenticated, profile, router]);

  if (isLoading || !isAuthenticated || !profile || profile.email_verified === false) return <FullScreenLoader />;

  return (
    <MotionConfig reducedMotion={motionOff ? "always" : "user"}>
      <GamificationProvider>
        <ShellInner>{children}</ShellInner>
      </GamificationProvider>
    </MotionConfig>
  );
}

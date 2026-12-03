"use client";

import {
  ArrowLeft,
  BadgeCheck,
  BookOpen,
  CreditCard,
  Flag,
  History,
  Landmark,
  LayoutDashboard,
  ShieldCheck,
  ShieldAlert,
  Users,
  type LucideIcon,
} from "lucide-react";
import { MotionConfig } from "framer-motion";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo } from "react";
import { BrandLogo } from "@/components/Navbar";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar, EmptyState, FullScreenLoader } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { GamificationProvider } from "@/context/GamificationContext";
import { useT, type Dict } from "@/i18n";
import { adminApi } from "@/lib/api";
import { useApi, useApplyMotionAttr, useUserMotionOff } from "@/lib/hooks";
import { can, displayNameOf, isStaff } from "@/lib/roles";
import { cn } from "@/lib/utils";
import type { AdminOverview, Permission } from "@/types/api";

interface AdminNavItem {
  href: string;
  label: (t: Dict) => string;
  icon: LucideIcon;
  perm: Permission;
  group: "overview" | "people" | "content";
  count?: (o: AdminOverview) => number;
}

export const ADMIN_NAV: AdminNavItem[] = [
  { href: "/admin", label: (t) => t.adm.nav.overview, icon: LayoutDashboard, perm: "admin.overview", group: "overview" },
  { href: "/admin/audit", label: (t) => t.adm.nav.audit, icon: History, perm: "audit.view", group: "overview" },
  { href: "/admin/users", label: (t) => t.adm.nav.users, icon: Users, perm: "users.manage", group: "people" },
  {
    href: "/admin/subscriptions",
    label: (t) => t.adm.nav.subscriptions,
    icon: CreditCard,
    perm: "subscriptions.manage",
    group: "people",
    count: (o) => o.pending_purchases,
  },
  {
    href: "/admin/verifications",
    label: (t) => t.adm.nav.verifications,
    icon: BadgeCheck,
    perm: "community.verifications",
    group: "people",
    count: (o) => o.pending_verifications,
  },
  {
    href: "/admin/moderation",
    label: (t) => t.adm.nav.moderation,
    icon: ShieldCheck,
    perm: "community.moderate",
    group: "content",
    count: (o) => o.pending_posts,
  },
  {
    href: "/admin/reports",
    label: (t) => t.adm.nav.reports,
    icon: Flag,
    perm: "community.reports",
    group: "content",
    count: (o) => o.open_reports,
  },
  { href: "/admin/universities", label: (t) => t.adm.nav.universities, icon: Landmark, perm: "universities.manage", group: "content" },
  { href: "/admin/books", label: (t) => t.adm.nav.books, icon: BookOpen, perm: "library.manage", group: "content" },
];

const OverviewCtx = createContext<{ overview: AdminOverview | undefined; error: unknown; reload: () => void }>({
  overview: undefined,
  error: undefined,
  reload: () => {},
});
/** Overview counters shared by the sidebar badges and the overview page. */
export const useAdminOverview = () => useContext(OverviewCtx);

function activeItem(pathname: string) {
  return [...ADMIN_NAV]
    .sort((a, b) => b.href.length - a.href.length)
    .find((i) => (i.href === "/admin" ? pathname === "/admin" : pathname === i.href || pathname.startsWith(`${i.href}/`)));
}

/** Renders children only with the permission; otherwise a 403 state. */
export function RequirePerm({ perm, children }: { perm: Permission; children: React.ReactNode }) {
  const { profile } = useAuth();
  const { t } = useT();
  if (!can(profile, perm))
    return (
      <div className="card">
        <EmptyState icon={ShieldAlert} title={t.adm.forbidden} description={t.adm.forbiddenText} />
      </div>
    );
  return <>{children}</>;
}

function AdminFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { t } = useT();
  const { profile } = useAuth();
  const ov = useApi(() => adminApi.overview(), "admin-overview", can(profile, "admin.overview"));
  const current = activeItem(pathname);
  const visible = ADMIN_NAV.filter((i) => can(profile, i.perm));
  const groups: AdminNavItem["group"][] = ["overview", "people", "content"];
  const ctx = useMemo(() => ({ overview: ov.data, error: ov.error, reload: ov.reload }), [ov.data, ov.error, ov.reload]);
  const name = profile ? displayNameOf(profile) : "";

  return (
    <OverviewCtx.Provider value={ctx}>
      <div className="admin-shell max-[900px]:grid-rows-[auto_1fr]">
        <aside className="admin-sidebar" aria-label={t.adm.title}>
          <div className="px-2 pb-4 flex items-center gap-2 max-[900px]:hidden">
            <BrandLogo href="/admin" />
          </div>
          {groups.map((g) => {
            const items = visible.filter((i) => i.group === g);
            if (items.length === 0) return null;
            return (
              <div key={g} className="contents">
                <div className="side-group">{t.adm.groups[g]}</div>
                <nav className="side-nav" aria-label={t.adm.groups[g]}>
                  {items.map((i) => {
                    const Icon = i.icon;
                    const active = current?.href === i.href;
                    const n = ov.data && i.count ? i.count(ov.data) : 0;
                    return (
                      <Link
                        key={i.href}
                        href={i.href}
                        aria-current={active ? "page" : undefined}
                        className={cn("side-nav__item", active && "is-active")}
                      >
                        <Icon strokeWidth={1.9} aria-hidden="true" />
                        <span className="flex-1 truncate">{i.label(t)}</span>
                        {n > 0 && <span className="count-dot !static">{n > 99 ? "99+" : n}</span>}
                      </Link>
                    );
                  })}
                </nav>
              </div>
            );
          })}
          <nav className="side-nav mt-4 pt-3 border-t border-[var(--border-muted)] max-[900px]:m-0 max-[900px]:p-0 max-[900px]:border-0" aria-label={t.adm.backToApp}>
            <Link href="/dashboard" className="side-nav__item">
              <ArrowLeft strokeWidth={1.9} aria-hidden="true" />
              <span className="truncate">{t.adm.backToApp}</span>
            </Link>
          </nav>
        </aside>
        <main className="admin-main">
          <header className="admin-topbar">
            <div className="flex items-center gap-3 min-w-0">
              <span className="admin-env">{t.adm.env}</span>
              <h1 className="t-h2 truncate-1">{current ? current.label(t) : t.adm.title}</h1>
            </div>
            <div className="flex items-center gap-2">
              <LanguageSwitcher compact className="max-sm:hidden" />
              <ThemeToggle />
              <Link href="/dashboard/profile" aria-label={t.nav.profile}>
                <Avatar name={name} size="sm" src={profile?.avatar_url} />
              </Link>
            </div>
          </header>
          {children}
        </main>
      </div>
    </OverviewCtx.Provider>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { profile, isAuthenticated, isLoading } = useAuth();
  const motionOff = useUserMotionOff();
  useApplyMotionAttr();
  const staff = isStaff(profile);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      const here = window.location.pathname + window.location.search;
      router.replace(`/login?next=${encodeURIComponent(here)}`);
    } else if (!staff) {
      router.replace("/dashboard");
    }
  }, [isLoading, isAuthenticated, staff, router]);

  if (isLoading || !isAuthenticated || !profile || !staff) return <FullScreenLoader />;

  return (
    <MotionConfig reducedMotion={motionOff ? "always" : "user"}>
      <GamificationProvider>
        <AdminFrame>{children}</AdminFrame>
      </GamificationProvider>
    </MotionConfig>
  );
}

"use client";

import { GraduationCap, LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useT } from "@/i18n";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeToggle } from "./ThemeToggle";

export function BrandLogo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="logo" aria-label="Globed.ai">
      <span className="w-8 h-8 rounded-[9px] bg-[var(--accent)] text-white grid place-items-center shrink-0">
        <GraduationCap className="w-[18px] h-[18px]" strokeWidth={2.2} />
      </span>
      <span>
        GlobEd<b>.ai</b>
      </span>
    </Link>
  );
}

export function Navbar() {
  const { isAuthenticated, profile, logout } = useAuth();
  const { t } = useT();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "/#features", label: t.navbar.features },
    { href: "/#community", label: t.nav.community },
    { href: "/#tracks", label: t.navbar.tracks },
    { href: "/#pricing", label: t.navbar.pricing },
  ];

  return (
    <header className="sticky top-0 z-50 bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <BrandLogo href={isAuthenticated ? (profile?.onboarding_completed ? "/dashboard" : "/onboarding") : "/"} />

        <nav className="hidden md:flex items-center gap-1" aria-label="Main">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="px-3.5 py-2 rounded-[12px] font-heading font-semibold text-[14px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 min-w-0">
          {/* On phones these live in the burger menu so the header never overflows. */}
          <div className="hidden sm:flex items-center gap-1.5">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>

          {isAuthenticated ? (
            <>
              <Link href="/dashboard" className="hidden sm:inline-flex btn-chunky btn-chunky--primary btn-chunky--sm">
                {profile?.first_name ? `${profile.first_name} · ${t.navbar.dashboard}` : t.navbar.dashboard}
              </Link>
              <button
                type="button"
                onClick={logout}
                className="hidden sm:inline-flex btn-chunky btn-chunky--secondary btn-chunky--sm btn-chunky--icon"
                title={t.nav.logout}
                aria-label={t.nav.logout}
              >
                <LogOut />
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="hidden sm:inline-flex btn-chunky btn-chunky--secondary btn-chunky--sm">
                {t.navbar.login}
              </Link>
              <Link href="/register" className="btn-chunky btn-chunky--primary btn-chunky--sm whitespace-nowrap">
                {t.navbar.startFree}
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden hud-stat"
            aria-label={t.nav.menu}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X /> : <Menu />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5 sm:hidden pb-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="side-nav__item"
            >
              {item.label}
            </Link>
          ))}
          <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="side-nav__item">
            {t.navbar.openDashboard}
          </Link>
          <div className="pt-3 mt-1 border-t border-[var(--border-muted)] flex gap-2">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => {
                  logout();
                  setMobileOpen(false);
                }}
                className="btn-chunky btn-chunky--secondary btn-chunky--block"
              >
                {t.nav.logout}
              </button>
            ) : (
              <>
                <Link href="/login" onClick={() => setMobileOpen(false)} className="btn-chunky btn-chunky--secondary flex-1">
                  {t.navbar.login}
                </Link>
                <Link href="/register" onClick={() => setMobileOpen(false)} className="btn-chunky btn-chunky--primary flex-1">
                  {t.navbar.signUp}
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

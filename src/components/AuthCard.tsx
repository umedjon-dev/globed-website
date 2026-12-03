"use client";

import { ArrowLeft, GraduationCap } from "lucide-react";
import Link from "next/link";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useT } from "@/i18n";

/** Split auth layout: structured dark slate brand panel on the left, clean form card on the right (no top header). */
export function AuthLayout({ children }: { children: React.ReactNode }) {
  const { t } = useT();
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)]">
      <main className="flex-1 grid min-[860px]:grid-cols-2">
        <aside className="hidden min-[860px]:flex min-[860px]:sticky min-[860px]:top-0 min-[860px]:self-start min-[860px]:h-screen relative isolate flex-col justify-between gap-10 p-10 xl:p-14 bg-[#0F172A] text-[#F8FAFC] overflow-hidden border-r border-white/10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-[#2563EB]/20 blur-3xl"
          />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-2.5 no-underline text-white hover:opacity-90 transition-opacity">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white shadow-sm">
                <GraduationCap className="w-4 h-4" />
              </span>
              <span className="font-display font-bold text-[15px] tracking-tight">GlobEd.ai</span>
            </Link>
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#94A3B8]">
              {t.authx.eyebrow}
            </span>
          </div>

          <div className="relative z-10 grid gap-5 max-w-[520px]">
            <span className="inline-flex items-center gap-2 w-fit rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[12px] font-medium text-[#CBD5E1]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#3B82F6]" />
              {t.authx.stamp}
            </span>
            <blockquote className="text-[24px] xl:text-[28px] font-semibold tracking-[-0.02em] leading-[1.3] text-white">
              “{t.authx.quote}”
            </blockquote>
            <span className="text-[13px] text-[#94A3B8]">{t.authx.quoteBy}</span>
          </div>

          <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-[12px] text-[#94A3B8] mono">
            <span>GlobEd.AI Admissions OS</span>
            <span>US · UK · EU · CN · JP</span>
          </div>
        </aside>
        <div className="flex flex-col justify-between px-4 py-6 sm:py-8 bg-[var(--bg-canvas)]">
          <div className="w-full max-w-[420px] mx-auto flex items-center justify-between gap-2 pb-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] no-underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              GlobEd.ai
            </Link>
            <div className="flex items-center gap-2">
              <LanguageSwitcher compact />
              <ThemeToggle />
            </div>
          </div>
          <div className="flex-1 flex items-center justify-center py-4">
            <div className="w-full max-w-[420px] card card-pad !p-7 sm:!p-8">{children}</div>
          </div>
          <div className="h-2" />
        </div>
      </main>
    </div>
  );
}

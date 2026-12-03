"use client";

import { useRedirectIfAuthenticated } from "@/lib/hooks";
import {
  ArrowBigUp,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Check,
  Compass,
  Crown,
  Globe2,
  GraduationCap,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { InteractiveChanceSimulator } from "@/components/InteractiveChanceSimulator";
import { LandingBento } from "@/components/LandingBento";
import { LandingFaq } from "@/components/LandingFaq";
import { LandingHeroPreview } from "@/components/LandingHeroPreview";
import { Navbar } from "@/components/Navbar";
import { UniversityMarquee } from "@/components/UniversityMarquee";
import { NumberTicker } from "@/components/magicui/NumberTicker";
import { Avatar, FullScreenLoader } from "@/components/ui";
import { useT } from "@/i18n";

const SAMPLE_TIPS = [
  { name: "Farzona M.", uni: "Harvard", lang: "tg", text: "Дар эссе на дар бораи дастовардҳо, балки дар бораи тағйироти худ нависед.", votes: 128 },
  { name: "Timur R.", uni: "Peking University", lang: "ru", text: "Study Plan для CSC: конкретные лаборатории и профессора > общие фразы.", votes: 96 },
  { name: "Madina K.", uni: "NYU", lang: "en", text: "Ask teachers for recommendation letters 2 months early and give them a brag sheet.", votes: 74 },
];

export default function HomePage() {
  const authPending = useRedirectIfAuthenticated();
  const { t } = useT();
  const L = t.landing;

  if (authPending) return <FullScreenLoader />;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="hero-aurora py-14 sm:py-22 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-10 lg:gap-14 items-center">
            <div>
              <span className="pill pill--accent mb-6">
                <GraduationCap className="w-3.5 h-3.5" /> {L.badge}
              </span>
              <h1 className="font-heading text-[38px] sm:text-[52px] lg:text-[56px] font-bold leading-[1.06] mb-5">
                {L.titleA}{" "}
                <span className="text-[var(--accent-text)]">{L.titleHighlight}</span>{" "}
                {L.titleB}
              </h1>
              <p className="text-[17px] sm:text-[18px] sec2 leading-[1.6] mb-8 max-w-[540px]">
                {L.sub}
              </p>
              <div className="flex flex-wrap gap-3 mb-10">
                <Link href="/register" className="btn-chunky btn-chunky--primary btn-chunky--lg">
                  {L.ctaPrimary}
                  <ArrowRight />
                </Link>
                <Link href="/dashboard" className="btn-chunky btn-chunky--secondary btn-chunky--lg">
                  <Compass /> {L.ctaSecondary}
                </Link>
              </div>
              <div className="grid grid-cols-3 gap-6 pt-6 border-t border-[var(--border-subtle)] max-w-[490px]">
                <div>
                  <div className="t-h2 num">
                    <NumberTicker value={150} suffix="+" />
                  </div>
                  <div className="t-caption mt-0.5">{L.stat1}</div>
                </div>
                <div>
                  <div className="t-h2 num">{L.stat2Value}</div>
                  <div className="t-caption mt-0.5">{L.stat2}</div>
                </div>
                <div>
                  <div className="t-h2 num">
                    <NumberTicker value={100} suffix="%" />
                  </div>
                  <div className="t-caption mt-0.5">{L.stat3}</div>
                </div>
              </div>
            </div>
            <div className="relative">
              <LandingHeroPreview />
            </div>
          </div>
        </section>

        <UniversityMarquee />

        {/* Community */}
        <section id="community" className="py-16 sm:py-20 border-b border-[var(--border-subtle)]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 grid lg:grid-cols-[0.9fr_1.1fr] gap-10 items-center">
            <div>
              <span className="pill pill--accent mb-4">
                <BadgeCheck /> {L.communityEyebrow}
              </span>
              <h2 className="font-heading text-[30px] sm:text-[40px] font-bold leading-[1.12] mb-4">
                {L.communityTitle}
              </h2>
              <p className="sec2 text-[16px] mb-7 max-w-[520px]">{L.communityDesc}</p>
              <Link href="/dashboard/community" className="btn-chunky btn-chunky--ink btn-chunky--lg">
                <MessageCircle /> {L.communityCta}
              </Link>
            </div>
            <div className="grid gap-3.5">
              {SAMPLE_TIPS.map((tip) => (
                <div key={tip.name} className="card post-card">
                  <div className="post-card__meta">
                    <Avatar name={tip.name} />
                    <b className="font-heading">{tip.name}</b>
                    <span className="verified-badge">
                      <BadgeCheck /> {tip.uni}
                    </span>
                  </div>
                  <p className="post-card__body mt-3" lang={tip.lang}>
                    «{tip.text}»
                  </p>
                  <div className="post-card__actions">
                    <span className="vote is-active">
                      <ArrowBigUp /> {tip.votes}
                    </span>
                    <span className="pill pill--sm">{t.community.langNames[tip.lang]}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <InteractiveChanceSimulator />
        <LandingBento />

        {/* Steps */}
        <section className="py-16 sm:py-20 border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
            <div className="text-center max-w-[600px] mx-auto mb-12">
              <div className="t-eyebrow text-[var(--accent-text)] mb-3">{L.stepsEyebrow}</div>
              <h2 className="font-heading text-[28px] sm:text-[38px] font-bold leading-[1.12]">
                {L.stepsTitle}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {L.steps.map((step, i) => (
                <div key={step.title} className="card card-pad">
                  <span className="pill pill--accent mb-4 font-semibold">Шаг 0{i + 1}</span>
                  <h3 className="t-h4 mb-2">{step.title}</h3>
                  <p className="t-small sec2">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Tracks USA vs China */}
        <section id="tracks" className="py-16 sm:py-20">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
            <div className="text-center max-w-[640px] mx-auto mb-12">
              <div className="t-eyebrow text-[var(--accent-text)] mb-3">{L.tracksEyebrow}</div>
              <h2 className="font-heading text-[28px] sm:text-[40px] font-bold leading-[1.12] mb-3">
                {L.tracksTitle}
              </h2>
              <p className="sec2">{L.tracksDesc}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="card card-pad !p-7">
                <span className="pill pill--accent mb-4">
                  <Globe2 /> {L.usaBadge}
                </span>
                <h3 className="t-h3 mb-2.5">{L.usaTitle}</h3>
                <p className="sec2 t-small">{L.usaDesc}</p>
                <div className="row mt-5 !gap-2">
                  {["SAT / ACT", "Common App", "Extracurriculars", "Financial Aid"].map((chip) => (
                    <span key={chip} className="pill pill--sm">
                      {chip}
                    </span>
                  ))}
                </div>
              </div>
              <div className="card card-pad !p-7">
                <div className="row mb-4">
                  <span className="pill pill--danger">
                    <ShieldCheck /> {L.chinaBadge}
                  </span>
                  <span className="pill pill--success">{L.chinaGrant}</span>
                </div>
                <h3 className="t-h3 mb-2.5">{L.chinaTitle}</h3>
                <p className="sec2 t-small">{L.chinaDesc}</p>
                <div className="row mt-5 !gap-2">
                  {["HSK 4–6", "CSC", "Study Plan", "Интервью"].map((chip) => (
                    <span key={chip} className="pill pill--sm">
                      {chip}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="py-16 sm:py-20 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
            <div className="text-center max-w-[600px] mx-auto mb-12">
              <div className="t-eyebrow text-[var(--accent-text)] mb-3">{L.pricingEyebrow}</div>
              <h2 className="font-heading text-[28px] sm:text-[40px] font-bold leading-[1.12] mb-3">
                {L.pricingTitle}
              </h2>
              <p className="sec2">{L.pricingDesc}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-[880px] mx-auto">
              <div className="card card-pad !p-7 flex flex-col">
                <span className="pill pill--sm w-fit mb-4">FREE</span>
                <h3 className="t-h3">{L.freeName}</h3>
                <div className="flex items-baseline gap-2 my-3">
                  <span className="t-display num">{L.freePrice}</span>
                  <span className="sec2 t-small">{L.freePer}</span>
                </div>
                <ul className="mt-3 grid gap-3 flex-1">
                  {L.freeFeatures.map((item) => (
                    <li key={item} className="flex gap-2.5 t-small sec2">
                      <Check className="w-4 h-4 text-[var(--accent-text)] shrink-0 mt-0.5" strokeWidth={2.5} />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link href="/register" className="btn-chunky btn-chunky--secondary btn-chunky--block mt-7">
                  {t.navbar.startFree}
                </Link>
              </div>
              <div className="card card--accent card-pad !p-7 flex flex-col">
                <span className="pro-badge w-fit mb-4">
                  <Crown className="w-3.5 h-3.5" /> PRO
                </span>
                <h3 className="t-h3">{L.proName}</h3>
                <div className="flex items-baseline gap-2 my-3">
                  <span className="t-display num">{L.proPrice}</span>
                  <span className="sec2 t-small">{L.proPer}</span>
                </div>
                <ul className="mt-3 grid gap-3 flex-1">
                  {L.proFeatures.map((item) => (
                    <li key={item} className="flex gap-2.5 t-small sec2">
                      <Check className="w-4 h-4 text-[var(--accent-text)] shrink-0 mt-0.5" strokeWidth={2.5} />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link href="/register" className="btn-chunky btn-chunky--primary btn-chunky--block mt-7">
                  {L.tryPro}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <LandingFaq />

        {/* Final CTA */}
        <section className="pb-16 sm:pb-24 pt-4">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
            <div className="card card--accent px-6 sm:px-10 py-14 text-center grid justify-items-center gap-3">
              <span className="pill pill--accent">
                <BookOpen className="w-3.5 h-3.5" /> {L.finalEyebrow}
              </span>
              <h2 className="font-heading text-[28px] sm:text-[38px] font-bold leading-tight max-w-[720px]">
                {L.finalTitle}
              </h2>
              <p className="sec2 max-w-[540px] mb-4">{L.finalDesc}</p>
              <Link href="/register" className="btn-chunky btn-chunky--primary btn-chunky--lg">
                {t.navbar.startFree}
                <ArrowRight />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="py-8 border-t border-[var(--border-subtle)] t-small muted bg-[var(--bg-surface)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 flex justify-between flex-wrap gap-3">
          <div>
            <strong className="text-[var(--text-primary)]">GlobEd.ai</strong> — {L.footerTag}
          </div>
          <div>{L.footerCopy}</div>
        </div>
      </footer>
    </div>
  );
}

"use client";

import {
  BookOpen,
  CheckCircle2,
  FileCheck2,
  FlaskConical,
  Mic,
} from "lucide-react";
import { useT } from "@/i18n";

const WAVE_HEIGHTS = [12, 24, 18, 32, 22, 34, 16, 26, 20, 30, 14, 22];

export function LandingBento() {
  const { t } = useT();
  const B = t.bento;

  return (
    <section id="features" className="py-16 sm:py-24">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="max-w-[660px] mb-12">
          <div className="t-eyebrow text-[var(--accent-text)] mb-3">
            {B.kicker}
          </div>
          <h2 className="font-heading text-[30px] sm:text-[40px] font-bold leading-[1.12] mb-3.5">
            {B.heroTitle}
          </h2>
          <p className="text-[16px] text-[var(--text-secondary)]">
            {B.heroSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Card 1: Interactive Lessons + Curriculum */}
          <div className="card p-7 md:col-span-2 flex flex-col justify-between gap-6">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-text)] grid place-items-center shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-[20px] font-bold">
                    {B.coursesTitle}
                  </h3>
                  <p className="text-[13.5px] text-[var(--text-secondary)]">
                    {B.coursesDesc}
                  </p>
                </div>
              </div>
              <span className="pill pill--accent">{B.modulesBadge}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { step: B.mod1Step, title: B.mod1Title, note: B.mod1Note },
                { step: B.mod2Step, title: B.mod2Title, note: B.mod2Note },
                { step: B.mod3Step, title: B.mod3Title, note: B.mod3Note },
              ].map((item) => (
                <div
                  key={item.step}
                  className="p-4 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[11.5px] font-bold text-[var(--accent-text)] uppercase">
                      {item.step}
                    </span>
                    <CheckCircle2 className="w-4 h-4 text-[var(--success)]" />
                  </div>
                  <div className="font-semibold text-[14px] text-[var(--text-primary)]">
                    {item.title}
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)] mt-0.5">{item.note}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Card 2: Speaking Practice */}
          <div className="card p-7 flex flex-col justify-between gap-6">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-text)] grid place-items-center">
                <Mic className="w-5 h-5" />
              </div>
              <span className="pill">{B.langBadge}</span>
            </div>

            <div className="h-[64px] rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-4 flex items-center justify-center gap-1.5">
              {WAVE_HEIGHTS.map((h, i) => (
                <span
                  key={i}
                  className="w-1.5 rounded-full bg-[var(--accent)]/80"
                  style={{ height: h }}
                />
              ))}
            </div>

            <div>
              <h3 className="font-display text-[19px] font-bold mb-1.5">
                {B.speakCardTitle}
              </h3>
              <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
                {B.speakCardDesc}
              </p>
            </div>
          </div>

          {/* Card 3: Essay & Mentor */}
          <div className="card p-7 flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-text)] grid place-items-center">
                <FlaskConical className="w-5 h-5" />
              </div>
              <span className="pill pill--success">{B.diagBadge}</span>
            </div>

            <div className="p-3.5 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[13px] text-[var(--text-secondary)]">
              <div className="font-semibold text-[var(--text-primary)] mb-1">
                {B.diagCardTitle}
              </div>
              {B.diagCardDesc}
            </div>

            <div>
              <h3 className="font-display text-[19px] font-bold mb-1.5">
                {B.essayCardTitle}
              </h3>
              <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
                {B.essayCardDesc}
              </p>
            </div>
          </div>

          {/* Card 4: Documents & Calculator */}
          <div className="card p-7 md:col-span-2 flex flex-col justify-between gap-6">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-text)] grid place-items-center shrink-0">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-[20px] font-bold">
                    {B.docsCardTitle}
                  </h3>
                  <p className="text-[13.5px] text-[var(--text-secondary)]">
                    {B.docsCardDesc}
                  </p>
                </div>
              </div>
              <span className="pill">{B.countriesPill}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: B.axAcademics, val: "92%" },
                { label: B.axLanguage, val: "86%" },
                { label: B.axProjects, val: "88%" },
                { label: B.axDocs, val: "91%" },
              ].map((axis) => (
                <div
                  key={axis.label}
                  className="p-3.5 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]"
                >
                  <div className="text-[12px] text-[var(--text-muted)] font-medium">
                    {axis.label}
                  </div>
                  <div className="font-mono-num text-[21px] font-bold text-[var(--text-primary)] mt-0.5">
                    {axis.val}
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[var(--bg-sunken)] mt-2 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: axis.val }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

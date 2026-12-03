"use client";

import { Lightbulb } from "lucide-react";
import { useState } from "react";
import { useT } from "@/i18n";
import type { AIStrategyAxes } from "@/types/api";
import { AdmissionOrbit } from "./AdmissionOrbit";

interface DemoPreset {
  id: string;
  label: string;
  universityName: string;
  desiredMajor: string;
  admissionChance: number;
  fitVerdict: string;
  tip: string;
  axes: AIStrategyAxes;
}

export function LandingHeroPreview() {
  const { t } = useT();
  const F = t.faq;
  const [idx, setIdx] = useState(0);

  const presets: DemoPreset[] = [
    {
      id: "thu",
      label: "Tsinghua • CS",
      universityName: "Tsinghua University",
      desiredMajor: "Computer Science & AI",
      admissionChance: 89,
      fitVerdict: F.verdictThu,
      tip: F.tipThu,
      axes: {
        academics: 92,
        language: 84,
        extracurriculars: 88,
        essays_strategy: 91,
      },
    },
    {
      id: "stanford",
      label: "Stanford • CS",
      universityName: "Stanford University",
      desiredMajor: "Computer Science",
      admissionChance: 74,
      fitVerdict: F.verdictStanford,
      tip: F.tipStanford,
      axes: {
        academics: 88,
        language: 90,
        extracurriculars: 76,
        essays_strategy: 68,
      },
    },
    {
      id: "pku",
      label: "Peking • Econ",
      universityName: "Peking University",
      desiredMajor: "Economics & Finance",
      admissionChance: 86,
      fitVerdict: F.verdictPku,
      tip: F.tipPku,
      axes: {
        academics: 87,
        language: 82,
        extracurriculars: 85,
        essays_strategy: 89,
      },
    },
  ];

  const current = presets[idx];

  return (
    <div className="card p-5 sm:p-6 shadow-[var(--shadow-2)]">
      <div className="flex items-center justify-between gap-2 flex-wrap mb-4 pb-3.5 border-b border-[var(--border-subtle)]">
        <span className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {F.previewTitle}
        </span>

        <div className="flex flex-wrap gap-1.5">
          {presets.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setIdx(i)}
              className={`px-3 py-1.5 rounded-[8px] text-[12px] font-semibold cursor-pointer border transition-all ${
                i === idx
                  ? "bg-[var(--accent)] text-white border-transparent"
                  : "bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-input)]"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <AdmissionOrbit
        universityName={current.universityName}
        desiredMajor={current.desiredMajor}
        admissionChance={current.admissionChance}
        fitVerdict={current.fitVerdict}
        axes={current.axes}
      />

      <div className="mt-4 px-4 py-3 rounded-[12px] bg-[var(--accent-soft)]/50 border border-[var(--accent)]/20 flex items-start gap-2.5 text-[13px]">
        <Lightbulb className="w-4 h-4 text-[var(--accent-text)] shrink-0 mt-0.5" />
        <span className="text-[var(--text-secondary)]">
          <strong className="text-[var(--text-primary)]">{F.heroTip}</strong> {current.tip}
        </span>
      </div>
    </div>
  );
}

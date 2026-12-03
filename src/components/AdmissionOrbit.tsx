"use client";

import { Award, BookOpen, CheckCircle2, FileText, Globe2 } from "lucide-react";
import { useState } from "react";
import type { AIStrategyAxes } from "@/types/api";

export type AxisKey = keyof AIStrategyAxes;

interface AdmissionOrbitProps {
  universityName: string;
  desiredMajor: string;
  admissionChance: number;
  fitVerdict?: string;
  axes: AIStrategyAxes;
  activeAxis?: AxisKey;
  onSelectAxis?: (axis: AxisKey) => void;
}

const AXIS_META: Record<
  AxisKey,
  {
    label: string;
    short: string;
    icon: React.ReactNode;
    barColor: string;
    hint: string;
  }
> = {
  academics: {
    label: "Академическая база",
    short: "GPA и тесты",
    icon: <BookOpen className="w-4 h-4 text-[var(--accent-text)]" />,
    barColor: "bg-[var(--accent)]",
    hint: "Средний балл GPA и результаты диагностического тестирования по профильным предметам.",
  },
  language: {
    label: "Языковая готовность",
    short: "IELTS / HSK",
    icon: <Globe2 className="w-4 h-4 text-[var(--gem)]" />,
    barColor: "bg-[var(--gem)]",
    hint: "Владение английским (IELTS / TOEFL) или китайским (HSK) и результаты разговорной практики.",
  },
  extracurriculars: {
    label: "Достижения и проекты",
    short: "Портфолио",
    icon: <Award className="w-4 h-4 text-[var(--warning)]" />,
    barColor: "bg-[var(--warning)]",
    hint: "Олимпиады, научные исследования, школьные инициативы и лидерский опыт.",
  },
  essays_strategy: {
    label: "Эссе и документы",
    short: "Заявка",
    icon: <FileText className="w-4 h-4 text-[var(--success)]" />,
    barColor: "bg-[var(--success)]",
    hint: "Качество мотивационного письма, Common App Personal Statement или Study Plan для CSC.",
  },
};

export function AdmissionOrbit({
  universityName,
  desiredMajor,
  admissionChance,
  fitVerdict,
  axes,
  activeAxis: controlledAxis,
  onSelectAxis,
}: AdmissionOrbitProps) {
  const [internalAxis, setInternalAxis] = useState<AxisKey>("academics");
  const activeAxis = controlledAxis ?? internalAxis;

  const handleSelect = (key: AxisKey) => {
    setInternalAxis(key);
    onSelectAxis?.(key);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Clean Top Summary Header */}
      <div className="flex items-start justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div className="min-w-0">
          <div className="t-caption font-semibold uppercase tracking-wider mb-1">
            Оценка профиля
          </div>
          <h3 className="font-display font-bold text-[19px] text-[var(--text-primary)] leading-snug truncate">
            {universityName}
          </h3>
          <div className="text-[13.5px] text-[var(--text-secondary)] mt-0.5 truncate">
            {desiredMajor}
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="font-mono-num text-[34px] font-bold text-[var(--accent-text)] leading-none">
            {Math.round(admissionChance)}%
          </div>
          <div className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--success-text)] mt-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{fitVerdict || "Шанс поступления"}</span>
          </div>
        </div>
      </div>

      {/* 4 Clean Breakdown Rows */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {(Object.keys(AXIS_META) as AxisKey[]).map((key) => {
          const meta = AXIS_META[key];
          const val = Math.max(0, Math.min(100, axes[key] ?? 0));
          const isActive = activeAxis === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleSelect(key)}
              className={`p-3.5 rounded-[12px] border text-left cursor-pointer transition-all ${
                isActive
                  ? "bg-[var(--accent-soft)]/50 border-[var(--accent)]"
                  : "bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)] hover:border-[var(--border-input)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)]">
                  {meta.icon}
                  {meta.label}
                </span>
                <span className="font-mono-num text-[13.5px] font-bold text-[var(--text-primary)]">
                  {val}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[var(--bg-sunken)] overflow-hidden">
                <div
                  className={`h-full rounded-full ${meta.barColor} transition-all duration-300`}
                  style={{ width: `${val}%` }}
                />
              </div>
              <div className="text-[11.5px] text-[var(--text-muted)] mt-1.5">{meta.short}</div>
            </button>
          );
        })}
      </div>

      {/* Focused Detail Hint */}
      <div className="px-4 py-3 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[13px] text-[var(--text-secondary)]">
        <strong className="text-[var(--text-primary)]">{AXIS_META[activeAxis].label}:</strong>{" "}
        {AXIS_META[activeAxis].hint}
      </div>
    </div>
  );
}

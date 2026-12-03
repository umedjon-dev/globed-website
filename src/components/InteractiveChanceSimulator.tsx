"use client";

import { ArrowRight, Calculator, Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useT, type Dict } from "@/i18n";
import { NumberTicker } from "./magicui/NumberTicker";

type SimCountry = "USA" | "CHINA" | "UK";
type SimGoal = "GRANT" | "TOP10";
type SimFocus = "TECH" | "BIZ" | "SCIENCE";

interface SimResult {
  uni: string;
  chance: number;
  boost: number;
  grantNote: string;
  action: string;
}

function computeSimulation(
  country: SimCountry,
  goal: SimGoal,
  focus: SimFocus,
  sim: Dict["sim"]
): SimResult {
  if (country === "CHINA") {
    if (focus === "TECH") {
      return {
        uni: "Tsinghua University (CS & AI)",
        chance: goal === "GRANT" ? 86 : 82,
        boost: 16,
        grantNote: sim.gCscFull,
        action: sim.aDiag,
      };
    }
    if (focus === "BIZ") {
      return {
        uni: "Peking University (Economics)",
        chance: goal === "GRANT" ? 84 : 80,
        boost: 14,
        grantNote: sim.gCscAB,
        action: sim.aSpeak,
      };
    }
    return {
      uni: "Fudan University (Biotech & Research)",
      chance: goal === "GRANT" ? 88 : 85,
      boost: 15,
      grantNote: sim.gCscLab,
      action: sim.aResearch,
    };
  }

  if (country === "UK") {
    return {
      uni:
        focus === "TECH"
          ? "Imperial College London"
          : focus === "BIZ"
          ? "London School of Economics"
          : "University of Oxford",
      chance: goal === "TOP10" ? 73 : 78,
      boost: 18,
      grantNote: sim.gUk,
      action: sim.aOxbridge,
    };
  }

  if (focus === "TECH") {
    return {
      uni: goal === "TOP10" ? "MIT / Stanford University" : "NYU / UC Berkeley",
      chance: goal === "TOP10" ? 76 : 85,
      boost: 17,
      grantNote: sim.gNeed,
      action: sim.aCommon,
    };
  }
  if (focus === "BIZ") {
    return {
      uni: "UPenn (Wharton) / NYU Stern",
      chance: goal === "TOP10" ? 74 : 83,
      boost: 15,
      grantNote: sim.gMerit,
      action: sim.aProjects,
    };
  }
  return {
    uni: "Harvard / Johns Hopkins University",
    chance: goal === "TOP10" ? 75 : 84,
    boost: 16,
    grantNote: sim.gFull,
    action: sim.aAdaptive,
  };
}

export function InteractiveChanceSimulator() {
  const { t, f } = useT();
  const sim = t.sim;
  const [country, setCountry] = useState<SimCountry>("CHINA");
  const [goal, setGoal] = useState<SimGoal>("GRANT");
  const [focus, setFocus] = useState<SimFocus>("TECH");

  const result = computeSimulation(country, goal, focus, sim);

  return (
    <section className="py-16 sm:py-20 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="text-center max-w-[640px] mx-auto mb-10">
          <div className="inline-flex items-center gap-1.5 t-eyebrow text-[var(--accent-text)] mb-3">
            <Calculator className="w-3.5 h-3.5" />
            {sim.kicker}
          </div>
          <h2 className="font-heading text-[28px] sm:text-[38px] font-bold leading-[1.12] mb-3">
            {sim.title}
          </h2>
          <p className="text-[15.5px] text-[var(--text-secondary)]">
            {sim.subtitle}
          </p>
        </div>

        <div className="card p-6 sm:p-8 max-w-[1040px] mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-8 items-center">
            <div className="flex flex-col gap-5">
              <div>
                <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
                  {sim.q1}
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { id: "USA" as const, label: sim.usa },
                    { id: "CHINA" as const, label: sim.china },
                    { id: "UK" as const, label: sim.uk },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCountry(item.id)}
                      className={`py-2.5 px-3 rounded-[10px] text-[13.5px] font-semibold border cursor-pointer transition-all ${
                        country === item.id
                          ? "bg-[var(--accent)] text-white border-transparent"
                          : "bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-input)]"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
                  {sim.q2}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { id: "GRANT" as const, label: sim.grant },
                    { id: "TOP10" as const, label: sim.top10 },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setGoal(item.id)}
                      className={`py-2.5 px-3.5 rounded-[10px] text-[13.5px] font-semibold border cursor-pointer transition-all ${
                        goal === item.id
                          ? "bg-[var(--accent)] text-white border-transparent"
                          : "bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-input)]"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
                  {sim.q3}
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { id: "TECH" as const, label: sim.tech },
                    { id: "BIZ" as const, label: sim.biz },
                    { id: "SCIENCE" as const, label: sim.science },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFocus(item.id)}
                      className={`py-2.5 px-3 rounded-[10px] text-[13px] font-semibold border cursor-pointer transition-all ${
                        focus === item.id
                          ? "bg-[var(--accent)] text-white border-transparent"
                          : "bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-input)]"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-6 rounded-[14px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11.5px] font-bold uppercase text-[var(--accent-text)] flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5" />
                    {sim.recommended}
                  </span>
                  <h3 className="font-display text-[19px] font-bold mt-1">
                    {result.uni}
                  </h3>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono-num text-[32px] font-bold text-[var(--accent-text)] leading-none">
                    <NumberTicker value={result.chance} suffix="%" />
                  </div>
                  <span className="text-[11.5px] font-semibold text-[var(--success-text)]">
                    {f(sim.boost, { n: result.boost })}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[13px] text-[var(--text-secondary)]">
                <strong className="text-[var(--text-primary)]">{sim.funding}</strong>{" "}
                {result.grantNote}
              </div>

              <div className="text-[13px] text-[var(--text-secondary)]">
                <strong className="text-[var(--text-primary)]">{sim.nextStep}</strong>{" "}
                {result.action}
              </div>

              <Link href="/register" className="btn-chunky btn-chunky--primary w-full mt-1">
                {sim.cta}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

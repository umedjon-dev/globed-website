"use client";

import { motion } from "framer-motion";
import { ArrowRight, Calendar, Compass, FileCheck2, GraduationCap, Landmark, ListChecks, Moon, Sparkles, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AdmissionOrbit } from "@/components/AdmissionOrbit";
import { StreakCard, StreakRiskBanner } from "@/components/game/DashboardGameColumn";
import { EmptyState, ErrorState, Progress, Skeleton, Spinner, Tabs, UniMark } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useT, type Dict } from "@/i18n";
import { ApiError, admissionsApi, documentsApi, gamificationApi, targetsApi, universitiesApi } from "@/lib/api";
import { errorText, useApi } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { AIStrategyResponse, ReadinessAnalysis, TargetUniversityDetail, TargetWithRequirements } from "@/types/api";

type ReqCard = { key: string; label: string; value: string; status: "required" | "ok" | "muted" };

function requirementCards(r: TargetUniversityDetail, t: Dict, f: (s: string, v: Record<string, string | number>) => string, formatDate: (iso: string) => string, formatNumber: (n: number) => string): ReqCard[] {
  const q = t.targets.req;
  const tt = t.targets;
  const min = (v: unknown) => (v === null || v === undefined || v === "" ? null : f(tt.minValue, { v: String(Number(v)) }));
  const out: ReqCard[] = [];
  const push = (key: keyof typeof q, value: string | null, status: ReqCard["status"] = "required") => {
    if (value) out.push({ key, label: q[key], value, status });
  };
  push("gpa", min(r.min_gpa));
  push("sat", min(r.sat_min));
  push("act", min(r.act_min));
  push("ielts", min(r.ielts_min));
  push("toefl", min(r.toefl_min));
  push("hsk", r.hsk_level_min ? f(tt.minValue, { v: `HSK ${r.hsk_level_min}` }) : null);
  push("deadline", r.application_deadline ? formatDate(r.application_deadline) : tt.noDeadline, r.application_deadline ? "required" : "muted");
  push("tuition", r.tuition_usd ? `$${formatNumber(r.tuition_usd)}` : null, "muted");
  push("ranking", r.world_ranking ? `#${r.world_ranking}` : null, "muted");
  push("commonApp", r.common_app_required ? tt.required : tt.notRequired, r.common_app_required ? "required" : "muted");
  if (r.country === "CHINA" || r.csc_eligible) push("csc", r.csc_eligible ? tt.eligible : tt.notEligible, r.csc_eligible ? "ok" : "muted");
  if (r.study_plan_required) push("studyPlan", tt.required);
  push("focus", r.extracurricular_focus || null, "muted");
  return out;
}

export default function DashboardOverviewPage() {
  const { t, f, formatDate, formatNumber } = useT();
  const d = t.dashHome;
  const tt = t.targets;
  const label = (v: string | undefined | null) => (v && (t.strategyLabels as Record<string, string>)[v]) || v || "";
  const { profile } = useAuth();
  const targets = profile?.target_universities ?? [];
  const [picked, setSelected] = useState<number | null>(() => targets[0]?.id ?? profile?.target_university ?? null);
  // keep the selection valid when the list changes (e.g. after editing targets)
  const selected = targets.length && !targets.some((u) => u.id === picked) ? targets[0].id : picked;
  const [major, setMajor] = useState(() => profile?.desired_major || "Computer Science");
  const [majorApplied, setMajorApplied] = useState(major);

  const req = useApi(() => targetsApi.get(selected), `targets-${selected}-${profile?.preferred_language}`, selected !== null);
  const strategy = useApi<AIStrategyResponse>(
    () => universitiesApi.getAiStrategy({ university_id: selected, university_name: "", desired_major: majorApplied }),
    `strategy-${selected}-${majorApplied}-${profile?.preferred_language}`,
    Boolean(profile)
  );
  const overview = useApi(() => documentsApi.getOverview(), "dash-overview");
  const readiness = useApi<ReadinessAnalysis>(
    () => admissionsApi.readiness(),
    `dash-readiness-${profile?.preferred_language}`,
    Boolean(profile)
  );
  const [restNotice, setRestNotice] = useState<string | null>(null);
  const handleRestMode = async () => {
    try {
      const res = await gamificationApi.activateRestMode(2);
      setRestNotice(
        res.rest_mode_until
          ? `Rest Mode active until ${formatDate(res.rest_mode_until)} — streak (${res.current_streak}) protected.`
          : `Rest Mode updated (streak ${res.current_streak}).`
      );
    } catch {
      // Ignore transient rest-mode errors
    }
  };
  const current: TargetWithRequirements | undefined = req.data?.targets.find((x) => x.id === selected) ?? req.data?.targets[0];
  const cards = useMemo(
    () => (current ? requirementCards(current.requirements, t, f, (iso) => formatDate(iso), formatNumber) : []),
    [current, t, f, formatDate, formatNumber]
  );
  const s = strategy.data;

  if (!profile) return null;

  return (
    <>
      <StreakRiskBanner />
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-4 items-stretch">
          <div className="card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="flex items-start gap-3.5">
              <span className="w-11 h-11 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)] grid place-items-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </span>
              <div className="grid gap-0.5">
                <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-text)]">
                  {d.lessonsProgramTag}
                </span>
                <h2 className="text-[17px] font-semibold tracking-tight text-[var(--text-primary)]">
                  {d.lessonsCardTitle}
                </h2>
                <p className="text-[13px] text-[var(--text-secondary)]">
                  {d.lessonsCardDesc}
                </p>
              </div>
            </div>
            <Link href="/dashboard/lessons" className="btn-chunky btn-chunky--primary shrink-0">
              {d.lessonsCta}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <StreakCard />
        </div>
        <div className="flex flex-col gap-6 min-w-0">
          {/* University switcher */}
          {targets.length > 0 ? (
            <div className="grid gap-2 min-w-0">
              <span className="t-eyebrow">{tt.switcher}</span>
              <Tabs<string>
                value={String(selected ?? "")}
                onChange={(v) => setSelected(Number(v))}
                label={tt.switcher}
                options={targets.map((u) => ({
                  value: String(u.id),
                  label: (
                    <span className="inline-flex items-center gap-2 max-w-[220px]">
                      <UniMark name={u.name} logo={u.logo_url} size="sm" />
                      <span className="truncate-1">{u.name}</span>
                    </span>
                  ),
                }))}
              />
            </div>
          ) : (
            <div className="card">
              <EmptyState
                icon={Landmark}
                title={tt.emptyTitle}
                description={tt.emptyText}
                action={
                  <Link href={profile.onboarding_completed ? "/dashboard/profile/edit#targets" : "/onboarding"} className="btn-chunky btn-chunky--primary">
                    {tt.emptyCta}
                  </Link>
                }
              />
            </div>
          )}

          {/* Boarding pass: next step */}
          {strategy.loading && !s ? (
            <Skeleton className="h-[188px] !rounded-[14px]" />
          ) : strategy.error && !s ? (
            <div className="card">
              <ErrorState message={errorText(strategy.error, d.errStrategy)} onRetry={strategy.reload} />
            </div>
          ) : s ? (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="ticket ticket--ink" style={{ ["--tear-bg" as string]: "var(--bg-canvas)" }}>
              <div className="ticket__main grid gap-4">
                <span className="t-eyebrow text-[var(--accent-text)]">{tt.nextStep}</span>
                <h2 className="t-h2 [overflow-wrap:anywhere]">{s.next_best_action}</h2>
                <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
                  <div className="ticket-field">
                    <span className="ticket-field__k">{tt.switcher}</span>
                    <span className="ticket-field__v truncate-1">{s.university_name}</span>
                  </div>
                  <div className="ticket-field">
                    <span className="ticket-field__k">{tt.deadline}</span>
                    <span className="ticket-field__v mono uppercase">
                      {current?.requirements.application_deadline ? formatDate(current.requirements.application_deadline, { day: "2-digit", month: "short" }) : "—"}
                    </span>
                  </div>
                  <div className="ticket-field">
                    <span className="ticket-field__k">{tt.major}</span>
                    <span className="ticket-field__v truncate-1">{s.desired_major}</span>
                  </div>
                </div>
              </div>
              <div className="ticket__stub">
                <div className="ticket-field">
                  <span className="ticket-field__k">{tt.chance}</span>
                  <span className="ticket-code">{Math.round(s.admission_chance)}%</span>
                  <span className="t-caption">{label(s.fit_verdict)}</span>
                </div>
                <Link href="/dashboard/diagnostics" className="btn-chunky btn-chunky--primary btn-chunky--sm btn-arrow">
                  {d.takeTest} <ArrowRight />
                </Link>
              </div>
            </motion.div>
          ) : null}

          {/* Major + recalc */}
          <form
            className="card card-pad grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] items-end"
            onSubmit={(e) => {
              e.preventDefault();
              setMajorApplied(major.trim() || "Computer Science");
            }}
          >
            <label className="field min-w-0">
              <span className="field-label">{d.major}</span>
              <div className="input-group">
                <span className="input-addon input-addon--start">
                  <GraduationCap aria-hidden="true" />
                </span>
                <input className="input" value={major} onChange={(e) => setMajor(e.target.value)} placeholder="Computer Science & AI" />
              </div>
            </label>
            <button type="submit" className="btn-chunky btn-chunky--secondary" disabled={strategy.loading}>
              {strategy.loading ? <Spinner /> : <Compass className="w-4 h-4" />}
              {strategy.loading ? d.calculating : tt.analyze}
            </button>
          </form>

          {/* Official requirements for the selected university */}
          {selected !== null && (
            <section className="grid gap-3 min-w-0">
              <div className="between flex-wrap">
                <h2 className="t-h3 flex items-center gap-2 min-w-0">
                  <ListChecks className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span className="truncate-1">
                    {tt.requirementsFor}
                    {current ? ` · ${current.name}` : ""}
                  </span>
                </h2>
                {current?.match && <span className="pill pill--accent pill--mono">{tt.match} {current.match.match_score}%</span>}
              </div>
              {req.error && !req.data ? (
                <div className="card">
                  <ErrorState message={errorText(req.error, tt.reqError)} onRetry={req.reload} />
                </div>
              ) : !req.data ? (
                <div className="req-grid" aria-busy="true">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-[112px] !rounded-[14px]" />
                  ))}
                </div>
              ) : (
                <>
                  <div className="req-grid">
                    {cards.map((c) => (
                      <div key={c.key} className="card req-card">
                        <div className="req-card__head">
                          <span className="t-eyebrow">{c.label}</span>
                        </div>
                        <div className="t-h4 [overflow-wrap:anywhere]">{c.value}</div>
                        <div className="req-card__foot">
                          <span className={cn("pill pill--sm", c.status === "required" ? "pill--warning" : c.status === "ok" ? "pill--success" : "")}>
                            {c.status === "required" ? tt.required : c.status === "ok" ? tt.eligible : "—"}
                          </span>
                          {c.key === "deadline" && <Calendar className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />}
                        </div>
                      </div>
                    ))}
                  </div>
                  {current?.match && (current.match.gaps.length > 0 || current.match.matched_criteria.length > 0) && (
                    <div className="grid gap-3 md:grid-cols-2 items-stretch">
                      {current.match.matched_criteria.length > 0 && (
                        <div className="card req-card">
                          <span className="t-eyebrow text-[var(--success-text)]">{tt.matched}</span>
                          <ul className="grid gap-1.5 t-small sec2">
                            {current.match.matched_criteria.map((x, i) => (
                              <li key={i}>✓ {x}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {current.match.gaps.length > 0 && (
                        <div className="card req-card">
                          <span className="t-eyebrow text-[var(--danger-text)]">{tt.gaps}</span>
                          <ul className="grid gap-1.5 t-small sec2">
                            {current.match.gaps.map((x, i) => (
                              <li key={i}>• {x}</li>
                            ))}
                          </ul>
                          {current.match.recommendation && <p className="req-card__foot t-small">{current.match.recommendation}</p>}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {/* Personal checklist from the AI strategy */}
          {s && s.personalized_requirements.length > 0 && (
            <section className="grid gap-3">
              <h2 className="t-h3">{tt.checklist}</h2>
              <div className="req-grid">
                {s.personalized_requirements.map((r, idx) => {
                  const st = (r.status || "").toLowerCase();
                  const met = st === "met" || st === "strong" || st.includes("ready");
                  return (
                    <div key={idx} className="card req-card">
                      <span className="t-eyebrow">{r.category}</span>
                      <div className="font-semibold text-[15px] [overflow-wrap:anywhere]">{r.requirement}</div>
                      <div className="req-card__foot">
                        <span className={cn("pill pill--sm", met ? "pill--success" : "pill--warning")}>{label(r.status)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Telemetry */}
          {overview.data && (
            <section className="stat-grid">
              <Link href="/dashboard/lessons" className="stat-card no-underline text-inherit hover:border-[var(--border-input)]">
                <span className="stat-card__label">
                  {d.statLessonsDone} <GraduationCap aria-hidden="true" />
                </span>
                <span className="stat-card__value">{overview.data.modules_completed}</span>
              </Link>
              <Link href="/dashboard/mentor" className="stat-card no-underline text-inherit hover:border-[var(--border-input)]">
                <span className="stat-card__label">
                  {d.statEssaysChecked} <Compass aria-hidden="true" />
                </span>
                <span className="stat-card__value">{overview.data.essays_count}</span>
              </Link>
              <Link href="/dashboard/documents" className="stat-card no-underline text-inherit hover:border-[var(--border-input)]">
                <span className="stat-card__label">
                  {d.documents} <FileCheck2 aria-hidden="true" />
                </span>
                <span className="stat-card__value">
                  {overview.data.documents_ready} / {overview.data.documents_total}
                </span>
              </Link>
              <Link href="/dashboard/speaking" className="stat-card no-underline text-inherit hover:border-[var(--border-input)]">
                <span className="stat-card__label">
                  {d.testsSpeech} <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="stat-card__value">
                  {overview.data.diagnostics_count} / {overview.data.speaking_count}
                </span>
              </Link>
            </section>
          )}

          {readiness.data && (
            <section className="card card-pad grid gap-4">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <div className="t-eyebrow text-[var(--accent-text)] flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5" />
                    {t.readinessCard.title}
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-mono-num text-[28px] font-bold text-[var(--text-primary)]">
                      {readiness.data.overall_percent}%
                    </span>
                    <span className="text-[12.5px] text-[var(--text-secondary)]">
                      {readiness.data.disclaimer}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Link href="/dashboard/universities?tab=discover" className="btn-chunky btn-chunky--secondary btn-chunky--sm">
                    <Compass className="w-3.5 h-3.5" />
                    {t.discover.tabLabel}
                  </Link>
                  <button type="button" onClick={handleRestMode} className="btn-chunky btn-chunky--secondary btn-chunky--sm">
                    <Moon className="w-3.5 h-3.5" />
                    Rest Mode
                  </button>
                  <Link href={readiness.data.next_best_action.route} className="btn-chunky btn-chunky--primary btn-chunky--sm">
                    <Sparkles className="w-3.5 h-3.5" />
                    {readiness.data.next_best_action.label}
                  </Link>
                </div>
              </div>

              {restNotice && (
                <div className="banner banner--info text-[13px]">{restNotice}</div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 min-w-0">
                {[
                  { key: t.readinessCard.academics, val: readiness.data.components.academics },
                  { key: t.readinessCard.exams, val: readiness.data.components.exams_and_language },
                  { key: t.readinessCard.essays, val: readiness.data.components.essays },
                  { key: t.readinessCard.docs, val: readiness.data.components.documents_and_vault },
                  { key: t.readinessCard.portfolio, val: readiness.data.components.portfolio_and_targets },
                ].map((axis) => (
                  <div key={axis.key} className="min-w-0 overflow-hidden p-2.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] grid gap-1.5">
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="text-[var(--text-secondary)] truncate">{axis.key}</span>
                      <span className="font-mono-num font-bold">{axis.val}%</span>
                    </div>
                    <Progress value={axis.val} />
                  </div>
                ))}
              </div>

              {readiness.data.missing_data.length > 0 && (
                <div className="text-[12.5px] text-[var(--text-secondary)] flex flex-wrap gap-1.5 items-center">
                  <span className="font-semibold text-[var(--text-primary)]">{t.readinessCard.missingLabel}</span>
                  {readiness.data.missing_data.map((m) => (
                    <span key={m} className="pill pill--sm">
                      {m}
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}

          {s && (
            <div className="grid grid-cols-1 2xl:grid-cols-[1.05fr_0.95fr] gap-6 items-start">
              <div className="card card-pad">
                <AdmissionOrbit
                  universityName={s.university_name}
                  desiredMajor={s.desired_major}
                  admissionChance={s.admission_chance}
                  fitVerdict={label(s.fit_verdict)}
                  axes={s.axes}
                />
              </div>
              <section className="card card-pad grid gap-4">
                {s.strengths.length > 0 && (
                  <div>
                    <div className="t-eyebrow text-[var(--success-text)] mb-2">{d.strengths}</div>
                    <ul className="grid gap-1.5 t-small sec2">
                      {s.strengths.slice(0, 3).map((x, i) => (
                        <li key={i}>• {x}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {s.weak_points.length > 0 && (
                  <div className="pt-4 border-t border-[var(--border-subtle)]">
                    <div className="t-eyebrow text-[var(--danger-text)] mb-2">{d.toImprove}</div>
                    <ul className="grid gap-1.5 t-small sec2">
                      {s.weak_points.slice(0, 3).map((x, i) => (
                        <li key={i}>• {x}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="row pt-2">
                  <Link href="/dashboard/diagnostics" className="btn-chunky btn-chunky--primary btn-chunky--sm">
                    {d.takeTest}
                  </Link>
                  <Link href="/dashboard/speaking" className="btn-chunky btn-chunky--secondary btn-chunky--sm">
                    {d.voiceTrainer}
                  </Link>
                </div>
              </section>
            </div>
          )}

          {s && s.roadmap.length > 0 && (
            <section className="grid gap-3">
              <h2 className="t-h3 flex items-center gap-2">
                <Compass className="w-5 h-5" aria-hidden="true" />
                {d.roadmap}
              </h2>
              <div className="req-grid">
                {s.roadmap.map((phase, idx) => (
                  <div key={idx} className="card req-card">
                    <div className="req-card__head justify-between">
                      <span className="pill pill--accent pill--sm pill--mono">{phase.phase || `0${idx + 1}`}</span>
                      <span className="t-caption mono">{phase.timeframe}</span>
                    </div>
                    <h3 className="t-h4">{phase.title}</h3>
                    <ul className="grid gap-1 text-[13px] sec2">
                      {(phase.tasks || []).map((task, i) => (
                        <li key={i}>• {task}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}
          {strategy.error instanceof ApiError && s && <p className="t-caption">{errorText(strategy.error, d.errStrategy)}</p>}
        </div>

      </div>
    </>
  );
}

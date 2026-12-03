"use client";

import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  CircleDot,
  Clock,
  GraduationCap,
  HelpCircle,
  ListChecks,
  Lock,
  RotateCcw,
  Target,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyState, ErrorState, Modal, PageHeader, Progress, Spinner } from "@/components/ui";
import { DICTS, getStoredLocale, useT } from "@/i18n";
import { preparationApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { ModuleStatus, PrepModule, PrepTrack } from "@/types/api";

type LessonStep = "theory" | "practice" | "quiz";

function LessonPlayerModal({
  module,
  trackTitle,
  locked,
  onClose,
  onStatusChange,
  onCompleted,
}: {
  module: PrepModule | null;
  trackTitle: string;
  locked: boolean;
  onClose: () => void;
  onStatusChange: (moduleId: number, status: ModuleStatus) => void;
  onCompleted: (title: string) => void;
}) {
  const { t, f } = useT();
  const L = t.lessons;
  const [step, setStep] = useState<LessonStep>("theory");
  const [checkedActions, setCheckedActions] = useState<Record<number, boolean>>({});
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizChecked, setQuizChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!module || locked || module.user_status !== "NOT_STARTED") return;
    preparationApi
      .updateModuleProgress(module.id, "IN_PROGRESS")
      .then(() => onStatusChange(module.id, "IN_PROGRESS"))
      .catch(() => {
        // Non-blocking: progress can still be saved when completing the lesson
      });
  }, [locked, module, onStatusChange]);

  if (!module) return null;

  const stepMeta: { id: LessonStep; num: number; label: string }[] = [
    { id: "theory", num: 1, label: L.stepTheory },
    { id: "practice", num: 2, label: L.stepPractice },
    { id: "quiz", num: 3, label: L.stepQuiz },
  ];

  const paragraphs = (module.content_summary || "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const actionItems = Array.isArray(module.action_items) ? module.action_items : [];
  const questions = Array.isArray(module.quiz_questions) ? module.quiz_questions : [];

  const allQuestionsAnswered =
    questions.length === 0 || questions.every((_, idx) => selectedAnswers[idx] !== undefined);
  const correctCount = questions.reduce(
    (acc, q, idx) => (selectedAnswers[idx] === q.correct_index ? acc + 1 : acc),
    0
  );
  const quizPassed = questions.length === 0 || (quizChecked && correctCount === questions.length);

  const toggleAction = (idx: number) => {
    setCheckedActions((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleComplete = async () => {
    if (locked) return;
    setSaving(true);
    setSaveError(null);
    try {
      await preparationApi.updateModuleProgress(module.id, "COMPLETED");
      onStatusChange(module.id, "COMPLETED");
      onCompleted(module.title);
      onClose();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : DICTS[getStoredLocale()].lessons.errSave);
    } finally {
      setSaving(false);
    }
  };

  const handleResetQuiz = () => {
    setSelectedAnswers({});
    setQuizChecked(false);
  };

  return (
    <Modal open={!!module} onClose={onClose} label={module.title} className="!max-w-[740px] !p-0">
      <div className="flex flex-col max-h-[86vh]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-start justify-between gap-4">
          <div className="grid gap-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[12px] font-semibold text-[var(--accent-text)] bg-[var(--accent-soft)] px-2.5 py-0.5 rounded-full">
                {trackTitle}
              </span>
              <span className="pill pill--sm">{module.topic}</span>
              <span className="inline-flex items-center gap-1 text-[12px] text-[var(--text-tertiary)]">
                <Clock className="w-3.5 h-3.5" />
                {f(L.minutes, { n: module.estimated_minutes })}
              </span>
            </div>
            <h2 className="t-h2 mt-1 truncate">{module.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={L.closeLesson}
            className="w-9 h-9 rounded-lg border border-[var(--border-subtle)] grid place-items-center text-[var(--text-secondary)] hover:bg-[var(--bg-sunken)] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Step Stepper */}
        <div className="px-6 py-3 border-b border-[var(--border-muted)] bg-[var(--bg-canvas)] flex items-center gap-2 sm:gap-4 overflow-x-auto">
          {stepMeta.map((item, idx) => {
            const active = step === item.id;
            const currentIdx = stepMeta.findIndex((s) => s.id === step);
            const passed = idx < currentIdx || (item.id === "quiz" && module.user_status === "COMPLETED");
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setStep(item.id)}
                className={cn(
                  "flex items-center gap-2 text-[13px] font-semibold whitespace-nowrap px-3 py-1.5 rounded-lg transition-colors",
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-sunken)]"
                )}
              >
                <span
                  className={cn(
                    "w-5 h-5 rounded-full text-[11px] font-bold grid place-items-center",
                    active
                      ? "bg-[var(--accent)] text-white"
                      : passed
                        ? "bg-[var(--success)] text-white"
                        : "bg-[var(--bg-sunken)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                  )}
                >
                  {passed && !active ? <Check className="w-3 h-3" strokeWidth={2.5} /> : item.num}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="px-6 py-6 overflow-y-auto flex-1 grid gap-5 content-start">
          {saveError && (
            <div className="p-3 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] text-[var(--danger)] text-[13px] font-medium">
              {saveError}
            </div>
          )}

          {step === "theory" && (
            <div className="grid gap-4">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
                <BookOpen className="w-4 h-4 text-[var(--accent-text)]" />
                {L.theoryHeader}
              </div>
              <div className="grid gap-4 text-[15px] leading-[1.7] text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5">
                {paragraphs.length > 0 ? (
                  paragraphs.map((p, idx) => <p key={idx}>{p}</p>)
                ) : (
                  <p className="text-[var(--text-secondary)]">{L.theoryEmpty}</p>
                )}
              </div>
            </div>
          )}

          {step === "practice" && (
            <div className="grid gap-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
                  <ListChecks className="w-4 h-4 text-[var(--accent-text)]" />
                  {L.practiceHeader}
                </div>
                {actionItems.length > 0 && (
                  <span className="text-[12px] font-medium text-[var(--text-secondary)]">
                    {f(L.practiceCheckedOf, {
                      done: Object.values(checkedActions).filter(Boolean).length,
                      total: actionItems.length,
                    })}
                  </span>
                )}
              </div>
              <p className="text-[14px] text-[var(--text-secondary)]">{L.practiceDesc}</p>
              {actionItems.length > 0 ? (
                <ul className="grid gap-2.5">
                  {actionItems.map((item, idx) => {
                    const checked = !!checkedActions[idx];
                    return (
                      <li key={idx}>
                        <button
                          type="button"
                          onClick={() => toggleAction(idx)}
                          className={cn(
                            "w-full text-left flex items-start gap-3 p-4 rounded-xl border transition-colors",
                            checked
                              ? "border-[var(--accent)] bg-[var(--accent-soft)]/50"
                              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5 w-5 h-5 rounded-md border grid place-items-center shrink-0 transition-colors",
                              checked
                                ? "bg-[var(--accent)] border-[var(--accent)] text-white"
                                : "border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                            )}
                          >
                            {checked && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                          </span>
                          <span className={cn("text-[14px] leading-relaxed", checked && "text-[var(--text-primary)] font-medium")}>
                            {item}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[14px] text-[var(--text-secondary)]">
                  {L.practiceEmpty}
                </div>
              )}
            </div>
          )}

          {step === "quiz" && (
            <div className="grid gap-5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
                  <HelpCircle className="w-4 h-4 text-[var(--accent-text)]" />
                  {L.quizHeader}
                </div>
                {quizChecked && questions.length > 0 && (
                  <span
                    className={cn(
                      "pill pill--sm",
                      quizPassed ? "pill--accent" : "border-[var(--danger)] text-[var(--danger)]"
                    )}
                  >
                    {f(L.quizScore, { ok: correctCount, total: questions.length })}
                  </span>
                )}
              </div>

              {questions.length === 0 ? (
                <div className="p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[14px] text-[var(--text-secondary)]">
                  {f(L.quizNoQuestions, { title: module.title })}
                </div>
              ) : (
                <div className="grid gap-4">
                  {questions.map((q, qIdx) => {
                    const picked = selectedAnswers[qIdx];
                    const isRight = picked === q.correct_index;
                    return (
                      <div
                        key={qIdx}
                        className="p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] grid gap-3"
                      >
                        <div className="text-[15px] font-semibold leading-snug">
                          {qIdx + 1}. {q.prompt}
                        </div>
                        <div className="grid gap-2">
                          {q.options.map((opt, optIdx) => {
                            const selected = picked === optIdx;
                            const showCorrect = quizChecked && optIdx === q.correct_index;
                            const showWrong = quizChecked && selected && !isRight;
                            return (
                              <button
                                key={optIdx}
                                type="button"
                                disabled={quizChecked}
                                onClick={() => setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                                className={cn(
                                  "w-full text-left px-4 py-3 rounded-lg border text-[14px] flex items-center gap-3 transition-colors",
                                  showCorrect
                                    ? "border-[var(--success)] bg-[var(--success-soft)] text-[var(--text-primary)] font-medium"
                                    : showWrong
                                      ? "border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]"
                                      : selected
                                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] font-medium"
                                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]"
                                )}
                              >
                                <span
                                  className={cn(
                                    "w-6 h-6 rounded-md text-[12px] font-semibold grid place-items-center shrink-0 border",
                                    showCorrect
                                      ? "bg-[var(--success)] border-[var(--success)] text-white"
                                      : showWrong
                                        ? "bg-[var(--danger)] border-[var(--danger)] text-white"
                                        : selected
                                          ? "bg-[var(--accent)] border-[var(--accent)] text-white"
                                          : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                                  )}
                                >
                                  {String.fromCharCode(65 + optIdx)}
                                </span>
                                <span className="flex-1">{opt}</span>
                              </button>
                            );
                          })}
                        </div>
                        {quizChecked && q.explanation && (
                          <div className="text-[13px] leading-relaxed text-[var(--text-secondary)] bg-[var(--bg-canvas)] px-3.5 py-2.5 rounded-lg border border-[var(--border-muted)]">
                            <span className="font-semibold text-[var(--text-primary)]">{L.explanation} </span>
                            {q.explanation}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between gap-3 flex-wrap">
          {step === "theory" ? (
            <>
              <span className="text-[12px] text-[var(--text-tertiary)]">{L.step1Of3}</span>
              <button type="button" className="btn-chunky btn-chunky--primary" onClick={() => setStep("practice")}>
                {L.nextPractice}
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          ) : step === "practice" ? (
            <>
              <button type="button" className="btn-chunky btn-chunky--secondary" onClick={() => setStep("theory")}>
                <ArrowLeft className="w-4 h-4" />
                {L.backTheory}
              </button>
              <button type="button" className="btn-chunky btn-chunky--primary" onClick={() => setStep("quiz")}>
                {L.nextQuiz}
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn-chunky btn-chunky--secondary" onClick={() => setStep("practice")}>
                <ArrowLeft className="w-4 h-4" />
                {L.backPractice}
              </button>
              <div className="flex items-center gap-2.5 flex-wrap">
                {questions.length > 0 && !quizChecked && (
                  <button
                    type="button"
                    disabled={!allQuestionsAnswered}
                    className="btn-chunky btn-chunky--primary"
                    onClick={() => setQuizChecked(true)}
                  >
                    {L.checkAnswers}
                  </button>
                )}
                {questions.length > 0 && quizChecked && !quizPassed && (
                  <button type="button" className="btn-chunky btn-chunky--secondary" onClick={handleResetQuiz}>
                    <RotateCcw className="w-4 h-4" />
                    {L.retryQuiz}
                  </button>
                )}
                {quizPassed && (
                  <button
                    type="button"
                    disabled={saving}
                    className="btn-chunky btn-chunky--primary"
                    onClick={handleComplete}
                  >
                    {saving ? <Spinner className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                    {module.user_status === "COMPLETED" ? L.lessonDoneUpdate : L.finishLesson}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

export function LessonsWorkspace() {
  const { t, f } = useT();
  const L = t.lessons;
  const [tracks, setTracks] = useState<PrepTrack[]>([]);
  const [weakTopics, setWeakTopics] = useState<string[]>([]);
  const [targetCountry, setTargetCountry] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSelection, setActiveSelection] = useState<{ module: PrepModule; trackTitle: string; locked: boolean } | null>(null);
  const [filterMode, setFilterMode] = useState<"all" | "recommended" | "completed">("all");
  const [completedBanner, setCompletedBanner] = useState<string | null>(null);

  const loadTracks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await preparationApi.getTracks();
      setTracks(res.tracks ?? []);
      setWeakTopics(res.weak_topics ?? []);
      setTargetCountry(res.target_country ?? "");
    } catch (e) {
      setError(e instanceof Error ? e.message : DICTS[getStoredLocale()].lessons.errLoad);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    preparationApi
      .getTracks()
      .then((res) => {
        if (cancelled) return;
        setTracks(res.tracks ?? []);
        setWeakTopics(res.weak_topics ?? []);
        setTargetCountry(res.target_country ?? "");
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : DICTS[getStoredLocale()].lessons.errLoad);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleStatusChange = useCallback((moduleId: number, status: ModuleStatus) => {
    setTracks((prev) =>
      prev.map((track) => ({
        ...track,
        modules: track.modules.map((m) => (m.id === moduleId ? { ...m, user_status: status } : m)),
      }))
    );
    setActiveSelection((prev) =>
      prev && prev.module.id === moduleId ? { ...prev, module: { ...prev.module, user_status: status } } : prev
    );
  }, []);

  const stats = useMemo(() => {
    let total = 0;
    let completed = 0;
    let totalMinutes = 0;
    for (const track of tracks) {
      for (const m of track.modules) {
        total += 1;
        totalMinutes += m.estimated_minutes || 0;
        if (m.user_status === "COMPLETED") completed += 1;
      }
    }
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, percent, totalMinutes };
  }, [tracks]);

  const weakSet = useMemo(() => new Set(weakTopics.map((w) => w.toLowerCase())), [weakTopics]);

  const filteredTracks = useMemo(() => {
    return tracks
      .map((track) => {
        const modules = [...track.modules]
          .sort((a, b) => a.order - b.order)
          .filter((m) => {
            if (filterMode === "completed") return m.user_status === "COMPLETED";
            if (filterMode === "recommended") {
              return weakSet.size === 0 || weakSet.has(m.topic.toLowerCase());
            }
            return true;
          });
        return { ...track, modules };
      })
      .filter((tr) => tr.modules.length > 0);
  }, [tracks, filterMode, weakSet]);

  if (loading) {
    return (
      <div className="min-w-0 grid gap-6">
        <PageHeader icon={BookOpen} title={L.title} subtitle={L.loadingSubtitle} />
        <div className="card card-pad grid gap-4">
          <div className="h-5 w-48 rounded bg-[var(--bg-sunken)] animate-pulse" />
          <div className="h-3 w-full rounded bg-[var(--bg-sunken)] animate-pulse" />
          <div className="grid sm:grid-cols-2 gap-3 mt-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 rounded-xl bg-[var(--bg-sunken)] animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-w-0">
        <ErrorState message={error} onRetry={loadTracks} />
      </div>
    );
  }

  return (
    <div className="min-w-0 grid gap-6">
      <PageHeader
        icon={BookOpen}
        title={L.title}
        subtitle={L.subtitle}
        actions={
          <div className="flex items-center gap-2">
            {targetCountry && (
              <span className="pill pill--accent">
                <GraduationCap className="w-3.5 h-3.5" />
                {f(L.countryFocus, { country: targetCountry })}
              </span>
            )}
          </div>
        }
      />

      {/* Overall progress overview */}
      <section className="card card-pad grid gap-4">
        <div className="flex items-start sm:items-center justify-between gap-4 flex-wrap">
          <div className="grid gap-1">
            <span className="t-eyebrow">{L.overallProgress}</span>
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <span className="text-[24px] font-bold tracking-tight">
                {f(L.completedOfTotal, { done: stats.completed, total: stats.total })}
              </span>
              <span className="text-[13px] text-[var(--text-secondary)]">
                {f(L.statsSummary, { pct: stats.percent, mins: stats.totalMinutes })}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 bg-[var(--bg-canvas)] p-1 rounded-xl border border-[var(--border-subtle)]">
            {[
              { id: "all" as const, label: L.filterAll },
              { id: "recommended" as const, label: L.filterPriority },
              { id: "completed" as const, label: L.filterCompleted },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors",
                  filterMode === tab.id
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs border border-[var(--border-subtle)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        <Progress value={stats.percent} label={L.overallProgress} />
        {weakTopics.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap text-[12px] text-[var(--text-secondary)] pt-1">
            <span className="font-semibold text-[var(--text-primary)] inline-flex items-center gap-1">
              <Target className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              {L.weakTopicsLabel}
            </span>
            {weakTopics.map((topic) => (
              <span key={topic} className="pill pill--sm">
                {topic}
              </span>
            ))}
          </div>
        )}
      </section>

      {completedBanner && (
        <div className="rounded-xl border border-[var(--success)]/35 bg-[var(--success-soft)] px-4 py-3 flex items-center justify-between gap-3 text-[13.5px]">
          <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
            <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" />
            <span>{f(L.bannerDone, { title: completedBanner })}</span>
          </div>
          <button
            type="button"
            onClick={() => setCompletedBanner(null)}
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            aria-label={L.hideBanner}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tracks & Modules */}
      {filteredTracks.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={L.emptyTitle}
          description={L.emptyDesc}
          action={
            filterMode !== "all" ? (
              <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--sm" onClick={() => setFilterMode("all")}>
                {L.showAll}
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-5">
          {filteredTracks.map((track) => {
            const totalMods = track.modules.length;
            const doneMods = track.modules.filter((m) => m.user_status === "COMPLETED").length;
            const pct = totalMods > 0 ? Math.round((doneMods / totalMods) * 100) : 0;
            const locked = Boolean(track.is_locked);

            return (
              <section key={track.id} className="card card-pad grid gap-4">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="grid gap-1 max-w-[720px]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="t-h2">{track.title}</h2>
                      {track.target_country && track.target_country !== "ALL" && (
                        <span className="pill pill--sm">{track.target_country}</span>
                      )}
                      {locked && (
                        <span className="pill pill--sm pill--warning inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          {L.proOnlyBadge}
                        </span>
                      )}
                    </div>
                    {track.description && <p className="t-small sec2">{track.description}</p>}
                  </div>
                  <div className="grid gap-1.5 min-w-[160px] text-right">
                    <span className="text-[13px] font-semibold">
                      {f(L.trackDoneOfTotal, { done: doneMods, total: totalMods })}
                    </span>
                    <Progress value={pct} small label={track.title} />
                  </div>
                </div>

                {locked && (
                  <div className="rounded-xl border border-[var(--warning)]/35 bg-[var(--warning-soft)] px-4 py-3 flex items-center justify-between gap-3 flex-wrap text-[13px]">
                    <span className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)]">
                      <Lock className="w-4 h-4 text-[var(--warning)] shrink-0" />
                      {L.proLockNote}
                    </span>
                    <Link href="/dashboard/settings#subscription" className="btn-chunky btn-chunky--primary btn-chunky--sm shrink-0">
                      {L.unlockPro}
                    </Link>
                  </div>
                )}

                <div className="grid gap-3">
                  {track.modules.map((mod, idx) => {
                    const isDone = mod.user_status === "COMPLETED";
                    const isInProgress = mod.user_status === "IN_PROGRESS";
                    const isRecommended = weakSet.has(mod.topic.toLowerCase());
                    const quizCount = Array.isArray(mod.quiz_questions) ? mod.quiz_questions.length : 0;

                    return (
                      <div
                        key={mod.id}
                        className={cn(
                          "rounded-xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors",
                          locked
                            ? "border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 opacity-85"
                            : isDone
                              ? "border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70"
                              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/50"
                        )}
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div
                            className={cn(
                              "w-10 h-10 rounded-xl grid place-items-center text-[13px] font-bold shrink-0 border",
                              locked
                                ? "bg-[var(--bg-sunken)] border-[var(--border-subtle)] text-[var(--text-tertiary)]"
                                : isDone
                                  ? "bg-[var(--success-soft)] border-[var(--success)]/30 text-[var(--success)]"
                                  : isInProgress
                                    ? "bg-[var(--accent-soft)] border-[var(--accent)]/30 text-[var(--accent-text)]"
                                    : "bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                            )}
                          >
                            {locked ? (
                              <Lock className="w-4 h-4" />
                            ) : isDone ? (
                              <CheckCircle2 className="w-5 h-5" />
                            ) : (
                              String(idx + 1).padStart(2, "0")
                            )}
                          </div>

                          <div className="grid gap-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-[15px] font-semibold text-[var(--text-primary)] leading-snug">
                                {mod.title}
                              </h3>
                              {isRecommended && !isDone && !locked && (
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)]">
                                  {L.recommended}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 flex-wrap text-[12px] text-[var(--text-secondary)]">
                              <span>{mod.topic}</span>
                              <span>•</span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5" />
                                {f(L.minutes, { n: mod.estimated_minutes })}
                              </span>
                              {quizCount > 0 && (
                                <>
                                  <span>•</span>
                                  <span>{f(L.quizCount, { n: quizCount })}</span>
                                </>
                              )}
                              {isInProgress && !locked && (
                                <>
                                  <span>•</span>
                                  <span className="inline-flex items-center gap-1 text-[var(--accent-text)] font-medium">
                                    <CircleDot className="w-3.5 h-3.5" />
                                    {L.inProgress}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 sm:shrink-0">
                          {locked ? (
                            <Link
                              href="/dashboard/settings#subscription"
                              className="btn-chunky btn-chunky--secondary btn-chunky--sm w-full sm:w-auto"
                            >
                              <Lock className="w-3.5 h-3.5" />
                              {L.btnLocked}
                            </Link>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setActiveSelection({ module: mod, trackTitle: track.title, locked: false })}
                              className={cn(
                                "btn-chunky btn-chunky--sm w-full sm:w-auto",
                                isDone ? "btn-chunky--secondary" : "btn-chunky--primary"
                              )}
                            >
                              {isDone ? L.btnRepeat : isInProgress ? L.btnContinue : L.btnStart}
                              <ArrowRight className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <LessonPlayerModal
        key={activeSelection?.module.id ?? "closed"}
        module={activeSelection?.module ?? null}
        trackTitle={activeSelection?.trackTitle ?? ""}
        locked={activeSelection?.locked ?? false}
        onClose={() => setActiveSelection(null)}
        onStatusChange={handleStatusChange}
        onCompleted={(title) => setCompletedBanner(title)}
      />
    </div>
  );
}

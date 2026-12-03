"use client";

import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Crown,
  FlaskConical,
  Lock,
  ShieldAlert,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { ProgressBar } from "@/components/ProgressBar";
import { NumberTicker } from "@/components/magicui/NumberTicker";
import { PageHeader } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { ApiError, diagnosticsApi } from "@/lib/api";
import type {
  CheckpointSubmitResponse,
  DiagnosticAttempt,
  DiagnosticTestDetail,
  DiagnosticTestListItem,
  QuestionReviewItem,
} from "@/types/api";
import { DICTS, getStoredLocale, useT, type Dict } from "@/i18n";
import { useRouter } from "next/navigation";

/** Current-locale strings for callbacks (avoids re-creating memoised handlers on locale change). */
const msg = () => DICTS[getStoredLocale()].diag;

function getLevelLabel(scorePercent: number, dg: Dict["diag"]): string {
  if (scorePercent >= 85) return dg.lvlAdvanced;
  if (scorePercent >= 65) return dg.lvlUpper;
  if (scorePercent >= 45) return dg.lvlInter;
  return dg.lvlFound;
}

function DiagnosticsContent() {
  const { profile } = useAuth();
  const router = useRouter();
  const { t, f } = useT();
  const dg = t.diag;
  const searchParams = useSearchParams();
  const autostartParam = searchParams.get("autostart") === "1";

  const [tests, setTests] = useState<DiagnosticTestListItem[]>([]);
  const [attempts, setAttempts] = useState<DiagnosticAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTest, setActiveTest] = useState<DiagnosticTestDetail | null>(null);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [selectedAttempt, setSelectedAttempt] = useState<DiagnosticAttempt | null>(null);
  const [questionReview, setQuestionReview] = useState<QuestionReviewItem[]>([]);

  const [markingTopicId, setMarkingTopicId] = useState<number | null>(null);
  const [checkpointAnswers, setCheckpointAnswers] = useState<Record<string, number>>({});
  const [submittingCheckpoint, setSubmittingCheckpoint] = useState(false);
  const [checkpointResult, setCheckpointResult] = useState<CheckpointSubmitResponse | null>(null);

  const [upgrading, setUpgrading] = useState(false);

  const autostartTriggeredRef = useRef(false);
  const activeTestRef = useRef<DiagnosticTestDetail | null>(null);
  const isSubmittedRef = useRef(false);

  useEffect(() => {
    activeTestRef.current = activeTest;
    if (activeTest) {
      isSubmittedRef.current = false;
    }
  }, [activeTest]);

  const refreshData = useCallback(async (selectLatest = false) => {
    try {
      const [testList, attemptList] = await Promise.all([
        diagnosticsApi.listTests(),
        diagnosticsApi.listAttempts(),
      ]);
      setTests(testList);
      setAttempts(attemptList);
      if (selectLatest && attemptList.length > 0) {
        setSelectedAttempt(attemptList[0]);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errLoad);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleAiGenerate = useCallback(async () => {
    setError(null);
    setSelectedAttempt(null);
    setQuestionReview([]);
    setCheckpointResult(null);
    setCheckpointAnswers({});
    setAnswers({});
    setGeneratingAi(true);
    try {
      const generated = await diagnosticsApi.aiGenerate();
      isSubmittedRef.current = false;
      setActiveTest(generated);
      await refreshData(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : msg().errGenerate
      );
    } finally {
      setGeneratingAi(false);
    }
  }, [refreshData]);

  // Initial load & restore last attempt
  useEffect(() => {
    let active = true;
    Promise.all([diagnosticsApi.listTests(), diagnosticsApi.listAttempts()])
      .then(([testList, attemptList]) => {
        if (!active) return;
        setTests(testList);
        setAttempts(attemptList);
        if (!autostartParam && attemptList.length > 0) {
          setSelectedAttempt(attemptList[0]);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : msg().errLoad);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [autostartParam]);

  useEffect(() => {
    if (autostartParam && !autostartTriggeredRef.current) {
      autostartTriggeredRef.current = true;
      router.replace("/dashboard/diagnostics");
      void handleAiGenerate();
    }
  }, [autostartParam, handleAiGenerate, router]);

  // Anti-cheat: abort with 0 score on tab switch / page leave / unmount during active test
  useEffect(() => {
    const triggerAbortBeacon = () => {
      const current = activeTestRef.current;
      if (!current || isSubmittedRef.current) return;
      isSubmittedRef.current = true;
      diagnosticsApi.abortTestBeacon(current.id);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        triggerAbortBeacon();
      } else if (document.visibilityState === "visible" && isSubmittedRef.current && activeTestRef.current) {
        setActiveTest(null);
        setQuestionReview([]);
        void refreshData(true);
      }
    };

    const handlePageHide = () => {
      triggerAbortBeacon();
    };

    const handleBeforeUnload = () => {
      triggerAbortBeacon();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      triggerAbortBeacon();
    };
  }, [refreshData]);

  const startTest = async (testId: number) => {
    setError(null);
    setSelectedAttempt(null);
    setQuestionReview([]);
    setCheckpointResult(null);
    setCheckpointAnswers({});
    setAnswers({});
    try {
      const detail = await diagnosticsApi.getTest(testId);
      isSubmittedRef.current = false;
      setActiveTest(detail);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errOpen);
    }
  };

  // Pro is bought through the plans / purchases flow in Settings (the free demo upgrade is DEBUG-only).
  const handleUpgrade = () => {
    setUpgrading(true);
    router.push("/dashboard/settings#subscription");
  };

  const handleSubmit = async () => {
    if (!activeTest) return;
    setSubmitting(true);
    setError(null);
    isSubmittedRef.current = true;
    try {
      const res = await diagnosticsApi.submitTest(activeTest.id, answers, false);
      setSelectedAttempt(res.attempt);
      setQuestionReview(res.review || []);
      setCheckpointResult(null);
      setCheckpointAnswers({});
      setActiveTest(null);
      await refreshData(false);
    } catch (err) {
      isSubmittedRef.current = false;
      setError(err instanceof ApiError ? err.message : msg().errSubmit);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAbortManually = async () => {
    if (!activeTest) return;
    setSubmitting(true);
    isSubmittedRef.current = true;
    try {
      const res = await diagnosticsApi.submitTest(activeTest.id, {}, true);
      setSelectedAttempt(res.attempt);
      setQuestionReview([]);
      setActiveTest(null);
      await refreshData(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errFinish);
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkTopicRead = async (attemptId: number, topicId: number) => {
    setMarkingTopicId(topicId);
    setError(null);
    try {
      const updated = await diagnosticsApi.markTopicRead(attemptId, topicId);
      setSelectedAttempt(updated);
      setAttempts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errTopic);
    } finally {
      setMarkingTopicId(null);
    }
  };

  const handleSubmitCheckpoint = async (attemptId: number) => {
    setSubmittingCheckpoint(true);
    setError(null);
    try {
      const res = await diagnosticsApi.submitCheckpoint(attemptId, checkpointAnswers);
      setCheckpointResult(res);
      setSelectedAttempt(res.attempt);
      setAttempts((prev) => prev.map((a) => (a.id === res.attempt.id ? res.attempt : a)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errCheckpoint);
    } finally {
      setSubmittingCheckpoint(false);
    }
  };

  const answeredCount = activeTest
    ? activeTest.questions.filter((q) => Boolean(answers[String(q.id)])).length
    : 0;
  const quizProgress =
    activeTest && activeTest.questions.length > 0
      ? (answeredCount / activeTest.questions.length) * 100
      : 0;

  const targetUniName =
    profile?.target_university_detail?.name ||
    profile?.custom_target_university ||
    profile?.target_country ||
    dg.targetUni;

  const studyTopics = selectedAttempt?.study_topics || [];
  const readTopicsCount = studyTopics.filter((t) => t.is_read).length;
  const allTopicsRead = studyTopics.length > 0 && readTopicsCount === studyTopics.length;
  const checkpointQuestions = selectedAttempt?.checkpoint_questions || [];

  return (
    <DashboardShell>
      <PageHeader
        icon={FlaskConical}
        title={dg.heroTitle}
        subtitle={f(dg.heroDesc, { uni: targetUniName, major: profile?.desired_major || dg.yourMajor })}
        actions={
          <span className="pill pill--accent">
            <FlaskConical className="w-3.5 h-3.5" />
            {dg.badgeLabel}
          </span>
        }
      />

      {/* Personalized AI Diagnostic CTA Card */}
      <div className="card card-pad flex items-center justify-between flex-wrap gap-4">
        <div className="max-w-[600px]">
          <div className="t-h4">{dg.heroTitle}</div>
          <p className="text-[13.5px] text-[var(--text-secondary)] mt-0.5">
            {f(dg.heroDesc, { uni: targetUniName, major: profile?.desired_major || dg.yourMajor })}
          </p>
        </div>

        <button
          type="button"
          onClick={handleAiGenerate}
          disabled={generatingAi}
          className="btn-chunky btn-chunky--primary w-full sm:w-auto sm:shrink-0 whitespace-normal"
        >
          <FlaskConical className="w-4 h-4" />
          {generatingAi ? dg.generating : dg.generate}
        </button>
      </div>

      {error && (
        <div className="banner banner--error t-small" role="alert">
          <span>{error}</span>
        </div>
      )}

      {/* Active Quiz View */}
      {activeTest && (
        <section className="card card-pad card--accent sm:p-8">
          {/* Anti-cheat Warning Banner */}
          <div className="banner banner--error mb-5 flex items-start gap-3 text-[13.5px]">
            <ShieldAlert className="w-5 h-5 text-[var(--danger)] shrink-0 mt-0.5" />
            <div>
              <strong className="text-[var(--danger)]">{dg.integrityTitle}</strong>{" "}
              <span className="text-[var(--text-primary)]">
                {dg.integrityDesc}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 flex-wrap mb-4">
            <div>
              <span className="t-eyebrow text-[var(--accent-text)]">
                {activeTest.category} • {f(dg.minutes, { n: activeTest.duration_minutes })}
              </span>
              <h2 className="t-h3 mt-0.5">{activeTest.title}</h2>
            </div>
            <button
              type="button"
              onClick={handleAbortManually}
              disabled={submitting}
              className="btn-chunky btn-chunky--danger-soft btn-chunky--sm"
            >
              {dg.exitTest}
            </button>
          </div>

          <div className="mb-6">
            <div className="flex justify-between text-[12.5px] font-semibold text-[var(--text-secondary)] mb-1.5">
              <span>{dg.progress}</span>
              <span className="font-mono-num">
                {answeredCount} / {activeTest.questions.length}
              </span>
            </div>
            <ProgressBar value={quizProgress} />
          </div>

          <div className="flex flex-col gap-5">
            {activeTest.questions.map((q, idx) => {
              const selectedKey = answers[String(q.id)] || "";
              return (
                <div
                  key={q.id}
                  className="p-5 rounded-[16px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono-num text-[11.5px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      {f(dg.question, { n: idx + 1 })}
                    </span>
                    <span className="text-[12px] text-[var(--text-muted)]">
                      {f(dg.topic, { t: q.topic })}
                    </span>
                  </div>
                  <p className="font-semibold text-[15px] mb-3.5">{q.prompt}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {q.options.map((opt) => {
                      const isSelected = selectedKey === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, [String(q.id)]: opt.key }))
                          }
                          className={`p-3.5 rounded-[12px] border text-left text-[13.5px] font-medium transition-all cursor-pointer ${
                            isSelected
                              ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)] font-semibold"
                              : "bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          <span className="font-mono-num font-bold mr-2 text-[var(--accent-text)]">
                            {opt.key}.
                          </span>
                          {opt.text}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="btn-chunky btn-chunky--primary"
            >
              {submitting ? dg.checking : dg.finish}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Selected / Restored Attempt Result + 3 Study Topics + Final Checkpoint */}
      {!activeTest && selectedAttempt && (
        <div className="flex flex-col gap-5">
          <div className="card card-pad sm:p-8 border-[var(--accent)]/40">
            {selectedAttempt.aborted_on_exit && (
              <div className="mb-5 p-4 rounded-[14px] bg-[var(--danger-soft)] border border-[var(--danger)]/45 flex items-start gap-3 text-[13.5px]">
                <AlertTriangle className="w-5 h-5 text-[var(--danger)] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[var(--danger)]">{dg.abortedTitle}</strong>{" "}
                  <span className="text-[var(--text-primary)]">
                    {dg.abortedDesc}
                  </span>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between flex-wrap gap-4 pb-4 border-b border-[var(--border-subtle)]">
              <div>
                <div className="font-mono-num text-[11.5px] font-bold uppercase text-[var(--accent-text)]">
                  {dg.resultTitle}
                </div>
                <h2 className="font-display text-[22px] font-semibold">
                  {selectedAttempt.test_title}
                </h2>
                <div className="text-[13.5px] font-semibold text-[var(--text-secondary)] mt-1">
                  {dg.levelLabel}{" "}
                  <span className="text-[var(--accent-text)] font-bold">
                    {getLevelLabel(Number(selectedAttempt.score_percent), dg)}
                  </span>
                </div>
              </div>
              <div className="font-mono-num text-[32px] font-semibold text-[var(--accent-text)]">
                <NumberTicker value={Number(selectedAttempt.score_percent)} suffix="%" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-5">
              <div className="p-4 rounded-[14px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
                <div className="font-bold text-[14px] mb-2 text-[var(--danger)]">
                  {dg.weakAreas}
                </div>
                {selectedAttempt.weak_areas.length === 0 ? (
                  <p className="text-[13.5px] text-[var(--success)]">
                    {dg.noWeak}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedAttempt.weak_areas.map((w) => (
                      <span
                        key={w.topic}
                        className="text-[12px] font-semibold px-3 py-1 rounded-full bg-[var(--danger-soft)] text-[var(--danger)]"
                      >
                        {w.topic} ({w.accuracy_percent}%)
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4 rounded-[14px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
                <div className="font-bold text-[14px] mb-2 text-[var(--accent-text)]">
                  {dg.aiRecs}
                </div>
                <ul className="flex flex-col gap-1.5 text-[13.5px] text-[var(--text-secondary)]">
                  {selectedAttempt.recommendations.map((rec, i) => (
                    <li key={i}>• {rec}</li>
                  ))}
                </ul>
              </div>
            </div>

            {questionReview.length > 0 && (
              <div className="mt-5">
                <h3 className="font-display font-bold text-[15px] mb-3">{dg.review}</h3>
                <div className="flex flex-col gap-2.5">
                  {questionReview.map((r, idx) => (
                    <div
                      key={r.question_id}
                      className={`p-3.5 rounded-[12px] border text-[13.5px] ${
                        r.is_correct
                          ? "bg-[var(--success-soft)] border-[var(--success)]/40"
                          : "bg-[var(--danger-soft)] border-[var(--danger)]/40"
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span>
                          {f(dg.reviewItem, { n: idx + 1, t: r.topic })}
                        </span>
                        <span className="font-mono-num">
                          {f(dg.yourAnswer, { a: r.selected_option || "—", c: r.correct_option })}
                        </span>
                      </div>
                      {r.explanation && (
                        <p className="text-[var(--text-secondary)] mt-1">{r.explanation}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 3 AI Study Topics */}
          {studyTopics.length > 0 && (
            <section className="card card-pad sm:p-8">
              <div className="flex items-center justify-between flex-wrap gap-3 mb-5 pb-4 border-b border-[var(--border-subtle)]">
                <div>
                  <h2 className="t-h3 flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-[var(--accent-text)]" />
                    {dg.topicsTitle}
                  </h2>
                  <p className="text-[13.5px] text-[var(--text-secondary)] mt-0.5">
                    {dg.topicsDesc}
                  </p>
                </div>
                <span className="pill pill--accent font-mono-num">
                  {f(dg.topicsRead, { n: readTopicsCount, total: studyTopics.length })}
                </span>
              </div>

              <div className="flex flex-col gap-4">
                {studyTopics.map((topic, idx) => (
                  <div
                    key={topic.id}
                    className={`p-5 rounded-[14px] border transition-all ${
                      topic.is_read
                        ? "bg-[var(--success-soft)]/50 border-[var(--success)]/45"
                        : "bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4 flex-wrap mb-3">
                      <div>
                        <span className="t-eyebrow text-[var(--accent-text)]">
                          {f(dg.topicN, { n: idx + 1 })}
                        </span>
                        <h3 className="t-h4 mt-0.5">
                          {topic.title}
                        </h3>
                        <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                          {topic.summary}
                        </p>
                      </div>

                      {topic.is_read ? (
                        <span className="pill pill--success shrink-0">
                          <CheckCircle2 className="w-4 h-4" />
                          {dg.read}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={markingTopicId === topic.id}
                          onClick={() => handleMarkTopicRead(selectedAttempt.id, topic.id)}
                          className="btn-chunky btn-chunky--primary btn-chunky--sm shrink-0"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {markingTopicId === topic.id
                            ? dg.saving
                            : dg.markRead}
                        </button>
                      )}
                    </div>

                    <div className="text-[13.5px] text-[var(--text-primary)] leading-relaxed whitespace-pre-line">
                      {topic.content}
                    </div>

                    {topic.key_takeaways && topic.key_takeaways.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-[var(--border-subtle)]">
                        <div className="t-eyebrow mb-1.5">
                          {dg.takeaways}
                        </div>
                        <ul className="flex flex-col gap-1 text-[13px] text-[var(--text-secondary)]">
                          {topic.key_takeaways.map((kt, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="text-[var(--accent-text)]">•</span>
                              <span>{kt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Final Checkpoint Quiz */}
          {checkpointQuestions.length > 0 && (
            <section className="card card-pad sm:p-8">
              <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
                <div>
                  <h2 className="font-display text-[20px] font-semibold">
                    {dg.checkpointTitle}
                  </h2>
                  <p className="text-[13.5px] text-[var(--text-secondary)] mt-0.5">
                    {dg.checkpointDesc}
                  </p>
                </div>

                {selectedAttempt.checkpoint_score !== null && (
                  <div className="font-mono-num text-[18px] font-semibold px-4 py-1.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--border-subtle)]">
                    {dg.result} <NumberTicker value={Math.round(selectedAttempt.checkpoint_score)} suffix="%" />
                  </div>
                )}
              </div>

              {!allTopicsRead ? (
                <div className="p-5 rounded-[14px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center gap-3 text-[14px] text-[var(--text-secondary)]">
                  <Lock className="w-5 h-5 text-[var(--gold)] shrink-0" />
                  <span>
                    {f(dg.unlockHint, { n: studyTopics.length })}
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {checkpointQuestions.map((cq, idx) => {
                    const selectedIdx = checkpointAnswers[String(cq.id)];
                    const resultItem = checkpointResult?.results.find((r) => r.id === cq.id);

                    return (
                      <div
                        key={cq.id}
                        className="p-5 rounded-[16px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]"
                      >
                        <div className="font-mono-num text-[11.5px] font-bold text-[var(--accent-text)] mb-1.5">
                          {f(dg.checkpointQ, { n: idx + 1 })}
                        </div>
                        <p className="font-semibold text-[15px] mb-3">{cq.prompt}</p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {cq.options.map((optText, optIdx) => {
                            const isPicked = selectedIdx === optIdx;
                            return (
                              <button
                                key={optIdx}
                                type="button"
                                onClick={() =>
                                  setCheckpointAnswers((prev) => ({
                                    ...prev,
                                    [String(cq.id)]: optIdx,
                                  }))
                                }
                                className={`p-3 rounded-[12px] border text-left text-[13.5px] font-medium cursor-pointer transition-all ${
                                  isPicked
                                    ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)] font-semibold"
                                    : "bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
                                }`}
                              >
                                <span className="font-mono-num font-bold mr-2 text-[var(--accent-text)]">
                                  {optIdx + 1}.
                                </span>
                                {optText}
                              </button>
                            );
                          })}
                        </div>

                        {resultItem && (
                          <div
                            className={`mt-3 p-3 rounded-[10px] text-[13px] ${
                              resultItem.is_correct
                                ? "bg-[var(--success-soft)] text-[var(--success)]"
                                : "bg-[var(--danger-soft)] text-[var(--danger)]"
                            }`}
                          >
                            <strong>
                              {resultItem.is_correct ? dg.correct : dg.wrong}
                            </strong>{" "}
                            {resultItem.explanation}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <div className="flex justify-end mt-2">
                    <button
                      type="button"
                      disabled={submittingCheckpoint}
                      onClick={() => handleSubmitCheckpoint(selectedAttempt.id)}
                      className="btn-chunky btn-chunky--primary"
                    >
                      {submittingCheckpoint ? dg.checking : dg.submitCheckpoint}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* Tests Catalog */}
      {!activeTest && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {loading ? (
            <div className="col-span-full card p-8 text-center font-semibold text-[var(--text-secondary)]">
              {dg.loadingTests}
            </div>
          ) : (
            tests.map((test) => (
              <div key={test.id} className="card card-pad flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="pill pill--sm pill--accent">
                      {test.category}
                    </span>
                    {test.is_premium ? (
                      <span className="pill pill--sm pill--xp flex items-center gap-1">
                        {test.is_locked ? <Lock className="w-3 h-3" /> : <Crown className="w-3 h-3" />}
                        {test.is_locked ? "PRO" : dg.proOpen}
                      </span>
                    ) : (
                      <span className="pill pill--sm pill--accent">
                        FREE
                      </span>
                    )}
                  </div>

                  <h3 className="t-h4">{test.title}</h3>
                  <p className="text-[13.5px] text-[var(--text-secondary)] mt-1.5">
                    {test.description}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)] mt-4">
                  <div className="font-mono-num text-[12.5px] text-[var(--text-muted)]">
                    {f(dg.testMeta, { q: test.question_count, m: test.duration_minutes })}
                  </div>

                  {test.is_locked ? (
                    <button
                      type="button"
                      onClick={handleUpgrade}
                      disabled={upgrading}
                      className="btn-chunky btn-chunky--gold btn-chunky--sm"
                    >
                      <Crown className="w-3.5 h-3.5" />
                      {upgrading ? "..." : dg.unlockPro}
                    </button>
                  ) : test.has_attempted ? (
                    <button
                      type="button"
                      onClick={() => {
                        const existing = attempts.find(
                          (a) => a.id === test.user_attempt_id || a.test === test.id
                        );
                        if (existing) {
                          setSelectedAttempt(existing);
                          setQuestionReview([]);
                          setCheckpointResult(null);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }
                      }}
                      className="btn-chunky btn-chunky--secondary btn-chunky--sm !text-[var(--accent-text)] !border-[var(--accent)]/40"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {dg.doneScore}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startTest(test.id)}
                      className="btn-chunky btn-chunky--primary btn-chunky--sm"
                    >
                      {dg.takeTest}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* Attempt History */}
      {attempts.length > 0 && (
        <section className="card card-pad">
          <h2 className="t-h3 mb-4">
            {f(dg.history, { n: attempts.length })}
          </h2>
          <div className="flex flex-col gap-3">
            {attempts.map((a) => {
              const isCurrent = selectedAttempt?.id === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setSelectedAttempt(a);
                    setQuestionReview([]);
                    setCheckpointResult(null);
                  }}
                  className={`p-4 rounded-[12px] border text-left flex items-center justify-between flex-wrap gap-3 cursor-pointer transition-all ${
                    isCurrent
                      ? "bg-[var(--accent-soft)] border-[var(--accent)]"
                      : "bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)] hover:border-[var(--border-input)]"
                  }`}
                >
                  <div>
                    <div className="font-bold text-[14.5px] flex items-center gap-2 flex-wrap">
                      <span>{a.test_title}</span>
                      {a.aborted_on_exit && (
                        <span className="pill pill--sm pill--danger font-mono-num">
                          {dg.voided}
                        </span>
                      )}
                    </div>
                    <div className="text-[12.5px] text-[var(--text-secondary)]">
                      {f(dg.correctOf, { c: a.correct_count, t: a.total_questions })}
                      {a.weak_areas.length > 0 &&
                        f(dg.gaps, { list: a.weak_areas.map((w) => w.topic).join(", ") })}
                      {a.checkpoint_score !== null && f(dg.checkpointScore, { n: a.checkpoint_score })}
                    </div>
                  </div>
                  <span className="pill pill--accent font-mono-num">
                    {a.score_percent}%
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </DashboardShell>
  );
}

export default function DiagnosticsPage() {
  const { t } = useT();
  return (
    <Suspense
      fallback={
        <DashboardShell>
          <div className="card p-8 text-center font-semibold text-[var(--text-secondary)]">
            {t.diag.loadingModule}
          </div>
        </DashboardShell>
      }
    >
      <DiagnosticsContent />
    </Suspense>
  );
}

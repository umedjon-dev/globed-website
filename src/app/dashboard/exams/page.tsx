"use client";

import { BookOpenCheck, CheckCircle2, Clock, Layers, RotateCw, Sparkles, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { PageHeader, Progress, Segmented } from "@/components/ui";
import { useT } from "@/i18n";
import { ApiError, assessmentsApi } from "@/lib/api";
import type {
  ExamAttemptItem,
  ExamMockListItem,
  ExamQuestionItem,
  FlashcardItem,
  MistakeRecordItem,
  SkillMasteryItem,
} from "@/types/api";

export default function ExamCenterPage() {
  const { t } = useT();
  const ex = t.examsPage;

  const [tab, setTab] = useState<"exams" | "mistakes" | "flashcards" | "skills">("exams");
  const [examFilter, setExamFilter] = useState("ALL");
  const [exams, setExams] = useState<ExamMockListItem[]>([]);
  const [attempts, setAttempts] = useState<ExamAttemptItem[]>([]);
  const [activeExam, setActiveExam] = useState<(ExamMockListItem & { questions: ExamQuestionItem[] }) | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [elapsedSec, setElapsedSec] = useState(0);
  const [lastResult, setLastResult] = useState<{ attempt: ExamAttemptItem; question_review: { question_id: number; is_correct: boolean; correct_option: string; explanation: string }[] } | null>(null);

  const [mistakes, setMistakes] = useState<MistakeRecordItem[]>([]);
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [skills, setSkills] = useState<SkillMasteryItem[]>([]);
  const [topicInput, setTopicInput] = useState("IELTS & SAT Academic Vocabulary");
  const [flippedIds, setFlippedIds] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      assessmentsApi.listExams(examFilter),
      assessmentsApi.mistakes(),
      assessmentsApi.flashcards(),
      assessmentsApi.skills(),
    ])
      .then(([exRes, mRes, fcRes, skRes]) => {
        setExams(exRes.exams);
        setAttempts(exRes.attempts);
        setMistakes(mRes);
        setFlashcards(fcRes);
        setSkills(skRes);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : t.common.errorGeneric));
  }, [examFilter, t.common.errorGeneric]);

  useEffect(() => {
    if (!activeExam) return;
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [activeExam]);

  const handleStartExam = async (id: number) => {
    setError(null);
    try {
      const detail = await assessmentsApi.getExam(id);
      setActiveExam(detail);
      setAnswers({});
      setElapsedSec(0);
      setLastResult(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
    }
  };

  const handleSubmitExam = async () => {
    if (!activeExam) return;
    try {
      const res = await assessmentsApi.submitExam(activeExam.id, answers, elapsedSec);
      setLastResult(res);
      setAttempts((prev) => [res.attempt, ...prev]);
      setActiveExam(null);
      const [mRes, skRes] = await Promise.all([assessmentsApi.mistakes(), assessmentsApi.skills()]);
      setMistakes(mRes);
      setSkills(skRes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
    }
  };

  const handleGenerateCards = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await assessmentsApi.generateFlashcards(topicInput, 3);
      setFlashcards((prev) => [...created, ...prev]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
    }
  };

  return (
    <DashboardShell>
      <PageHeader
        icon={BookOpenCheck}
        title={ex.title}
        subtitle={ex.subtitle}
        actions={
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: "exams", label: ex.tabExams },
              { value: "mistakes", label: `${ex.tabMistakes} (${mistakes.filter((m) => !m.mastered).length})` },
              { value: "flashcards", label: `${ex.tabFlashcards} (${flashcards.length})` },
              { value: "skills", label: ex.tabSkills },
            ]}
          />
        }
      />

      {error && <div className="banner banner--error t-small">{error}</div>}

      {tab === "exams" && (
        <div className="grid gap-5">
          {activeExam ? (
            <section className="card card-pad card--accent grid gap-5">
              <div className="between flex-wrap gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <div>
                  <span className="pill pill--sm pill--accent">{activeExam.exam_type}</span>
                  <h2 className="t-h3 mt-1">{activeExam.title}</h2>
                </div>
                <span className="pill pill--mono font-mono-num">
                  <Clock className="w-3.5 h-3.5" /> {Math.floor(elapsedSec / 60)}:{String(elapsedSec % 60).padStart(2, "0")}
                </span>
              </div>

              {activeExam.questions.map((q, idx) => (
                <div key={q.id} className="p-4 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] grid gap-3">
                  <div className="t-eyebrow">Q{idx + 1} · {q.topic}</div>
                  <p className="font-semibold text-[14.5px]">{q.prompt}</p>
                  <div className="grid gap-2">
                    {q.options.map((o) => {
                      const picked = answers[String(q.id)] === o.key;
                      return (
                        <button
                          key={o.key}
                          type="button"
                          onClick={() => setAnswers((p) => ({ ...p, [String(q.id)]: o.key }))}
                          className={`option text-left ${picked ? "is-selected" : ""}`}
                        >
                          <strong className="font-mono-num mr-2">{o.key}.</strong>
                          <span>{o.text}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setActiveExam(null)} className="btn-chunky btn-chunky--secondary">
                  {t.common.cancel}
                </button>
                <button type="button" onClick={handleSubmitExam} className="btn-chunky btn-chunky--primary">
                  {ex.submitExam}
                </button>
              </div>
            </section>
          ) : (
            <>
              {lastResult && (
                <section className="card card-pad card--accent grid gap-3">
                  <div className="between">
                    <div>
                      <div className="t-eyebrow">{ex.estimatedScore}</div>
                      <div className="t-h2 text-[var(--accent-text)]">{lastResult.attempt.estimated_score_label}</div>
                    </div>
                    <span className="pill pill--accent font-mono-num">
                      {lastResult.attempt.correct_count}/{lastResult.attempt.total_questions} ({lastResult.attempt.score_percent}%)
                    </span>
                  </div>
                  <div className="grid gap-2">
                    {lastResult.question_review.map((r, i) => (
                      <div
                        key={r.question_id}
                        className={`p-3 rounded-[10px] text-[13px] ${
                          r.is_correct ? "bg-[var(--success-soft)] text-[var(--success-text)]" : "bg-[var(--danger-soft)] text-[var(--danger-text)]"
                        }`}
                      >
                        <div className="font-semibold flex items-center gap-1.5">
                          {r.is_correct ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                          Q{i + 1} · Correct: {r.correct_option}
                        </div>
                        <p className="mt-0.5 opacity-90">{r.explanation}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <div className="flex flex-wrap gap-2">
                {["ALL", "IELTS", "SAT", "TOEFL", "HSK", "DET", "GRE", "GMAT"].map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setExamFilter(k)}
                    className={`chip ${examFilter === k ? "is-selected" : ""}`}
                  >
                    {k}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {exams.map((item) => (
                  <div key={item.id} className="card card-pad flex flex-col justify-between gap-4">
                    <div>
                      <div className="between mb-2">
                        <span className="pill pill--sm pill--accent">{item.exam_type}</span>
                        <span className="text-[12px] font-mono-num text-[var(--text-muted)]">
                          {item.question_count} Q · {item.duration_minutes} min
                        </span>
                      </div>
                      <h3 className="t-h4">{item.title}</h3>
                      <p className="t-small sec2 mt-1">{item.description}</p>
                    </div>
                    <button type="button" onClick={() => handleStartExam(item.id)} className="btn-chunky btn-chunky--primary btn-chunky--sm w-fit">
                      {ex.startExam}
                    </button>
                  </div>
                ))}
              </div>

              {attempts.length > 0 && (
                <section className="card card-pad grid gap-2">
                  <h3 className="t-h4">History</h3>
                  {attempts.slice(0, 5).map((a) => (
                    <div key={a.id} className="p-3 rounded-[10px] bg-[var(--bg-surface-elevated)] between">
                      <span className="text-[13.5px] font-semibold">
                        [{a.exam_type}] {a.exam_title}
                      </span>
                      <span className="pill pill--sm pill--accent font-mono-num">{a.estimated_score_label}</span>
                    </div>
                  ))}
                </section>
              )}
            </>
          )}
        </div>
      )}

      {tab === "mistakes" && (
        <div className="grid gap-3">
          {mistakes.length === 0 ? (
            <div className="card p-10 text-center sec2">No open mistakes — take an exam or diagnostic test to collect weak items!</div>
          ) : (
            mistakes.map((m) => (
              <div key={m.id} className="card card-pad flex items-start justify-between gap-4 flex-wrap">
                <div className="min-w-0 flex-1 grid gap-1">
                  <div className="flex items-center gap-2">
                    <span className="pill pill--sm">{m.source_type}</span>
                    <span className="pill pill--sm pill--accent">{m.topic}</span>
                  </div>
                  <div className="font-semibold text-[14px]">{m.question_text}</div>
                  <div className="text-[12.5px] text-[var(--danger-text)]">Your answer: {m.user_answer} · Correct: {m.correct_answer}</div>
                  {m.explanation && <p className="text-[12.5px] sec2">{m.explanation}</p>}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    assessmentsApi.resolveMistake(m.id, !m.mastered).then((upd) =>
                      setMistakes((prev) => prev.map((x) => (x.id === upd.id ? upd : x)))
                    )
                  }
                  className={`btn-chunky btn-chunky--sm ${m.mastered ? "btn-chunky--secondary" : "btn-chunky--primary"}`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {ex.markMastered}
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "flashcards" && (
        <div className="grid gap-4">
          <form onSubmit={handleGenerateCards} className="card card-pad flex flex-wrap gap-2.5">
            <input
              type="text"
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder={ex.topicPh}
              className="input flex-1 min-w-[200px]"
            />
            <button type="submit" className="btn-chunky btn-chunky--primary">
              <Sparkles className="w-4 h-4" />
              {ex.genFlashcards}
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {flashcards.map((fc) => {
              const flipped = flippedIds.includes(fc.id);
              return (
                <div key={fc.id} className="card card-pad grid gap-3">
                  <div className="between">
                    <span className="pill pill--sm pill--accent">{fc.topic}</span>
                    <span className="text-[11.5px] font-mono-num text-[var(--text-muted)]">
                      SRS · {fc.interval_days}d · ×{fc.reviews_count}
                    </span>
                  </div>
                  <div className="font-semibold text-[15px]">{fc.front}</div>
                  {flipped ? (
                    <div className="p-3 rounded-[10px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] grid gap-1.5">
                      <p className="text-[13.5px]">{fc.back}</p>
                      {fc.example && <p className="text-[12px] sec2 italic">{fc.example}</p>}
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-[var(--border-muted)]">
                    <button
                      type="button"
                      onClick={() => setFlippedIds((p) => (p.includes(fc.id) ? p.filter((x) => x !== fc.id) : [...p, fc.id]))}
                      className="btn-chunky btn-chunky--secondary btn-chunky--sm"
                    >
                      <RotateCw className="w-3.5 h-3.5" /> {ex.flipCard}
                    </button>
                    {flipped && (
                      <div className="flex gap-1.5">
                        {[
                          { q: 1, label: ex.rateAgain },
                          { q: 2, label: ex.rateHard },
                          { q: 3, label: ex.rateGood },
                          { q: 4, label: ex.rateEasy },
                        ].map((btn) => (
                          <button
                            key={btn.q}
                            type="button"
                            onClick={() =>
                              assessmentsApi.reviewFlashcard(fc.id, btn.q).then((upd) => {
                                setFlashcards((prev) => prev.map((x) => (x.id === upd.id ? upd : x)));
                                setFlippedIds((p) => p.filter((x) => x !== fc.id));
                              })
                            }
                            className="btn-chunky btn-chunky--secondary btn-chunky--sm"
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "skills" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {skills.length === 0 ? (
            <div className="card p-10 text-center sec2 col-span-full">Complete a mock exam or diagnostic test to unlock adaptive skill mastery scores.</div>
          ) : (
            skills.map((s) => (
              <div key={s.id} className="card card-pad grid gap-2">
                <div className="between">
                  <span className="font-semibold text-[14.5px] flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[var(--accent-text)]" />
                    {s.skill_name}
                  </span>
                  <span className="pill pill--sm pill--accent font-mono-num">{s.mastery_percent}%</span>
                </div>
                <Progress value={s.mastery_percent} small />
              </div>
            ))
          )}
        </div>
      )}
    </DashboardShell>
  );
}

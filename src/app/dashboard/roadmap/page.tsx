"use client";

import { Calendar, CheckCircle2, Clock, Download, ExternalLink, ListChecks, RefreshCw, Sparkles, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { PageHeader, Progress, Segmented } from "@/components/ui";
import { useT } from "@/i18n";
import { API_BASE_URL, ApiError, admissionsApi, copilotApi } from "@/lib/api";
import type { AdmissionRoadmapItem, CalendarEventItem, RoadmapTaskItem } from "@/types/api";

export default function RoadmapAndCalendarPage() {
  const { t, f, formatDate } = useT();
  const rp = t.roadmapPage;

  const [roadmaps, setRoadmaps] = useState<AdmissionRoadmapItem[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [horizon, setHorizon] = useState<3 | 6 | 12 | 24>(6);
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [hoursPerWeek, setHoursPerWeek] = useState(8);
  const [studyPlan, setStudyPlan] = useState<{ day: string; focus: string; hours: number; route: string }[]>([]);
  const [report, setReport] = useState<{ headline: string; diagnostic_improvement_pct: number; unresolved_mistakes: number; exam_attempts: number } | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newDate, setNewDate] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      admissionsApi.listRoadmaps(),
      admissionsApi.listCalendar(true),
      copilotApi.progressReport(),
      copilotApi.studyPlanner(8),
    ])
      .then(([rms, cals, rep, plan]) => {
        if (!active) return;
        setRoadmaps(rms);
        setEvents(cals);
        setReport(rep);
        setStudyPlan(plan.blocks || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t.common.errorGeneric]);

  const activeRoadmap = roadmaps[selectedIdx] ?? roadmaps[0] ?? null;

  const handleRebuild = async () => {
    setBusy(true);
    setError(null);
    try {
      const rm = await admissionsApi.generateRoadmap(horizon, activeRoadmap?.university ?? undefined);
      setRoadmaps((prev) => {
        const idx = prev.findIndex((x) => x.id === rm.id);
        if (idx >= 0) return prev.map((x) => (x.id === rm.id ? rm : x));
        return [rm, ...prev];
      });
      setSelectedIdx(0);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleTask = async (task: RoadmapTaskItem) => {
    const nextStatus = task.status === "DONE" ? "TODO" : task.status === "TODO" ? "IN_PROGRESS" : "DONE";
    try {
      const updated = await admissionsApi.updateTask(task.id, { status: nextStatus });
      setRoadmaps((prev) =>
        prev.map((rm) =>
          rm.id !== activeRoadmap?.id
            ? rm
            : {
                ...rm,
                tasks: rm.tasks.map((tk) => (tk.id === updated.id ? updated : tk)),
              }
        )
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
    }
  };

  const handleSyncCalendar = async () => {
    setBusy(true);
    try {
      const cals = await admissionsApi.syncCalendar();
      setEvents(cals);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadIcs = async () => {
    try {
      const token = typeof window !== "undefined" ? window.localStorage.getItem("globed_access_token") : "";
      const res = await fetch(`${API_BASE_URL}/admissions/calendar/export.ics`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "globed-admissions-calendar.ics";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore download error
    }
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDate) return;
    try {
      const ev = await admissionsApi.createCalendarEvent({
        title: newTitle.trim(),
        event_type: "EXAM",
        start_at: `${newDate}T09:00:00Z`,
      });
      setEvents((prev) => [...prev, ev]);
      setNewTitle("");
      setNewDate("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
    }
  };

  const handleBuildWeeklyPlan = async () => {
    try {
      const plan = await copilotApi.studyPlanner(hoursPerWeek);
      setStudyPlan(plan.blocks || []);
    } catch {
      // ignore
    }
  };

  return (
    <DashboardShell>
      <PageHeader
        icon={ListChecks}
        title={rp.title}
        subtitle={rp.subtitle}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button type="button" onClick={handleSyncCalendar} disabled={busy} className="btn-chunky btn-chunky--secondary btn-chunky--sm">
              <RefreshCw className="w-3.5 h-3.5" />
              {rp.syncBtn}
            </button>
            <button type="button" onClick={handleDownloadIcs} className="btn-chunky btn-chunky--secondary btn-chunky--sm">
              <Download className="w-3.5 h-3.5" />
              {rp.exportIcs}
            </button>
          </div>
        }
      />

      {error && <div className="banner banner--error t-small">{error}</div>}

      {/* Horizon & Rebuild Bar */}
      <section className="card card-pad flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="t-eyebrow">{rp.horizonLabel}</span>
          <Segmented<3 | 6 | 12 | 24>
            value={horizon}
            onChange={setHorizon}
            options={([3, 6, 12, 24] as const).map((m) => ({ value: m, label: f(rp.months, { n: m }) }))}
          />
        </div>
        <button type="button" onClick={handleRebuild} disabled={busy} className="btn-chunky btn-chunky--primary btn-chunky--sm">
          <Sparkles className="w-3.5 h-3.5" />
          {rp.generateBtn}
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-5 items-start">
        {/* Left: Phased Roadmap Tasks */}
        <section className="card card-pad grid gap-4">
          {loading ? (
            <p className="t-small sec2 py-6 text-center">{t.common.loading}</p>
          ) : activeRoadmap ? (
            <>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h2 className="t-h3">{activeRoadmap.title}</h2>
                  <p className="t-small sec2">{activeRoadmap.summary}</p>
                </div>
                <span className="pill pill--accent font-mono-num">
                  {activeRoadmap.tasks.filter((x) => x.status === "DONE").length}/{activeRoadmap.tasks.length}
                </span>
              </div>
              <Progress
                value={
                  activeRoadmap.tasks.length
                    ? (activeRoadmap.tasks.filter((x) => x.status === "DONE").length * 100) / activeRoadmap.tasks.length
                    : 0
                }
              />

              <div className="flex flex-col gap-2.5">
                {activeRoadmap.tasks.map((task) => {
                  const done = task.status === "DONE";
                  return (
                    <div
                      key={task.id}
                      className={`p-3.5 rounded-[12px] border flex items-start justify-between gap-3 ${
                        done ? "bg-[var(--success-soft)]/45 border-[var(--success)]/35" : "bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleTask(task)}
                        className={`w-6 h-6 rounded-[7px] border grid place-items-center shrink-0 mt-0.5 cursor-pointer ${
                          done
                            ? "bg-[var(--accent)] border-transparent text-white"
                            : task.status === "IN_PROGRESS"
                            ? "bg-[var(--gold-soft)] border-[var(--gold)] text-[var(--gold)]"
                            : "bg-[var(--bg-surface)] border-[var(--border-input)] text-transparent"
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center flex-wrap gap-1.5 mb-1">
                          <span className="pill pill--sm">{task.category}</span>
                          <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                            M{task.month_number} · W{task.week_number} · {task.estimated_hours}h
                          </span>
                          {task.due_date && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-mono-num text-[var(--text-muted)]">
                              <Clock className="w-3 h-3" /> {formatDate(task.due_date)}
                            </span>
                          )}
                        </div>
                        <div className={`font-semibold text-[14px] ${done ? "line-through text-[var(--text-muted)]" : ""}`}>
                          {task.title}
                        </div>
                      </div>

                      {task.action_url && (
                        <Link href={task.action_url} className="btn-chunky btn-chunky--secondary btn-chunky--sm shrink-0">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ) : null}
        </section>

        {/* Right: Study Planner + Calendar + AI Progress Report */}
        <div className="grid gap-5">
          {report && (
            <section className="card card-pad grid gap-2.5">
              <div className="flex items-center gap-2 t-h4">
                <TrendingUp className="w-4 h-4 text-[var(--accent-text)]" />
                {rp.progressReport}
              </div>
              <p className="t-small sec2">{report.headline}</p>
              <div className="flex flex-wrap gap-2 text-[12px] font-mono-num">
                <span className="pill pill--sm pill--accent">Δ Diag: {report.diagnostic_improvement_pct}%</span>
                <span className="pill pill--sm pill--xp">Exams: {report.exam_attempts}</span>
                <span className="pill pill--sm pill--danger">Open mistakes: {report.unresolved_mistakes}</span>
              </div>
            </section>
          )}

          <section className="card card-pad grid gap-3">
            <div className="between flex-wrap gap-2">
              <h3 className="t-h4">{rp.studyPlanTitle}</h3>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={2}
                  max={40}
                  value={hoursPerWeek}
                  onChange={(e) => setHoursPerWeek(Number(e.target.value) || 8)}
                  className="input !h-8 w-16 text-center font-mono-num text-[13px]"
                />
                <button type="button" onClick={handleBuildWeeklyPlan} className="btn-chunky btn-chunky--secondary btn-chunky--sm">
                  {rp.genPlan}
                </button>
              </div>
            </div>
            <div className="grid gap-2">
              {studyPlan.map((b, i) => (
                <Link
                  key={i}
                  href={b.route}
                  className="p-3 rounded-[10px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="t-eyebrow text-[var(--accent-text)]">{b.day}</div>
                    <div className="text-[13.5px] font-semibold truncate">{b.focus}</div>
                  </div>
                  <span className="pill pill--sm font-mono-num">{b.hours}h</span>
                </Link>
              ))}
            </div>
          </section>

          <section className="card card-pad grid gap-3">
            <h3 className="t-h4 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[var(--accent-text)]" />
              {rp.calendarTitle}
            </h3>

            <form onSubmit={handleAddEvent} className="grid grid-cols-[1fr_auto_auto] gap-2">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="IELTS Test Date..."
                className="input !h-9 text-[13px]"
              />
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="input !h-9 text-[12.5px]"
              />
              <button type="submit" className="btn-chunky btn-chunky--primary btn-chunky--sm">
                +
              </button>
            </form>

            <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto">
              {events.map((ev) => {
                const gcalTitle = encodeURIComponent(ev.title);
                const ymd = ev.start_at.slice(0, 10).replace(/-/g, "");
                const gcalHref = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${gcalTitle}&dates=${ymd}/${ymd}`;
                return (
                  <div key={ev.id} className="p-3 rounded-[10px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold truncate">{ev.title}</div>
                      <div className="text-[11.5px] text-[var(--text-muted)] font-mono-num">
                        {formatDate(ev.start_at)} · {ev.event_type}
                      </div>
                    </div>
                    <a
                      href={gcalHref}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-chunky btn-chunky--ghost btn-chunky--sm shrink-0"
                      title="Google Calendar"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </DashboardShell>
  );
}

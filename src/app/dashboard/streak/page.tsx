"use client";

import { Check, Flame, Gem, Lock, Snowflake } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { WeekStrip } from "@/components/game/DashboardGameColumn";
import { ErrorState, PageHeader, Progress, Skeleton, StreakFlame } from "@/components/ui";
import { useGamification } from "@/context/GamificationContext";
import { useT } from "@/i18n";
import { gamificationApi } from "@/lib/api";
import { errorText, useApi } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { StreakCalendarDay } from "@/types/api";

function heatLevel(d: StreakCalendarDay, goal: number): string | undefined {
  if (d.frozen) return "freeze";
  if (d.goal_met) return "3";
  if (d.xp <= 0) return undefined;
  return d.xp / Math.max(1, goal) >= 0.5 ? "2" : "1";
}

function Heatmap({ calendar, goal }: { calendar: StreakCalendarDay[]; goal: number }) {
  const { t, formatDate } = useT();
  if (calendar.length === 0) return null;
  const first = new Date(`${calendar[0].date}T00:00:00`);
  const lead = (first.getDay() + 6) % 7; // Monday-first offset
  return (
    <div>
      <div className="heatmap mb-1.5" aria-hidden="true">
        {t.weekdaysShort.map((d) => (
          <span key={d} className="t-caption text-center">
            {d}
          </span>
        ))}
      </div>
      <div className="heatmap" role="list" aria-label={t.streak.activity}>
        {Array.from({ length: lead }).map((_, i) => (
          <span key={`lead-${i}`} />
        ))}
        {calendar.map((d) => (
          <span
            key={d.date}
            role="listitem"
            className={cn("heat-cell", d.is_today && "is-today")}
            data-level={heatLevel(d, goal)}
            title={`${formatDate(d.date, { day: "numeric", month: "short" })} · ${d.xp} XP`}
            aria-label={`${formatDate(d.date, { day: "numeric", month: "long" })}: ${d.xp} XP${
              d.goal_met ? ` · ${t.streak.legendGoal}` : d.frozen ? ` · ${t.streak.legendFrozen}` : ""
            }`}
          />
        ))}
      </div>
      <div className="row mt-4 t-caption">
        <span className="flex items-center gap-1.5">
          <span className="heat-cell w-3.5" data-level="3" /> {t.streak.legendGoal}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="heat-cell w-3.5" data-level="1" /> {t.streak.legendPartial}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="heat-cell w-3.5" data-level="freeze" /> {t.streak.legendFrozen}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="heat-cell w-3.5" /> {t.streak.legendNone}
        </span>
      </div>
    </div>
  );
}

export default function StreakPage() {
  const { t, f } = useT();
  const { summary, refreshSummary, toast } = useGamification();
  const streak = useApi(() => gamificationApi.streak(30), "streak30");
  const [savingGoal, setSavingGoal] = useState<number | null>(null);

  const setGoal = async (goal: number) => {
    setSavingGoal(goal);
    try {
      await gamificationApi.setDailyGoal(goal);
      streak.mutate((s) => (s ? { ...s, daily_goal: goal } : s));
      toast("success", t.streak.goalSaved);
      void refreshSummary();
    } catch (err) {
      toast("error", errorText(err, t.common.errorGeneric));
    } finally {
      setSavingGoal(null);
    }
  };

  const data = streak.data;
  const goalOptions = summary?.daily_goal.options ?? [10, 20, 30, 50];

  return (
    <>
      <PageHeader title={t.streak.title} subtitle={t.streak.subtitle} icon={Flame} />

      {streak.error && !data ? (
        <div className="card">
          <ErrorState message={errorText(streak.error, t.common.errorGeneric)} onRetry={streak.reload} />
        </div>
      ) : !data ? (
        <div className="grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-6" aria-busy="true">
          <Skeleton className="h-[260px] !rounded-[20px]" />
          <Skeleton className="h-[260px] !rounded-[20px]" />
          <Skeleton className="h-[300px] !rounded-[20px]" />
          <Skeleton className="h-[200px] !rounded-[20px]" />
        </div>
      ) : (
        <div className="grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-6 items-start">
          <div className="grid gap-6">
            {(() => {
              const next = data.milestones.find((m) => !m.achieved && m.days > data.current);
              const prevDays = [...data.milestones].reverse().find((m) => m.days <= data.current)?.days ?? 0;
              const pct = next ? ((data.current - prevDays) / (next.days - prevDays)) * 100 : 100;
              return data.current === 0 ? (
                <div className="card card--ink card-pad !p-7 grid justify-items-center text-center gap-3">
                  <StreakFlame state="inactive" className="w-[72px] h-[72px]" />
                  <h2 className="t-h2">{t.streak.startTitle}</h2>
                  <p className="sec2 max-w-[420px]">{f(t.streak.startDesc, { goal: data.daily_goal })}</p>
                  <Link href="/dashboard/tracks" className="btn-chunky btn-chunky--primary btn-chunky--lg mt-1">
                    {t.streak.startCta}
                  </Link>
                </div>
              ) : (
                <div className="card card--ink card-pad !p-7">
                  <div className="flex items-center gap-5">
                    <StreakFlame
                      state={summary?.streak.today_completed ? "lit" : "static"}
                      className="w-[72px] h-[72px] shrink-0"
                    />
                    <div>
                      <div className="t-display num">{data.current}</div>
                      <div className="t-h4 sec2">{t.streak.dayStreak}</div>
                    </div>
                    <span className="pill ml-auto self-start">{f(t.streak.longest, { n: data.longest })}</span>
                  </div>
                  <div className="mt-6 grid gap-2">
                    <Progress value={pct} tone="streak" label={t.streak.milestones} />
                    <span className="t-small sec2">
                      {next
                        ? f(t.streak.nextMilestone, { n: next.days - data.current, m: next.days })
                        : t.streak.allMilestones}
                    </span>
                  </div>
                  <div className="mt-6">
                    <div className="t-caption mb-2">{t.streak.weekTitle}</div>
                    <WeekStrip calendar={data.calendar} />
                  </div>
                </div>
              );
            })()}

            <section className="card card-pad">
              <h2 className="t-h3 mb-4">{t.streak.activity}</h2>
              <Heatmap calendar={data.calendar} goal={data.daily_goal} />
            </section>
          </div>

          <div className="grid gap-6">
            <section className="card card-pad">
              <div className="between">
                <h2 className="t-h3">{t.streak.freezeTitle}</h2>
                <span className="pill pill--gem">
                  <Snowflake /> {data.freezes}/{data.max_freezes}
                </span>
              </div>
              <p className="t-small sec2 mt-2">{t.streak.freezeDesc}</p>
              <div className="row mt-4">
                {Array.from({ length: data.max_freezes }).map((_, i) => (
                  <span
                    key={i}
                    className={cn(
                      "w-12 h-12 rounded-[14px] grid place-items-center border",
                      i < data.freezes
                        ? "bg-[var(--gem)] border-[var(--gem)] text-white"
                        : "border-dashed border-[var(--border-press)] text-[var(--text-muted)]"
                    )}
                  >
                    <Snowflake className="w-6 h-6" />
                  </span>
                ))}
                <span className="t-small sec2">{f(t.streak.freezeEquipped, { n: data.freezes, max: data.max_freezes })}</span>
              </div>
              {data.freezes < data.max_freezes && (
                <Link href="/dashboard/shop" className="btn-chunky btn-chunky--gem btn-chunky--sm mt-4">
                  <Gem /> {t.streak.buyFreeze}
                </Link>
              )}
            </section>

            <section className="card card-pad">
              <h2 className="t-h3">{t.streak.goalTitle}</h2>
              <p className="t-small sec2 mt-1 mb-4">{t.streak.goalDesc}</p>
              <div className="grid gap-3" role="radiogroup" aria-label={t.streak.goalTitle}>
                {goalOptions.map((g, i) => {
                  const selected = data.daily_goal === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={cn("option text-left", selected && "is-selected")}
                      onClick={() => !selected && void setGoal(g)}
                      disabled={savingGoal !== null}
                    >
                      <span className="flex-1">
                        <b className="font-heading">{t.streak.goalLabels[i] ?? `${g} XP`}</b>
                        <span className="block t-small sec2">{f(t.streak.goalPerDay, { n: g })}</span>
                      </span>
                      {selected && <Check className="w-5 h-5 text-[var(--gem-text)]" strokeWidth={3} />}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="card card-pad">
              <h2 className="t-h3 mb-4">{t.streak.milestones}</h2>
              <div className="row">
                {data.milestones.map((m) => (
                  <span
                    key={m.days}
                    className={cn("pill", m.achieved ? "pill--streak" : "")}
                    title={f(t.streak.milestoneReward, { n: m.gems })}
                  >
                    {m.achieved ? <Flame fill="currentColor" /> : <Lock />}
                    {m.days}
                    <span className="opacity-70">· {m.gems}</span>
                    <Gem />
                  </span>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </>
  );
}

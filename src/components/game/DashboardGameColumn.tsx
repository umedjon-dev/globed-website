"use client";

import { Check, Gift, Snowflake } from "lucide-react";
import Link from "next/link";
import { ErrorState, LeagueBadge, Ring, Skeleton, StreakFlame } from "@/components/ui";
import { useGamification } from "@/context/GamificationContext";
import { useT } from "@/i18n";
import { gamificationApi } from "@/lib/api";
import { formatDuration, useApi, useNow } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { StreakCalendarDay } from "@/types/api";
import { QuestRow, useQuestClaim } from "./quests";

/** Monday-first week strip built from a 7+ day calendar. */
export function WeekStrip({ calendar }: { calendar: StreakCalendarDay[] }) {
  const { t } = useT();
  const last = calendar[calendar.length - 1];
  if (!last) return null;
  const today = new Date(`${last.date}T00:00:00`);
  const dow = (today.getDay() + 6) % 7; // 0 = Monday
  const monday = new Date(today);
  monday.setDate(today.getDate() - dow);
  const byDate = new Map(calendar.map((d) => [d.date, d]));
  const days = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { key, i, info: byDate.get(key), future: i > dow };
  });
  return (
    <div className="week-strip">
      {days.map(({ key, i, info, future }) => {
        const done = info?.goal_met;
        const frozen = info?.frozen;
        const isToday = info?.is_today;
        const missed = !future && !isToday && info && !done && !frozen;
        return (
          <div
            key={key}
            className={cn("day-dot", done && "is-done", frozen && "is-frozen", isToday && "is-today", missed && "is-missed")}
          >
            <span className="day-dot__circle">
              {done ? <Check strokeWidth={3} /> : frozen ? <Snowflake /> : null}
            </span>
            {t.weekdaysShort[i]}
          </div>
        );
      })}
    </div>
  );
}

export function StreakCard() {
  const { t, f, plural } = useT();
  const { summary } = useGamification();
  const week = useApi(() => gamificationApi.streak(7), `streak7-${summary?.streak.current ?? "x"}-${summary?.xp.today ?? 0}`);
  if (!summary) return <Skeleton className="h-[156px] !rounded-[16px]" />;
  const s = summary.streak;
  return (
    <Link href="/dashboard/streak" className="card p-5 card--interactive flex flex-col justify-between gap-3 no-underline text-inherit h-full">
      <div className="between">
        <div className="flex items-center gap-2.5">
          <StreakFlame state={s.today_completed ? "lit" : s.current > 0 ? "static" : "inactive"} className="w-6 h-6" />
          <div className="flex items-baseline gap-1.5">
            <span className="t-h2 num">{s.current}</span>
            <span className="sec2 t-small">{plural(s.current, t.common.days)}</span>
          </div>
        </div>
        <span className="pill pill--sm" title={f(t.dashboard.freezes, { n: s.freezes })}>
          <Snowflake className="w-3.5 h-3.5 text-[var(--accent-text)]" /> {s.freezes}
        </span>
      </div>
      <div>
        {week.data ? (
          <WeekStrip calendar={week.data.calendar} />
        ) : week.error ? (
          <p className="t-caption">{t.common.errorGeneric}</p>
        ) : (
          <Skeleton className="h-[52px]" />
        )}
      </div>
    </Link>
  );
}

function GoalCard() {
  const { t, f } = useT();
  const { summary } = useGamification();
  if (!summary) return <Skeleton className="h-[112px] !rounded-[20px]" />;
  const g = summary.daily_goal;
  return (
    <Link href="/dashboard/streak" className="card card-pad card--interactive flex items-center gap-4 no-underline text-inherit">
      <Ring value={g.percent} size={72} thickness={8} tone="goal" label={t.dashboard.dailyGoal}>
        <span className="font-heading font-bold text-[16px] num">{g.percent}%</span>
      </Ring>
      <div className="min-w-0">
        <div className="t-h4">{t.dashboard.dailyGoal}</div>
        <div className="t-small sec2">{f(t.dashboard.goalProgress, { earned: g.earned_today, goal: g.goal })}</div>
        {g.completed && <div className="t-caption !text-[var(--accent-text)] mt-1">{t.dashboard.goalDone}</div>}
      </div>
    </Link>
  );
}

export function QuestPanel({ compact }: { compact?: boolean }) {
  const { t, f } = useT();
  const { summary, summaryError, refreshSummary } = useGamification();
  const now = useNow();
  const { claim, claimingId, modal } = useQuestClaim();
  if (!summary) {
    return summaryError ? (
      <div className="card">
        <ErrorState onRetry={() => void refreshSummary()} />
      </div>
    ) : (
      <Skeleton className="h-[240px] !rounded-[20px]" />
    );
  }
  const resetMs = now ? new Date(summary.ai_quota.resets_at).getTime() - now : 0;
  const done = summary.quests.filter((q) => q.completed).length;
  return (
    <div className="card card-pad">
      <div className="between">
        <span className="t-h4">{t.dashboard.questsToday}</span>
        {now > 0 && <span className="pill pill--sm">{f(t.quests.refreshIn, { time: formatDuration(resetMs, t.time) })}</span>}
      </div>
      {summary.quests.length === 0 ? (
        <p className="t-small sec2 mt-3">{t.quests.empty}</p>
      ) : (
        <div className="mt-1">
          {summary.quests.map((q) => (
            <QuestRow key={q.id} quest={q} onClaim={claim} claiming={claimingId === q.id} />
          ))}
        </div>
      )}
      {!compact && (
        <div className="row mt-2 pt-3 border-t border-[var(--border-muted)]">
          <span className={cn("chest", done === summary.quests.length && summary.quests.length > 0 && "is-ready")}>
            <Gift strokeWidth={1.9} />
          </span>
          <span className="t-small sec2 flex-1">
            {f(t.quests.chestProgress, { done, total: summary.quests.length })}
          </span>
          <Link href="/dashboard/quests" className="btn-chunky btn-chunky--ghost btn-chunky--sm">
            {t.common.seeAll}
          </Link>
        </div>
      )}
      {modal}
    </div>
  );
}

function LeagueCard() {
  const { t, f } = useT();
  const { summary } = useGamification();
  const now = useNow();
  if (!summary) return <Skeleton className="h-[96px] !rounded-[20px]" />;
  const l = summary.league;
  const name = t.leagues[l.tier - 1] ?? l.tier_name;
  return (
    <Link href="/dashboard/league" className="card card-pad card--interactive flex items-center gap-4 no-underline text-inherit">
      <LeagueBadge tier={l.tier} />
      <div className="min-w-0 flex-1">
        <div className="t-h4">{f(t.hud.league, { name })}</div>
        <div className="t-small sec2">
          {l.joined && l.rank ? f(t.dashboard.leagueRank, { rank: l.rank, size: l.group_size }) : t.dashboard.leagueNotJoined}
        </div>
      </div>
      {now > 0 && (
        <span className="pill pill--sm shrink-0">
          {formatDuration(new Date(l.ends_at).getTime() - now, t.time)}
        </span>
      )}
    </Link>
  );
}

export function StreakRiskBanner() {
  const { t, f } = useT();
  const { summary } = useGamification();
  if (!summary || !summary.streak.at_risk) return null;
  return (
    <div className="banner banner--risk" role="status">
      <StreakFlame className="w-7 h-7 shrink-0" />
      <div className="flex-1 min-w-0">
        <b>{f(t.streak.atRisk, { n: summary.streak.current })}</b>
        <div className="t-small sec2">{f(t.streak.atRiskDesc, { goal: summary.daily_goal.goal })}</div>
      </div>
      <Link href="/dashboard/lessons" className="btn-chunky btn-chunky--streak btn-chunky--sm">
        {t.streak.saveIt}
      </Link>
    </div>
  );
}

/** Right column of the dashboard (streak, goal, quests, league). */
export function DashboardGameColumn() {
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-1 content-start">
      <StreakCard />
      <GoalCard />
      <QuestPanel />
      <LeagueCard />
    </div>
  );
}

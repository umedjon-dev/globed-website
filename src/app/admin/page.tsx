"use client";

import { BadgeCheck, Bot, CreditCard, Crown, Flag, Flame, ShieldCheck, TrendingUp, UserCheck, Users } from "lucide-react";
import Link from "next/link";
import { RequirePerm, useAdminOverview } from "@/components/admin/AdminShell";
import { ErrorState, Skeleton } from "@/components/ui";
import { useT } from "@/i18n";
import { adminApi } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import type { AdminAnalyticsData, AdminOverview } from "@/types/api";

function SignupsChart({ data, label }: { data: AdminOverview["signups_last_30_days"]; label: string }) {
  const { formatDate } = useT();
  const W = 600;
  const H = 160;
  const P = { l: 28, r: 8, t: 10, b: 22 };
  const max = Math.max(1, ...data.map((d) => d.count));
  const step = (W - P.l - P.r) / Math.max(1, data.length);
  const bw = Math.max(2, step * 0.62);
  const y = (v: number) => P.t + (H - P.t - P.b) * (1 - v / max);
  const ticks = [0, Math.ceil(max / 2), max].filter((v, i, a) => a.indexOf(v) === i);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={label}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke="var(--border-muted)" strokeDasharray={v === 0 ? undefined : "3 4"} />
          <text x={P.l - 6} y={y(v) + 3} textAnchor="end" fontSize="10" fill="var(--text-muted)" fontFamily="var(--font-code)">
            {v}
          </text>
        </g>
      ))}
      {data.map((d, i) => {
        const h = H - P.b - y(d.count);
        return (
          <rect
            key={d.date}
            x={P.l + i * step + (step - bw) / 2}
            y={y(d.count)}
            width={bw}
            height={Math.max(d.count > 0 ? 2 : 0, h)}
            rx={2}
            fill={i === data.length - 1 ? "var(--accent)" : "color-mix(in srgb, var(--accent) 55%, var(--bg-sunken))"}
          >
            <title>{`${formatDate(d.date, { day: "numeric", month: "short" })}: ${d.count}`}</title>
          </rect>
        );
      })}
      {[0, Math.floor(data.length / 2), data.length - 1].map((i) =>
        data[i] ? (
          <text
            key={i}
            x={P.l + i * step + step / 2}
            y={H - 6}
            textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"}
            fontSize="10"
            fill="var(--text-muted)"
            fontFamily="var(--font-code)"
          >
            {formatDate(data[i].date, { day: "numeric", month: "short" })}
          </text>
        ) : null
      )}
    </svg>
  );
}

export default function AdminOverviewPage() {
  const { t, f, formatNumber, formatDate } = useT();
  const o = t.adm.overview;
  const { overview: d, error, reload } = useAdminOverview();
  const analytics = useApi<AdminAnalyticsData>(() => adminApi.analytics(), "adm-analytics");

  return (
    <RequirePerm perm="admin.overview">
      {!d && error ? (
        <ErrorState onRetry={reload} />
      ) : !d ? (
        <div className="stat-grid" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="stat-card">
              <Skeleton text className="w-1/2" />
              <Skeleton className="h-8 w-1/3" />
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <span className="stat-card__label">
                {o.users} <Users aria-hidden="true" />
              </span>
              <span className="stat-card__value">{formatNumber(d.users.total)}</span>
              <span className="stat-card__foot">
                <span className="delta delta--up">{f(o.newWeek, { n: d.users.new_7d })}</span>
              </span>
            </div>
            <div className="stat-card">
              <span className="stat-card__label">
                {o.activeToday} <Flame aria-hidden="true" />
              </span>
              <span className="stat-card__value">{formatNumber(d.users.active_today)}</span>
              <span className="stat-card__foot">
                {o.banned}: <span className="mono">{d.users.banned}</span>
              </span>
            </div>
            <div className="stat-card">
              <span className="stat-card__label">
                {o.pro} <Crown aria-hidden="true" />
              </span>
              <span className="stat-card__value">{formatNumber(d.pro_count)}</span>
              <span className="stat-card__foot">
                {o.verified}: <span className="mono">{d.users.verified_students}</span>
              </span>
            </div>
            <div className="stat-card">
              <span className="stat-card__label">
                {o.pending} <ShieldCheck aria-hidden="true" />
              </span>
              <span className="stat-card__value">
                {d.pending_purchases + d.pending_posts + d.pending_verifications + d.open_reports}
              </span>
              <span className="stat-card__foot flex-wrap">
                <Link href="/admin/subscriptions" className="pill pill--sm">
                  <CreditCard className="w-3 h-3" /> {d.pending_purchases}
                </Link>
                <Link href="/admin/moderation" className="pill pill--sm">
                  <ShieldCheck className="w-3 h-3" /> {d.pending_posts}
                </Link>
                <Link href="/admin/verifications" className="pill pill--sm">
                  <BadgeCheck className="w-3 h-3" /> {d.pending_verifications}
                </Link>
                <Link href="/admin/reports" className="pill pill--sm">
                  <Flag className="w-3 h-3" /> {d.open_reports}
                </Link>
              </span>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
            <section className="card card-pad grid gap-3 min-w-0">
              <div className="between flex-wrap">
                <h2 className="t-h4">{o.signups}</h2>
                <span className="pill pill--mono pill--sm">
                  {f(o.signupsTotal, { n: d.signups_last_30_days.reduce((a, x) => a + x.count, 0) })}
                </span>
              </div>
              <SignupsChart data={d.signups_last_30_days} label={o.signups} />
              <p className="t-caption">{f(o.updated, { time: formatDate(d.generated_at, { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" }) })}</p>
            </section>
            <section className="card min-w-0">
              <div className="card__head px-5 py-4 border-b border-[var(--border-muted)] between">
                <h2 className="t-h4">{o.topStreaks}</h2>
                <button type="button" className="btn-chunky btn-chunky--ghost btn-chunky--sm" onClick={reload}>
                  {t.common.retry}
                </button>
              </div>
              {d.top_streaks.length === 0 ? (
                <p className="t-small sec2 p-5">—</p>
              ) : (
                <ol className="grid">
                  {d.top_streaks.map((s, i) => (
                    <li key={s.user_id} className="flex items-center gap-3 px-5 py-3 border-b border-[var(--border-muted)] last:border-0">
                      <span className="mono text-[12px] text-[var(--text-muted)] w-5">{i + 1}</span>
                      <UserCheck className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                      <Link href={`/u/${s.handle}`} className="flex-1 min-w-0 truncate-1 font-semibold text-[14px]">
                        {s.display_name}
                      </Link>
                      <span className="pill pill--streak pill--sm">
                        <Flame className="w-3 h-3" /> {s.current_streak}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          {analytics.data && (
            <div className="grid gap-4 lg:grid-cols-2 mt-4">
              <section className="card card-pad grid gap-3">
                <h2 className="t-h4 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[var(--accent-text)]" />
                  Admissions Funnel & KPIs
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[13px]">
                  <div className="p-2.5 rounded-[10px] border border-[var(--border-subtle)]">
                    <div className="text-[11px] text-[var(--text-muted)]">Onboarding</div>
                    <div className="font-mono-num font-bold text-[17px]">{analytics.data.kpis.onboarding_completion_rate}%</div>
                  </div>
                  <div className="p-2.5 rounded-[10px] border border-[var(--border-subtle)]">
                    <div className="text-[11px] text-[var(--text-muted)]">Roadmap tasks</div>
                    <div className="font-mono-num font-bold text-[17px]">{analytics.data.kpis.roadmap_completion_rate}%</div>
                  </div>
                  <div className="p-2.5 rounded-[10px] border border-[var(--border-subtle)]">
                    <div className="text-[11px] text-[var(--text-muted)]">Avg diagnostic</div>
                    <div className="font-mono-num font-bold text-[17px]">{analytics.data.kpis.avg_diagnostic_score}%</div>
                  </div>
                  <div className="p-2.5 rounded-[10px] border border-[var(--border-subtle)]">
                    <div className="text-[11px] text-[var(--text-muted)]">Mock attempts</div>
                    <div className="font-mono-num font-bold text-[17px]">{analytics.data.kpis.exam_attempts_total}</div>
                  </div>
                  <div className="p-2.5 rounded-[10px] border border-[var(--border-subtle)]">
                    <div className="text-[11px] text-[var(--text-muted)]">Applications</div>
                    <div className="font-mono-num font-bold text-[17px]">
                      {analytics.data.kpis.applications_accepted}/{analytics.data.kpis.applications_total}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-[10px] border border-[var(--border-subtle)]">
                    <div className="text-[11px] text-[var(--text-muted)]">Scholarships</div>
                    <div className="font-mono-num font-bold text-[17px]">{analytics.data.kpis.scholarships_tracked}</div>
                  </div>
                </div>
              </section>

              <section className="card card-pad grid gap-3">
                <h2 className="t-h4 flex items-center gap-2">
                  <Bot className="w-4 h-4 text-[var(--accent-text)]" />
                  AI Telemetry & Research Review
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[13px]">
                  <div className="p-2.5 rounded-[10px] border border-[var(--border-subtle)]">
                    <div className="text-[11px] text-[var(--text-muted)]">AI Requests</div>
                    <div className="font-mono-num font-bold text-[17px]">{analytics.data.ai_monitoring.requests_total}</div>
                  </div>
                  <div className="p-2.5 rounded-[10px] border border-[var(--border-subtle)]">
                    <div className="text-[11px] text-[var(--text-muted)]">Fallback Rate</div>
                    <div className="font-mono-num font-bold text-[17px]">{analytics.data.ai_monitoring.fallback_rate_percent}%</div>
                  </div>
                  <div className="p-2.5 rounded-[10px] border border-[var(--border-subtle)]">
                    <div className="text-[11px] text-[var(--text-muted)]">Est. Tokens</div>
                    <div className="font-mono-num font-bold text-[17px]">{analytics.data.ai_monitoring.tokens_estimated}</div>
                  </div>
                  <div className="p-2.5 rounded-[10px] border border-[var(--border-subtle)]">
                    <div className="text-[11px] text-[var(--text-muted)]">RAG Sources</div>
                    <div className="font-mono-num font-bold text-[17px]">{analytics.data.ai_monitoring.rag_sources_count}</div>
                  </div>
                  <div className="p-2.5 rounded-[10px] border border-[var(--border-subtle)]">
                    <div className="text-[11px] text-[var(--text-muted)]">Pending Review</div>
                    <div className="font-mono-num font-bold text-[17px]">{analytics.data.ai_monitoring.research_needs_review}</div>
                  </div>
                </div>
              </section>
            </div>
          )}
        </>
      )}
    </RequirePerm>
  );
}

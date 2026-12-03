"use client";

import { ChevronsDown, ChevronsUp, Clock, Crown, Trophy } from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";
import { Avatar, EmptyState, ErrorState, LeagueBadge, PageHeader, Skeleton } from "@/components/ui";
import { useT } from "@/i18n";
import { gamificationApi } from "@/lib/api";
import { errorText, formatDuration, useApi, useNow } from "@/lib/hooks";
import { cn } from "@/lib/utils";

const CROWN_COLORS = ["#D49A00", "#8C969F", "#A8622E"];

export default function LeaguePage() {
  const { t, f, formatNumber, formatDate } = useT();
  const res = useApi(() => gamificationApi.league(), "league");
  const now = useNow();
  const data = res.data;
  const tierName = (tier: number, fallback = "") => t.leagues[tier - 1] ?? fallback;

  return (
    <>
      <PageHeader title={t.league.title} icon={Trophy} />
      {res.error && !data ? (
        <div className="card">
          <ErrorState message={errorText(res.error, t.common.errorGeneric)} onRetry={res.reload} />
        </div>
      ) : !data ? (
        <div className="grid lg:grid-cols-[1.3fr_1fr] gap-6" aria-busy="true">
          <Skeleton className="h-[520px] !rounded-[20px]" />
          <Skeleton className="h-[300px] !rounded-[20px]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-6 items-start">
          <section className="card card-pad grid gap-5 min-w-0">
            {/* league path */}
            <div className="flex items-end gap-2 overflow-x-auto pb-1" aria-label={t.league.path}>
              {Array.from({ length: 10 }).map((_, i) => {
                const tier = i + 1;
                return (
                  <LeagueBadge
                    key={tier}
                    tier={tier}
                    size={tier === data.tier ? "lg" : "sm"}
                    locked={tier > data.tier}
                    label={tierName(tier)}
                  />
                );
              })}
            </div>
            <div>
              <h2 className="t-h2">{f(t.hud.league, { name: tierName(data.tier, data.tier_name) })}</h2>
              <div className="row mt-2">
                <span className="pill pill--accent">
                  <ChevronsUp /> {f(t.league.promoteTop, { n: data.promote_top })}
                </span>
                {data.tier > 1 && (
                  <span className="pill pill--danger">
                    <ChevronsDown /> {f(t.league.demoteBottom, { n: data.demote_bottom })}
                  </span>
                )}
                {now > 0 && (
                  <span className="pill">
                    <Clock /> {f(t.league.endsIn, { time: formatDuration(new Date(data.ends_at).getTime() - now, t.time) })}
                  </span>
                )}
              </div>
            </div>

            {!data.joined || data.members.length === 0 ? (
              <EmptyState
                title={t.league.notJoinedTitle}
                description={t.league.notJoinedDesc}
                action={
                  <Link href="/dashboard/tracks" className="btn-chunky btn-chunky--primary">
                    {t.league.startLearning}
                  </Link>
                }
              />
            ) : (
              <div className="grid gap-1" role="table" aria-label={t.league.title}>
                {data.members.map((m, idx) => {
                  const showUp = idx === data.promote_top - 1 && data.members.length > data.promote_top;
                  const demoteStart = data.members.length - data.demote_bottom;
                  const showDown = data.tier > 1 && idx === demoteStart && demoteStart > 0;
                  return (
                    <Fragment key={m.user_id}>
                      {showDown && <div className="zone-divider zone-divider--down">{t.league.demotionZone}</div>}
                      <div
                        role="row"
                        className={cn(
                          "lb-row",
                          m.zone === "promotion" && "is-promote",
                          m.zone === "demotion" && "is-demote",
                          m.is_me && "is-me sticky bottom-[calc(var(--bottom-nav-height)+8px)] lg:bottom-2 z-10"
                        )}
                      >
                        <span className="lb-row__rank" role="cell">
                          {m.rank <= 3 ? (
                            <Crown className="w-5 h-5 mx-auto" fill={CROWN_COLORS[m.rank - 1]} color={CROWN_COLORS[m.rank - 1]} aria-label={`#${m.rank}`} />
                          ) : (
                            m.rank
                          )}
                        </span>
                        <Avatar name={m.display_name} size="sm" frame={m.frame} />
                        <span className="truncate" role="cell">
                          {m.display_name}
                          {m.is_me && <span className="opacity-70"> · {t.common.you}</span>}
                        </span>
                        <span className="lb-row__xp" role="cell">
                          {formatNumber(m.weekly_xp)} XP
                        </span>
                      </div>
                      {showUp && <div className="zone-divider zone-divider--up">{t.league.promotionZone}</div>}
                    </Fragment>
                  );
                })}
              </div>
            )}
          </section>

          <div className="grid gap-6">
            <section className="card card--ink card-pad grid gap-3">
              <h2 className="t-h3">{t.league.yourWeek}</h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="card-hud">
                  <div>
                    <div className="t-stat">{formatNumber(data.weekly_xp)}</div>
                    <div className="t-caption">{t.league.weeklyXp}</div>
                  </div>
                </div>
                <div className="card-hud">
                  <div>
                    <div className="t-stat">{data.rank ?? "—"}</div>
                    <div className="t-caption">{t.league.rank}</div>
                  </div>
                </div>
              </div>
              <p className="t-caption">
                {formatDate(data.week_start, { day: "numeric", month: "short" })} —{" "}
                {formatDate(data.week_end, { day: "numeric", month: "short" })}
              </p>
              <p className="t-small sec2">{t.league.rewardsNote}</p>
            </section>
            <section className="card card-pad">
              <h2 className="t-h3 mb-3">{t.league.allLeagues}</h2>
              <ul className="grid gap-1">
                {Array.from({ length: 10 }).map((_, i) => {
                  const tier = 10 - i;
                  return (
                    <li
                      key={tier}
                      className={cn(
                        "flex items-center gap-3 px-2 py-1.5 rounded-[12px]",
                        tier === data.tier && "bg-[var(--bg-surface-elevated)] font-semibold"
                      )}
                    >
                      <LeagueBadge tier={tier} size="sm" locked={tier > data.tier} />
                      <span className="flex-1 font-heading">{tierName(tier)}</span>
                      {tier === data.tier && <span className="pill pill--sm pill--ink">{t.league.current}</span>}
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </div>
      )}
    </>
  );
}

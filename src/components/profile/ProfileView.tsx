"use client";

import {
  BadgeCheck,
  Briefcase,
  Camera,
  Code2,
  Flame,
  ImageIcon,
  Link2,
  Lock,
  MessageSquare,
  Pencil,
  Send,
  Trophy,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { AchievementIcon, Avatar, EmptyState, LeagueBadge, Skeleton, UniMark } from "@/components/ui";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import type { ProfileLinks, PublicProfile } from "@/types/api";

const LINK_ICONS: Record<keyof ProfileLinks, typeof Code2> = {
  github: Code2,
  portfolio: Link2,
  instagram: Camera,
  telegram: Send,
  linkedin: Briefcase,
};

/** "https://github.com/octocat" → "github.com/octocat" */
export function prettyUrl(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}

const TIER_MAP: Record<string, string> = { bronze: "bronze", silver: "silver", gold: "gold", diamond: "diamond", platinum: "diamond" };

export function ProfileSkeleton() {
  return (
    <div className="card overflow-hidden" aria-busy="true">
      <Skeleton className="h-[clamp(120px,22vw,240px)] !rounded-none" />
      <div className="p-6 flex gap-4 items-end">
        <Skeleton circle className="w-[112px] h-[112px] -mt-16 shrink-0" />
        <div className="grid gap-2 flex-1">
          <Skeleton text className="w-1/3" />
          <Skeleton text className="w-1/2" />
        </div>
      </div>
      <div className="px-6 pb-6 grid gap-3">
        <Skeleton text className="w-full" />
        <Skeleton text className="w-4/5" />
      </div>
    </div>
  );
}

export function ProfileView({
  data,
  own,
  isPro,
  extra,
}: {
  data: PublicProfile;
  own?: boolean;
  isPro?: boolean;
  extra?: React.ReactNode;
}) {
  const { t, f, formatDate, formatNumber } = useT();
  const p = t.prof;
  const name = data.display_name || data.handle;

  const head = (
    <div className="profile-head">
      <Avatar name={name} size="xl" src={data.avatar_url} frame={data.frame ?? { code: "none" }} className="justify-self-start self-start" />
      <div className="min-w-0 pb-1 grid gap-1">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <h1 className="t-h1 [overflow-wrap:anywhere]">{name}</h1>
          {isPro && <span className="pro-badge">PRO</span>}
          {data.is_verified_student && (
            <span className="verified-badge" title={p.verified}>
              <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" /> {p.verified}
            </span>
          )}
          {data.role && data.role !== "student" && <span className="pill pill--sm pill--mod">{t.roles[data.role]}</span>}
        </div>
        <p className="t-small sec2 [overflow-wrap:anywhere]">
          <span className="mono">@{data.handle}</span>
          {data.bio ? ` · ${data.bio}` : ""}
        </p>
      </div>
      <div className="row">
        {own && (
          <Link href="/dashboard/profile/edit" className="btn-chunky btn-chunky--primary btn-chunky--sm">
            <Pencil /> {p.edit}
          </Link>
        )}
        {own && (
          <Link href={`/u/${data.handle}`} className="btn-chunky btn-chunky--secondary btn-chunky--sm">
            {p.viewPublic}
          </Link>
        )}
      </div>
    </div>
  );

  const cover = (
    <div className="profile-cover">
      {data.banner_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={data.banner_url} alt="" />
      )}
      {own && (
        <Link href="/dashboard/profile/edit#media" className="btn-chunky btn-chunky--secondary btn-chunky--sm profile-cover__edit">
          <ImageIcon /> {p.cover}
        </Link>
      )}
    </div>
  );

  if (data.is_private) {
    return (
      <div className="card overflow-hidden">
        {cover}
        {head}
        <EmptyState icon={Lock} title={p.privateTitle} description={p.privateText} />
      </div>
    );
  }

  const links = Object.entries(data.links ?? {}).filter(([, v]) => v) as [keyof ProfileLinks, string][];
  const stats = data.stats;
  const grade = data.grade ? (p.grades as Record<string, string>)[data.grade] ?? data.grade : "";
  const place = [data.city, data.country].filter(Boolean).join(", ");
  const targets = data.target_universities ?? [];
  const countryName = (c: string) => (t.adm.unis.countries as Record<string, string>)[c] ?? c;

  return (
    <div className="card overflow-hidden">
      {cover}
      {head}
      <div className="px-4 sm:px-6 pb-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start">
        <div className="grid gap-5 min-w-0">
          <div className="ticket" style={{ ["--tear-bg" as string]: "var(--bg-surface)" }}>
            <div className="ticket__main">
              <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(130px,1fr))]">
                <div className="ticket-field">
                  <span className="ticket-field__k">{p.school_k}</span>
                  <span className="ticket-field__v">{data.school || "—"}</span>
                </div>
                <div className="ticket-field">
                  <span className="ticket-field__k">{p.grade_k}</span>
                  <span className="ticket-field__v">{grade || "—"}</span>
                </div>
                <div className="ticket-field">
                  <span className="ticket-field__k">{p.city_k}</span>
                  <span className="ticket-field__v">{place || "—"}</span>
                </div>
                <div className="ticket-field">
                  <span className="ticket-field__k">{p.joined}</span>
                  <span className="ticket-field__v mono uppercase">
                    {data.joined_at ? formatDate(data.joined_at, { month: "short", year: "numeric" }) : "—"}
                  </span>
                </div>
              </div>
            </div>
            <div className="ticket__stub">
              <div className="ticket-field">
                <span className="ticket-field__k">{p.level}</span>
                <span className="ticket-code">{String(stats?.level ?? 1).padStart(2, "0")}</span>
              </div>
              <span className="t-caption mono">{formatNumber(stats?.xp ?? 0)} XP</span>
            </div>
          </div>

          {links.length > 0 && (
            <div className="grid gap-2">
              <span className="t-eyebrow">{p.links}</span>
              <div className="tag-row">
                {links.map(([k, url]) => {
                  const Icon = LINK_ICONS[k] ?? Link2;
                  return (
                    <a key={k} className="link-chip max-w-full" href={url} target="_blank" rel="noopener noreferrer nofollow">
                      <Icon aria-hidden="true" />
                      <span>{prettyUrl(url)}</span>
                    </a>
                  );
                })}
              </div>
            </div>
          )}

          {(data.interests?.length ?? 0) > 0 && (
            <div className="grid gap-2">
              <span className="t-eyebrow">{p.interests}</span>
              <div className="tag-row">
                {data.interests!.map((i) => (
                  <span key={i} className="pill">
                    {i}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-2">
            <div className="between">
              <span className="t-eyebrow">{p.targets}</span>
              {targets.length > 0 && (
                <span className={cn("ms-counter", targets.length >= 5 ? "is-full" : targets.length >= 3 ? "is-ok" : "is-under")}>
                  {targets.length}/5
                </span>
              )}
            </div>
            {targets.length === 0 ? (
              <p className="t-small sec2">
                {p.noTargets}
                {own && (
                  <>
                    {" · "}
                    <Link href="/dashboard/profile/edit#targets" className="text-[var(--accent-text)] underline">
                      {t.targets.emptyCta}
                    </Link>
                  </>
                )}
              </p>
            ) : (
              <ol className="grid gap-2">
                {targets.map((u, i) => (
                  <li key={u.id} className="card card--flat flex gap-3 items-center !p-3 min-w-0">
                    <UniMark name={u.name} logo={u.logo_url} flag={u.flag} size="lg" />
                    <div className="min-w-0 flex-1">
                      <b className="block font-semibold truncate-1">{u.name}</b>
                      <span className="t-caption block truncate-1">{[countryName(String(u.country)), u.city].filter(Boolean).join(" · ")}</span>
                    </div>
                    <span className={cn("pill pill--sm pill--mono", i === 0 && "pill--accent")}>#{u.priority ?? i + 1}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        <div className="grid gap-5 min-w-0">
          <div className="stat-grid !grid-cols-2">
            <div className="stat-card">
              <span className="stat-card__label">
                {p.stats.streak} <Flame aria-hidden="true" />
              </span>
              <span className="stat-card__value">{stats?.streak ?? 0}</span>
              <span className="stat-card__foot">{f(p.stats.best, { n: stats?.longest_streak ?? 0 })}</span>
            </div>
            <div className="stat-card">
              <span className="stat-card__label">
                {p.stats.league} <Trophy aria-hidden="true" />
              </span>
              {stats?.league ? (
                <span className="flex items-center gap-2 min-w-0">
                  <LeagueBadge tier={stats.league.tier} size="sm" />
                  <span className="font-semibold truncate-1">{t.leagues[stats.league.tier - 1] ?? stats.league.tier_name}</span>
                </span>
              ) : (
                <span className="t-small sec2">{p.noLeague}</span>
              )}
            </div>
            <div className="stat-card">
              <span className="stat-card__label">
                {p.stats.posts} <MessageSquare aria-hidden="true" />
              </span>
              <span className="stat-card__value">{stats?.posts_count ?? 0}</span>
            </div>
            <div className="stat-card">
              <span className="stat-card__label">
                {p.stats.xp} <Zap aria-hidden="true" />
              </span>
              <span className="stat-card__value">{formatNumber(stats?.xp ?? 0)}</span>
            </div>
          </div>

          <section className="card card-pad grid gap-4">
            <span className="t-eyebrow">{f(p.stamps, { n: stats?.achievements_count ?? data.achievements?.length ?? 0 })}</span>
            {(data.achievements?.length ?? 0) === 0 ? (
              <p className="t-small sec2">{p.noStamps}</p>
            ) : (
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-x-3 gap-y-5 justify-items-center">
                {data.achievements!.map((a) => (
                  <li key={a.code} className="grid justify-items-center gap-2 text-center min-w-0" title={a.title}>
                    <span className="medal !w-14 !h-14" data-tier={TIER_MAP[a.tier] ?? "bronze"}>
                      <AchievementIcon name={a.icon} className="!w-[22px] !h-[22px]" />
                    </span>
                    <span className="t-caption line-clamp-2">{a.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {extra}
        </div>
      </div>
    </div>
  );
}

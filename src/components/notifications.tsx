"use client";

import { Award, BadgeCheck, Check, Flame, Hourglass, MessageCircle, Snowflake, Target, TriangleAlert, X } from "lucide-react";
import { LeagueBadge } from "@/components/ui";
import { achievementText, useT, type Dict } from "@/i18n";
import { useNow } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { AppNotification } from "@/types/api";

export function notificationHref(n: AppNotification): string {
  const postId = n.data?.post_id;
  switch (n.type) {
    case "post_approved":
    case "post_rejected":
    case "post_comment":
      return typeof postId === "number" ? `/dashboard/community/${postId}` : "/dashboard/community";
    case "streak_at_risk":
    case "streak_milestone":
    case "streak_freeze_used":
    case "streak_lost":
      return "/dashboard/streak";
    case "league_promoted":
    case "league_demoted":
      return "/dashboard/league";
    case "achievement_unlocked":
      return "/dashboard/achievements";
    case "quest_completed":
      return "/dashboard/quests";
    case "verification_approved":
    case "verification_rejected":
      return "/dashboard/community/verify";
    default:
      return "/dashboard/notifications";
  }
}

function NotificationIcon({ n }: { n: AppNotification }) {
  const base = "avatar shrink-0";
  switch (n.type) {
    case "streak_at_risk":
    case "streak_milestone":
    case "streak_lost":
      return (
        <span className={base} style={{ background: "var(--streak-soft)", color: "var(--streak)" }}>
          <Flame className="w-5 h-5" fill="currentColor" />
        </span>
      );
    case "streak_freeze_used":
      return (
        <span className={base} style={{ background: "var(--gem-soft)", color: "var(--gem-text)" }}>
          <Snowflake className="w-5 h-5" />
        </span>
      );
    case "league_promoted":
    case "league_demoted": {
      const tier = typeof n.data?.tier === "number" ? n.data.tier : 1;
      return (
        <span className="w-10 grid place-items-center">
          <LeagueBadge tier={tier} size="sm" />
        </span>
      );
    }
    case "achievement_unlocked":
      return (
        <span className={base} style={{ background: "var(--xp-soft)", color: "var(--text-primary)" }}>
          <Award className="w-5 h-5" />
        </span>
      );
    case "quest_completed":
      return (
        <span className={base} style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
          <Target className="w-5 h-5" />
        </span>
      );
    case "post_approved":
      return (
        <span className={base} style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
          <Check className="w-5 h-5" strokeWidth={3} />
        </span>
      );
    case "post_rejected":
    case "verification_rejected":
      return (
        <span className={base} style={{ background: "var(--danger-soft)", color: "var(--danger-text)" }}>
          {n.type === "post_rejected" ? <X className="w-5 h-5" /> : <TriangleAlert className="w-5 h-5" />}
        </span>
      );
    case "post_comment":
      return (
        <span className={base}>
          <MessageCircle className="w-5 h-5" />
        </span>
      );
    case "verification_approved":
      return (
        <span className={base} style={{ background: "var(--gem-soft)", color: "var(--gem-text)" }}>
          <BadgeCheck className="w-5 h-5" />
        </span>
      );
    default:
      return (
        <span className={base}>
          <Hourglass className="w-5 h-5" />
        </span>
      );
  }
}

export function NotificationRow({
  n,
  onOpen,
}: {
  n: AppNotification;
  onOpen: (n: AppNotification) => void;
}) {
  const { t, f, timeAgo } = useT();
  const now = useNow();
  const { title, body } = notificationText(t, f, n);
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className={cn("notif-item w-full text-left hover:bg-[var(--bg-surface-elevated)]", !n.is_read && "is-unread")}
    >
      <NotificationIcon n={n} />
      <div className="min-w-0">
        <div className="t-small">
          <b>{title}</b>
          {body ? <span className="sec2"> {body}</span> : null}
        </div>
        <div className="t-caption mt-0.5">{now ? timeAgo(n.created_at, now) : ""}</div>
      </div>
    </button>
  );
}

/** Achievement notifications are stored in English on the server; render them in the UI language by code. */
export function notificationText(
  t: Dict,
  f: (template: string, vars?: Record<string, string | number>) => string,
  n: AppNotification
): { title: string; body: string } {
  const code = typeof n.data?.code === "string" ? n.data.code : null;
  if (n.type === "achievement_unlocked" && code && code in (t.gameText.achievements as Record<string, unknown>)) {
    const a = achievementText(t, { code, title: n.title, description: n.body });
    return { title: f(t.gameText.achievementUnlocked, { title: a.title }), body: a.desc };
  }
  return { title: n.title, body: n.body };
}

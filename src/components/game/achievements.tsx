"use client";

import { Lock } from "lucide-react";
import { AchievementIcon, Progress } from "@/components/ui";
import { achievementText, useT } from "@/i18n";
import { cn } from "@/lib/utils";
import type { Achievement } from "@/types/api";

const TIER_ORDER = { bronze: 0, silver: 1, gold: 2 } as const;
const ROMAN = ["I", "II", "III", "IV"];

export interface BadgeGroup {
  group: string;
  tiers: Achievement[];
  top: Achievement | null; // highest unlocked
  next: Achievement | null; // next locked tier
}

export function groupAchievements(list: Achievement[]): BadgeGroup[] {
  const map = new Map<string, Achievement[]>();
  for (const a of list) map.set(a.group, [...(map.get(a.group) ?? []), a]);
  return [...map.entries()].map(([group, items]) => {
    const tiers = [...items].sort((a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier] || a.threshold - b.threshold);
    const unlocked = tiers.filter((x) => x.unlocked);
    return {
      group,
      tiers,
      top: unlocked[unlocked.length - 1] ?? null,
      next: tiers.find((x) => !x.unlocked) ?? null,
    };
  });
}

export function Medal({ a, locked, level, small }: { a: Achievement; locked?: boolean; level?: number; small?: boolean }) {
  return (
    <span
      className={cn("medal", locked && "is-locked", small && "!w-14 !h-14 !rounded-[18px]")}
      data-tier={a.tier}
      aria-hidden="true"
    >
      {locked ? <Lock /> : <AchievementIcon name={a.icon} />}
      {level !== undefined && !locked && <span className="medal__level">{ROMAN[level] ?? level + 1}</span>}
    </span>
  );
}

export function BadgeCard({ g, onOpen }: { g: BadgeGroup; onOpen: (g: BadgeGroup) => void }) {
  const { t, f } = useT();
  const shown = g.top ?? g.tiers[0];
  const target = g.next;
  const pct = target ? (Math.min(target.progress, target.threshold) / target.threshold) * 100 : 100;
  return (
    <button
      type="button"
      onClick={() => onOpen(g)}
      className="card card--interactive card-pad grid justify-items-center text-center gap-2.5 !pt-6"
    >
      <Medal a={shown} locked={!g.top} level={g.top ? g.tiers.indexOf(g.top) : undefined} />
      <div className="t-h4 mt-2">{achievementText(t, shown).title}</div>
      <p className="t-caption !text-[var(--text-secondary)] line-clamp-3">{achievementText(t, target ?? shown).desc}</p>
      <div className="w-full grid gap-1.5 mt-auto">
        <Progress value={pct} small tone="xp" label={achievementText(t, shown).title} />
        <span className="t-caption">
          {target
            ? f(t.achievements.progressTo, {
                p: Math.min(target.progress, target.threshold),
                t: target.threshold,
                tier: t.achievements.tiers[target.tier],
              })
            : t.achievements.maxed}
        </span>
      </div>
    </button>
  );
}


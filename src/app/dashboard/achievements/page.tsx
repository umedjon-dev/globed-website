"use client";

import { Award, Gem } from "lucide-react";
import { useMemo, useState } from "react";
import { BadgeCard, groupAchievements, Medal, type BadgeGroup } from "@/components/game/achievements";
import { EmptyState, ErrorState, Modal, PageHeader, Progress, Skeleton, Tabs } from "@/components/ui";
import { achievementText, useT } from "@/i18n";
import { gamificationApi } from "@/lib/api";
import { errorText, useApi } from "@/lib/hooks";

type Filter = "all" | "unlocked" | "progress";

export default function AchievementsPage() {
  const { t, f, formatDate } = useT();
  const res = useApi(() => gamificationApi.achievements(), "achievements");
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<BadgeGroup | null>(null);

  const groups = useMemo(() => groupAchievements(res.data?.achievements ?? []), [res.data]);
  const filtered = groups.filter((g) =>
    filter === "unlocked" ? g.top !== null : filter === "progress" ? g.next !== null && g.next.progress > 0 : true
  );

  return (
    <>
      <PageHeader
        title={t.achievements.title}
        subtitle={t.achievements.subtitle}
        icon={Award}
        actions={
          res.data && (
            <span className="pill pill--xp">
              {f(t.achievements.unlockedOf, { n: res.data.unlocked_count, total: res.data.total_count })}
            </span>
          )
        }
      />
      <Tabs
        value={filter}
        onChange={setFilter}
        label={t.achievements.title}
        options={[
          { value: "all", label: t.achievements.tabAll },
          { value: "unlocked", label: t.achievements.tabUnlocked },
          { value: "progress", label: t.achievements.tabProgress },
        ]}
      />

      {res.error && !res.data ? (
        <div className="card">
          <ErrorState message={errorText(res.error, t.common.errorGeneric)} onRetry={res.reload} />
        </div>
      ) : !res.data ? (
        <div className="grid gap-5 grid-cols-[repeat(auto-fill,minmax(180px,1fr))]" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-[230px] !rounded-[20px]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Award}
            title={filter === "unlocked" ? t.achievements.emptyUnlocked : t.achievements.emptyProgress}
          />
        </div>
      ) : (
        <div className="grid gap-5 grid-cols-[repeat(auto-fill,minmax(180px,1fr))]">
          {filtered.map((g) => (
            <BadgeCard key={g.group} g={g} onOpen={setOpen} />
          ))}
        </div>
      )}

      <Modal open={open !== null} onClose={() => setOpen(null)} label={open?.tiers[0] ? achievementText(t, open.tiers[0]).title : ""}>
        {open && (
          <div className="grid gap-4 text-left">
            <h2 className="t-h2 text-center">{achievementText(t, open.top ?? open.tiers[0]).title}</h2>
            <div className="t-caption text-center">{t.achievements.allTiers}</div>
            {open.tiers.map((a, i) => (
              <div key={a.code} className="flex items-center gap-4">
                <Medal a={a} locked={!a.unlocked} level={i} small />
                <div className="flex-1 min-w-0 grid gap-1">
                  <div className="between">
                    <b className="font-heading">{t.achievements.tiers[a.tier]}</b>
                    <span className="price-gem text-[var(--gem-text)] text-[13px]">
                      <Gem className="w-3.5 h-3.5" /> {a.reward_gems}
                    </span>
                  </div>
                  <span className="t-small sec2">{achievementText(t, a).desc}</span>
                  {a.unlocked ? (
                    <span className="t-caption !text-[var(--accent-text)]">
                      {f(t.achievements.unlockedAt, { date: formatDate(a.unlocked_at) })}
                    </span>
                  ) : (
                    <>
                      <Progress value={(Math.min(a.progress, a.threshold) / a.threshold) * 100} small tone="xp" />
                      <span className="t-caption">
                        {Math.min(a.progress, a.threshold)} / {a.threshold}
                      </span>
                    </>
                  )}
                </div>
              </div>
            ))}
            <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--block" onClick={() => setOpen(null)}>
              {t.common.close}
            </button>
          </div>
        )}
      </Modal>
    </>
  );
}

"use client";

import { Clock, Gem, Gift, Target } from "lucide-react";
import { useState } from "react";
import { QuestRow, useQuestClaim } from "@/components/game/quests";
import { Confetti, EmptyState, ErrorState, Modal, PageHeader, Skeleton, Spinner } from "@/components/ui";
import { useGamification } from "@/context/GamificationContext";
import { useT } from "@/i18n";
import { gamificationApi } from "@/lib/api";
import { errorText, formatDuration, useApi, useNow } from "@/lib/hooks";
import { cn } from "@/lib/utils";

export default function QuestsPage() {
  const { t, f } = useT();
  const { summary, patchSummary } = useGamification();
  const quests = useApi(() => gamificationApi.quests(), "quests");
  const now = useNow();
  const { claim, claimingId, modal } = useQuestClaim((q) =>
    quests.mutate((d) => (d ? { ...d, quests: d.quests.map((x) => (x.id === q.id ? q : x)) } : d))
  );
  const [opening, setOpening] = useState(false);
  const [chest, setChest] = useState<number | null>(null);

  const list = quests.data?.quests ?? [];
  const done = list.filter((q) => q.completed).length;
  const allDone = list.length > 0 && done === list.length;
  const unclaimed = list.filter((q) => q.completed && !q.claimed);
  const resetMs = summary && now ? new Date(summary.ai_quota.resets_at).getTime() - now : 0;
  const timeLeft = now ? formatDuration(resetMs, t.time) : "…";

  // Open the chest = claim every remaining completed quest, then show the total.
  const openChest = async () => {
    setOpening(true);
    let gems = 0;
    for (const q of unclaimed) {
      try {
        const res = await gamificationApi.claimQuest(q.id);
        gems += q.reward_gems;
        quests.mutate((d) => (d ? { ...d, quests: d.quests.map((x) => (x.id === q.id ? res.quest : x)) } : d));
        patchSummary((s) => ({ ...s, gems: res.gems, quests: s.quests.map((x) => (x.id === q.id ? res.quest : x)) }));
      } catch {
        /* already claimed or not completed: skip */
      }
    }
    const total = list.filter((q) => q.claimed).reduce((a, q) => a + q.reward_gems, 0) + gems;
    setChest(total);
    setOpening(false);
  };

  return (
    <>
      <PageHeader title={t.quests.title} subtitle={t.quests.subtitle} icon={Target} />

      {quests.error && !quests.data ? (
        <div className="card">
          <ErrorState message={errorText(quests.error, t.common.errorGeneric)} onRetry={quests.reload} />
        </div>
      ) : !quests.data ? (
        <div className="grid gap-5" aria-busy="true">
          <Skeleton className="h-[280px] !rounded-[20px]" />
          <Skeleton className="h-[120px] !rounded-[20px]" />
        </div>
      ) : list.length === 0 ? (
        <div className="card">
          <EmptyState title={t.quests.empty} />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-6 items-start [&>*]:min-w-0">
          <section className="card card-pad">
            <div className="between">
              <h2 className="t-h3">{t.quests.daily}</h2>
              <span className="pill">
                <Clock /> {f(t.quests.refreshIn, { time: timeLeft })}
              </span>
            </div>
            <div className="mt-2">
              {list.map((q) => (
                <QuestRow key={q.id} quest={q} onClaim={claim} claiming={claimingId === q.id} />
              ))}
            </div>
          </section>

          <section className={cn("card card-pad grid justify-items-center text-center gap-3", allDone && "card--ink")}>
            <span className={cn("chest !w-20 !h-20 !rounded-[22px]", allDone && unclaimed.length > 0 && "is-ready")}>
              <Gift className="w-10 h-10" strokeWidth={1.9} />
            </span>
            <h2 className="t-h3">{t.quests.chestTitle}</h2>
            <p className="t-small sec2">
              {allDone
                ? unclaimed.length > 0
                  ? t.quests.chestReady
                  : f(t.quests.allDone, { time: timeLeft })
                : f(t.quests.chestProgress, { done, total: list.length })}
            </p>
            <div className="w-full flex gap-1.5" aria-hidden="true">
              {list.map((q) => (
                <span
                  key={q.id}
                  className={cn("h-2.5 flex-1 rounded-full", q.completed ? "bg-[var(--xp)]" : "bg-[var(--bg-sunken)]")}
                />
              ))}
            </div>
            {allDone && unclaimed.length > 0 && (
              <button
                type="button"
                className="btn-chunky btn-chunky--gold btn-chunky--block"
                onClick={() => void openChest()}
                disabled={opening}
                aria-busy={opening}
              >
                {opening ? <Spinner /> : <Gift />}
                {t.quests.chestOpen}
              </button>
            )}
          </section>
        </div>
      )}

      {modal}
      <Modal open={chest !== null} onClose={() => setChest(null)} tone="celebrate" label={t.quests.chestOpened}>
        <div className="grid justify-items-center gap-3">
          <Confetti />
          <span className="chest is-ready !w-24 !h-24 !rounded-[24px] animate-level-burst">
            <Gift className="w-12 h-12" />
          </span>
          <h2 className="t-h2">{t.quests.chestOpened}</h2>
          <span className="pill pill--gem">
            <Gem /> {f(t.quests.chestReward, { n: chest ?? 0 })}
          </span>
          <button type="button" className="btn-chunky btn-chunky--primary btn-chunky--block mt-2" onClick={() => setChest(null)}>
            {t.celebrate.great}
          </button>
        </div>
      </Modal>
    </>
  );
}

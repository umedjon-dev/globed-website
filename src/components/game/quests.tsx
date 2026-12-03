"use client";

import {
  BookOpen,
  Check,
  Gem,
  Gift,
  Megaphone,
  MessageCircle,
  Mic,
  PenLine,
  Star,
  Target,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { Confetti, Modal, Progress, Spinner } from "@/components/ui";
import { useGamification } from "@/context/GamificationContext";
import { questText, useT } from "@/i18n";
import { gamificationApi } from "@/lib/api";
import { errorText } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { Quest, QuestMetric } from "@/types/api";

const METRIC_ICON: Record<QuestMetric, LucideIcon> = {
  xp_earned: Zap,
  lessons_completed: BookOpen,
  mentor_messages: MessageCircle,
  quiz_high_score: Star,
  essays_reviewed: PenLine,
  speaking_messages: Mic,
  community_actions: Megaphone,
  book_progress: BookOpen,
};

export function QuestRow({
  quest,
  onClaim,
  claiming,
}: {
  quest: Quest;
  onClaim: (q: Quest) => void;
  claiming: boolean;
}) {
  const { t } = useT();
  const Icon = METRIC_ICON[quest.metric] ?? Target;
  const pct = quest.target > 0 ? (Math.min(quest.progress, quest.target) / quest.target) * 100 : 0;
  return (
    <div className={cn("quest-row", quest.completed && "is-complete", quest.claimed && "is-claimed")}>
      <span className="quest-row__icon">
        {quest.completed ? <Check strokeWidth={3} /> : <Icon strokeWidth={1.9} />}
      </span>
      <div className="min-w-0 grid gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <b className="font-heading text-[15px] truncate">{questText(t, quest).title}</b>
          <span className="t-caption num shrink-0">
            {Math.min(quest.progress, quest.target)} / {quest.target}
          </span>
        </div>
        <Progress value={pct} small label={questText(t, quest).title} />
      </div>
      <div className="shrink-0">
        {quest.claimed ? (
          <span className="t-caption">{t.quests.claimed}</span>
        ) : quest.completed ? (
          <button
            type="button"
            className="btn-chunky btn-chunky--primary btn-chunky--sm"
            onClick={() => onClaim(quest)}
            disabled={claiming}
            aria-busy={claiming}
          >
            {claiming ? <Spinner /> : t.quests.claim}
          </button>
        ) : (
          <span className="price-gem text-[var(--gem-text)]">
            <Gem className="w-4 h-4" />
            {quest.reward_gems}
          </span>
        )}
      </div>
    </div>
  );
}

/** Claim logic + chest reward modal, shared by the dashboard panel and the quests page. */
export function useQuestClaim(onClaimed?: (q: Quest) => void) {
  const { t, f } = useT();
  const { patchSummary, toast } = useGamification();
  const [claimingId, setClaimingId] = useState<number | null>(null);
  const [reward, setReward] = useState<{ gems: number; xp: number; title: string } | null>(null);

  const claim = async (quest: Quest) => {
    setClaimingId(quest.id);
    try {
      const res = await gamificationApi.claimQuest(quest.id);
      patchSummary((s) => ({
        ...s,
        gems: res.gems,
        quests: s.quests.map((q) => (q.id === res.quest.id ? res.quest : q)),
      }));
      onClaimed?.(res.quest);
      setReward({ gems: quest.reward_gems, xp: quest.reward_xp, title: questText(t, quest).title });
    } catch (err) {
      toast("error", errorText(err, t.common.errorGeneric, t.quests.errors));
    } finally {
      setClaimingId(null);
    }
  };

  const modal = (
    <Modal open={reward !== null} onClose={() => setReward(null)} tone="celebrate" label={t.quests.chestOpened}>
      {reward && (
        <div className="grid justify-items-center gap-3">
          <Confetti />
          <span className="chest is-ready !w-24 !h-24 !rounded-[24px] animate-level-burst">
            <Gift className="w-12 h-12" strokeWidth={1.9} />
          </span>
          <h2 className="t-h2">{t.quests.chestOpened}</h2>
          <p className="t-small opacity-80">{reward.title}</p>
          <div className="row justify-center">
            <span className="pill pill--gem">
              <Gem /> {f(t.celebrate.gems, { n: reward.gems })}
            </span>
            {reward.xp > 0 && (
              <span className="pill pill--xp">
                <Zap /> {f(t.celebrate.xp, { n: reward.xp })}
              </span>
            )}
          </div>
          <button type="button" className="btn-chunky btn-chunky--primary btn-chunky--block mt-2" onClick={() => setReward(null)}>
            {t.celebrate.great}
          </button>
        </div>
      )}
    </Modal>
  );

  return { claim, claimingId, modal };
}

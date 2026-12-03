"use client";

import { Check, Gem, TriangleAlert, Zap } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Confetti, Modal, Ring, StreakFlame } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { questText, useT } from "@/i18n";
import { gamificationApi, XP_EVENT, type XpAwardedDetail } from "@/lib/api";
import type { GamificationSummary } from "@/types/api";

type ToastKind = "xp" | "success" | "error" | "gem";
interface Toast {
  id: number;
  kind: ToastKind;
  text: string;
}

type Celebration =
  | { type: "level"; level: number }
  | { type: "milestone"; days: number; gems: number };

const MILESTONES: Record<number, number> = { 3: 10, 7: 25, 14: 50, 30: 100, 50: 150, 100: 300, 365: 1000 };

interface GamificationValue {
  summary: GamificationSummary | null;
  summaryError: unknown;
  summaryLoading: boolean;
  refreshSummary: () => Promise<GamificationSummary | null>;
  patchSummary: (fn: (s: GamificationSummary) => GamificationSummary) => void;
  toast: (kind: ToastKind, text: string) => void;
  xpPulse: { id: number; amount: number } | null;
}

const GamificationContext = createContext<GamificationValue | null>(null);

function seenKey(userId: number, days: number) {
  return `globed_milestone_${userId}_${days}`;
}

export function GamificationProvider({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth();
  const { t, f } = useT();
  const [summary, setSummary] = useState<GamificationSummary | null>(null);
  const [summaryError, setSummaryError] = useState<unknown>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [queue, setQueue] = useState<Celebration[]>([]);
  const [xpPulse, setXpPulse] = useState<{ id: number; amount: number } | null>(null);
  const prevRef = useRef<GamificationSummary | null>(null);
  const toastId = useRef(0);
  const userId = profile?.id ?? null;

  const toast = useCallback((kind: ToastKind, text: string) => {
    const id = ++toastId.current;
    setToasts((list) => [...list, { id, kind, text }].slice(-2));
    window.setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), kind === "error" ? 5000 : 3000);
  }, []);

  const handleNewSummary = useCallback(
    (next: GamificationSummary) => {
      const prev = prevRef.current;
      prevRef.current = next;
      const celebrations: Celebration[] = [];
      if (prev && userId != null) {
        // quests that just completed
        for (const q of next.quests) {
          const before = prev.quests.find((p) => p.id === q.id);
          if (q.completed && before && !before.completed) toast("success", f(t.celebrate.questDone, { title: questText(t, q).title }));
        }
        if (next.xp.level > prev.xp.level) celebrations.push({ type: "level", level: next.xp.level });
      }
      if (userId != null) {
        for (const [daysStr, gems] of Object.entries(MILESTONES)) {
          const days = Number(daysStr);
          if (next.streak.current >= days && !localStorage.getItem(seenKey(userId, days))) {
            localStorage.setItem(seenKey(userId, days), "1");
            // only celebrate a milestone reached during this session, at most one (the highest) per update
            if (prev && prev.streak.current < days) {
              const existing = celebrations.findIndex((c) => c.type === "milestone");
              if (existing >= 0) celebrations.splice(existing, 1);
              celebrations.push({ type: "milestone", days, gems });
            }
          }
        }
      }
      if (celebrations.length) setQueue((q) => [...q, ...celebrations]);
      setSummary(next);
      setSummaryError(null);
      setSummaryLoading(false);
    },
    [userId, toast, f, t]
  );

  const refreshSummary = useCallback(async () => {
    try {
      const next = await gamificationApi.summary();
      handleNewSummary(next);
      return next;
    } catch (err) {
      setSummaryError(err);
      setSummaryLoading(false);
      return null;
    }
  }, [handleNewSummary]);

  useEffect(() => {
    if (userId == null) return;
    prevRef.current = null;
    let active = true;
    gamificationApi.summary().then(
      (next) => {
        if (active) handleNewSummary(next);
      },
      (err: unknown) => {
        if (!active) return;
        setSummaryError(err);
        setSummaryLoading(false);
      }
    );
    return () => {
      active = false;
    };
    // reload when the user changes only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // XP awarded anywhere in the app (axios interceptor event)
  useEffect(() => {
    const onXp = (e: Event) => {
      const detail = (e as CustomEvent<XpAwardedDetail>).detail;
      toast("xp", f(t.celebrate.xp, { n: detail.amount }));
      setXpPulse({ id: Date.now(), amount: detail.amount });
      void refreshSummary();
    };
    window.addEventListener(XP_EVENT, onXp);
    return () => window.removeEventListener(XP_EVENT, onXp);
  }, [toast, refreshSummary, f, t]);

  const patchSummary = useCallback((fn: (s: GamificationSummary) => GamificationSummary) => {
    setSummary((s) => {
      if (!s) return s;
      const next = fn(s);
      prevRef.current = next;
      return next;
    });
  }, []);

  const current = queue[0];
  const closeCurrent = useCallback(() => setQueue((q) => q.slice(1)), []);

  return (
    <GamificationContext.Provider
      value={{ summary, summaryError, summaryLoading, refreshSummary, patchSummary, toast, xpPulse }}
    >
      {children}

      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((x) => (
          <div key={x.id} className={`toast toast--${x.kind === "gem" ? "success" : x.kind}`}>
            <span
              className="toast__icon"
              style={x.kind === "gem" ? { background: "var(--gem)", color: "#fff" } : undefined}
            >
              {x.kind === "xp" && <Zap className="w-5 h-5" fill="currentColor" />}
              {x.kind === "success" && <Check className="w-5 h-5" strokeWidth={3} />}
              {x.kind === "error" && <TriangleAlert className="w-5 h-5" />}
              {x.kind === "gem" && <Gem className="w-5 h-5" />}
            </span>
            {x.text}
          </div>
        ))}
      </div>

      <Modal
        open={current?.type === "level"}
        onClose={closeCurrent}
        tone="celebrate"
        label={t.celebrate.levelUp}
      >
        {current?.type === "level" && (
          <div className="grid justify-items-center gap-3">
            <Confetti />
            <div className="animate-level-burst">
              <Ring value={100} size={120} thickness={10} tone="xp">
                <span className="t-display num">{current.level}</span>
              </Ring>
            </div>
            <h2 className="t-h2">{t.celebrate.levelUp}</h2>
            <p className="opacity-80">{f(t.celebrate.levelReached, { n: current.level })}</p>
            <p className="t-small opacity-70">{t.celebrate.levelDesc}</p>
            <button type="button" className="btn-chunky btn-chunky--primary btn-chunky--block mt-2" onClick={closeCurrent}>
              {t.common.continue}
            </button>
          </div>
        )}
      </Modal>

      <Modal
        open={current?.type === "milestone"}
        onClose={closeCurrent}
        tone="celebrate"
        label={t.streak.milestoneTitle}
      >
        {current?.type === "milestone" && (
          <div className="grid justify-items-center gap-3">
            <Confetti />
            <div className="animate-level-burst">
              <StreakFlame className="w-[120px] h-[120px]" />
            </div>
            <div className="t-display num">{current.days}</div>
            <h2 className="t-h3">{t.streak.milestoneTitle}</h2>
            <p className="t-small opacity-80">{t.streak.milestoneMotivation}</p>
            <span className="pill pill--gem">
              <Gem /> {f(t.streak.milestoneReward, { n: current.gems })}
            </span>
            <button type="button" className="btn-chunky btn-chunky--streak btn-chunky--block mt-2" onClick={closeCurrent}>
              {t.common.continue}
            </button>
            <button
              type="button"
              className="btn-chunky btn-chunky--ghost btn-chunky--sm"
              style={{ ["--btn-fg" as string]: "var(--text-inverse)" }}
              onClick={() => {
                const text = `${current.days} ${t.streak.milestoneTitle} — GlobEd.AI`;
                if (navigator.share) navigator.share({ text }).catch(() => {});
                else navigator.clipboard?.writeText(text).then(() => toast("success", t.common.copied)).catch(() => {});
              }}
            >
              {t.common.share}
            </button>
          </div>
        )}
      </Modal>
    </GamificationContext.Provider>
  );
}

export function useGamification(): GamificationValue {
  const ctx = useContext(GamificationContext);
  if (!ctx) throw new Error("useGamification must be used within GamificationProvider");
  return ctx;
}

/** Same as useGamification but returns null outside the provider (for shared components). */
export function useGamificationOptional(): GamificationValue | null {
  return useContext(GamificationContext);
}

"use client";

import {
  BookOpen,
  Compass,
  Footprints,
  HeartHandshake,
  Languages,
  Library,
  Loader2,
  Lock,
  Megaphone,
  PenLine,
  RefreshCw,
  Shield,
  Target,
  TriangleAlert,
  Flame,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { createElement, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import type { FrameRef } from "@/types/api";

/* ------------------------------------------------------------------ Globe Mark (brand sign) */
/** Brand sign «Globe Mark»: a meridian globe with an ultramarine destination dot (DESIGN_SYSTEM §1).
 *  Kept under the legacy name `Globi`; no face/mascot any more. `spin` slowly rotates the meridians (loading). */
export function Globi({ className, size = 64, title, spin }: { className?: string; size?: number; title?: string; spin?: boolean }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={size > 40 ? 1.2 : 1.8}
      className={cn("text-[var(--text-primary)] shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <circle cx="15" cy="17" r="12" />
      <g className={spin ? "orbit-ring-1" : undefined} style={spin ? { transformOrigin: "15px 17px" } : undefined}>
        <ellipse cx="15" cy="17" rx="5.2" ry="12" />
      </g>
      <path d="M3 17h24M5 11h20M5 23h20" strokeWidth={size > 40 ? 0.8 : 1.2} />
      <circle cx="26.5" cy="5.5" r="3.6" fill="var(--accent)" stroke="var(--bg-canvas)" strokeWidth="1.6" />
    </svg>
  );
}

/** Brand-coloured square with initials or the logo; small flag badge in the corner. */
export function UniMark({
  name,
  logo,
  flag,
  size = "md",
  className,
}: {
  name: string;
  logo?: string | null;
  flag?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const acronym = name.match(/\(([A-Z][A-Za-z]{1,4})\)/)?.[1];
  const initials =
    acronym?.slice(0, 3) ||
    name
      .replace(/\(.*?\)/g, "")
      .split(/\s+/)
      .filter((w) => w && /^[A-ZА-ЯЁ]/.test(w) && !/^(of|the|and|de|du)$/i.test(w))
      .map((w) => w[0])
      .join("")
      .slice(0, 2) || name.slice(0, 2).toUpperCase();
  return (
    <span
      className={cn("uni-mark", size === "lg" && "uni-mark--lg", className)}
      style={size === "sm" ? { width: 24, height: 24, fontSize: 9, borderRadius: 5 } : undefined}
      aria-hidden="true"
    >
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" loading="lazy" />
      ) : (
        initials
      )}
      {flag && <span className="uni-mark__flag">{flag}</span>}
    </span>
  );
}

export function GoogleG({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z" />
    </svg>
  );
}

/* ------------------------------------------------------------------ States */
export function Skeleton({ className, circle, text }: { className?: string; circle?: boolean; text?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={cn("skeleton", circle && "skeleton--circle", text && "skeleton--text", className)}
    />
  );
}

/** Generic stack of card skeletons. */
export function SkeletonList({ rows = 3, height = 96 }: { rows?: number; height?: number }) {
  const { t } = useT();
  return (
    <div className="stack" aria-busy="true" aria-label={t.common.loading}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="card card-pad flex gap-4 items-center" style={{ minHeight: height }}>
          <Skeleton circle className="w-11 h-11 shrink-0" />
          <div className="flex-1 grid gap-2">
            <Skeleton text className="w-2/5" />
            <Skeleton text className="w-4/5" />
            <Skeleton text className="w-3/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon: Icon,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: LucideIcon;
  className?: string;
}) {
  return (
    <div className={cn("empty-state", className)}>
      {Icon ? (
        <span className="w-14 h-14 rounded-full grid place-items-center border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]">
          <Icon className="w-6 h-6" strokeWidth={1.75} />
        </span>
      ) : (
        <span className="w-14 h-14 rounded-2xl grid place-items-center border border-[var(--border-subtle)] bg-[var(--accent-soft)] text-[var(--accent-text)]">
          <Compass className="w-6 h-6" strokeWidth={1.75} />
        </span>
      )}
      <div className="t-h4">{title}</div>
      {description && <p className="t-small sec2 max-w-[340px]">{description}</p>}
      {action && <div className="row justify-center mt-1">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  className,
}: {
  message?: string;
  onRetry?: () => void;
  className?: string;
}) {
  const { t } = useT();
  return (
    <div className={cn("error-state", className)} role="alert">
      <span className="error-state__icon">
        <TriangleAlert className="w-7 h-7" strokeWidth={1.9} />
      </span>
      <div className="t-h4">{t.common.errorTitle}</div>
      <p className="t-small sec2 max-w-[360px]">{message || t.common.errorGeneric}</p>
      {onRetry && (
        <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--sm" onClick={onRetry}>
          <RefreshCw strokeWidth={1.9} />
          {t.common.retry}
        </button>
      )}
    </div>
  );
}

/** Full-screen loader shown while auth / redirects resolve (prevents a flash of the wrong page). */
export function FullScreenLoader({ label }: { label?: string }) {
  const { t } = useT();
  return (
    <div className="min-h-screen grid place-items-center bg-[var(--bg-canvas)] p-6" aria-busy="true" role="status">
      <div className="grid justify-items-center gap-3 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--accent)]" aria-hidden="true" />
        <span className="t-eyebrow">{label ?? t.guard.loading}</span>
      </div>
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("animate-spin", className)} aria-hidden="true" />;
}

/* ------------------------------------------------------------------ Progress */
export function Progress({
  value,
  tone = "accent",
  small,
  label,
  className,
}: {
  value: number;
  tone?: "accent" | "streak" | "gem" | "xp" | "ink";
  small?: boolean;
  label?: string;
  className?: string;
}) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className={cn("progress", small && "progress--sm", className)}
      role="progressbar"
      aria-valuenow={v}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className={cn("progress-fill", tone !== "accent" && `progress-fill--${tone}`)} style={{ width: `${v}%` }} />
    </div>
  );
}

const RING_COLORS: Record<string, string> = {
  goal: "var(--accent)",
  xp: "var(--xp)",
  streak: "var(--streak)",
  gem: "var(--gem)",
};

/** SVG ring (animatable), same palette as `.ring`. */
export function Ring({
  value,
  size = 56,
  thickness = 6,
  tone = "goal",
  children,
  label,
}: {
  value: number;
  size?: number;
  thickness?: number;
  tone?: "goal" | "xp" | "streak" | "gem";
  children?: React.ReactNode;
  label?: string;
}) {
  const v = Math.max(0, Math.min(100, value));
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span
      className="relative inline-grid place-items-center shrink-0"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={Math.round(v)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <svg width={size} height={size} style={{ width: size, height: size }} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--bg-sunken)" strokeWidth={thickness} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={v >= 100 ? "var(--success)" : RING_COLORS[tone]}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * v) / 100}
          style={{ transition: "stroke-dashoffset var(--dur-slow) var(--ease-out)" }}
        />
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ League badge */
/** API tiers (Bronze, Silver, Gold, Sapphire, Ruby, Emerald, Amethyst, Pearl, Obsidian, Diamond) → design colour slots. */
const LEAGUE_COLOR_SLOT = [1, 2, 3, 5, 6, 4, 7, 8, 9, 10];

export function leagueColorSlot(tier: number): number {
  return LEAGUE_COLOR_SLOT[Math.min(10, Math.max(1, tier)) - 1];
}

export function LeagueBadge({
  tier,
  size = "md",
  locked,
  label,
}: {
  tier: number;
  size?: "sm" | "md" | "lg";
  locked?: boolean;
  label?: string;
}) {
  return (
    <span
      className={cn("league-badge", size === "sm" && "league-badge--sm", size === "lg" && "league-badge--lg", locked && "is-locked")}
      data-league={locked ? undefined : leagueColorSlot(tier)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {locked ? <Lock strokeWidth={1.9} /> : <Shield fill="currentColor" strokeWidth={1.9} />}
    </span>
  );
}

/* ------------------------------------------------------------------ Avatar */
const FRAME_CLASS: Record<string, string> = {
  "frame-gold": "avatar-frame--gold",
  "frame-galaxy": "avatar-frame--galaxy",
  "frame-diamond": "avatar-frame--gem",
  "frame-flame": "avatar-frame--flame",
};

export function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => p[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "?"
  );
}

export function Avatar({
  name,
  size = "md",
  frame,
  src,
  square,
  className,
}: {
  name: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  frame?: FrameRef | { code: string } | null;
  /** Uploaded avatar URL (falls back to initials). */
  src?: string | null;
  square?: boolean;
  className?: string;
}) {
  const inner = (
    <span
      className={cn(
        "avatar",
        size !== "md" && `avatar--${size}`,
        square && "avatar--square",
        !frame && className
      )}
      aria-hidden="true"
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" />
      ) : (
        initialsOf(name)
      )}
    </span>
  );
  if (!frame) return inner;
  return <span className={cn("avatar-frame", FRAME_CLASS[frame.code] ?? "avatar-frame--ink", className)}>{inner}</span>;
}

/* ------------------------------------------------------------------ Streak flame */
export function StreakFlame({
  state = "lit",
  className,
}: {
  state?: "lit" | "inactive" | "frozen" | "static";
  className?: string;
}) {
  return (
    <Flame
      className={cn(
        "streak-flame",
        state === "lit" && "is-lit",
        state === "inactive" && "is-inactive",
        state === "frozen" && "is-frozen",
        className
      )}
      strokeWidth={1.9}
      aria-hidden="true"
    />
  );
}

/* ------------------------------------------------------------------ Controls */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
  className,
}: {
  value: T;
  options: { value: T; label: React.ReactNode }[];
  onChange: (v: T) => void;
  label?: string;
  className?: string;
}) {
  return (
    <div className={cn("segmented justify-self-start max-w-full overflow-x-auto", className)} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: React.ReactNode }[];
  onChange: (v: T) => void;
  label?: string;
}) {
  return (
    <div className="tabs overflow-x-auto" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          className="tab whitespace-nowrap"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch shrink-0" onClick={() => onChange(!checked)} />
  );
}

/* ------------------------------------------------------------------ Modal */
export function Modal({
  open,
  onClose,
  children,
  tone = "default",
  label,
  alert,
  dismissible = true,
  className,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  tone?: "default" | "celebrate";
  label: string;
  alert?: boolean;
  dismissible?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const focusables = () =>
      Array.from(
        node?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'
        ) ?? []
      );
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && dismissible) onCloseRef.current();
      if (e.key === "Tab") {
        const els = focusables();
        if (els.length === 0) return;
        const first = els[0];
        const last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [open, dismissible]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && dismissible) onCloseRef.current();
      }}
    >
      <div
        ref={ref}
        role={alert ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-label={label}
        aria-labelledby={undefined}
        id={titleId}
        className={cn("modal relative overflow-hidden", tone === "celebrate" && "modal--celebrate", className)}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}

/** Falling confetti pieces (hidden by reduced-motion CSS). */
export function Confetti({ count = 18 }: { count?: number }) {
  const colors = ["var(--accent)", "var(--streak)", "var(--xp)", "var(--gem)"];
  return (
    <div className="absolute inset-x-0 top-0 h-48 pointer-events-none" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          className="confetti"
          style={{
            left: `${(i * 97) % 100}%`,
            background: colors[i % colors.length],
            animationDelay: `${(i % 6) * 0.18}s`,
          }}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Achievement icon map */
const ACHIEVEMENT_ICONS: Record<string, LucideIcon> = {
  footprints: Footprints,
  zap: Zap,
  flame: Flame,
  "book-open": BookOpen,
  pen: PenLine,
  "heart-handshake": HeartHandshake,
  megaphone: Megaphone,
  languages: Languages,
  target: Target,
  library: Library,
};

export function achievementIcon(name: string): LucideIcon {
  return ACHIEVEMENT_ICONS[name] ?? Target;
}

/** Renders the lucide icon named by the API (`achievement.icon`). */
export function AchievementIcon({ name, className }: { name: string; className?: string }) {
  return createElement(ACHIEVEMENT_ICONS[name] ?? Target, { strokeWidth: 1.9, className });
}

/** Page header used by all dashboard screens. */
export function PageHeader({
  title,
  subtitle,
  actions,
  icon: Icon,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <header className="between flex-wrap">
      <div className="flex items-center gap-3 min-w-0">
        {Icon && (
          <span className="w-12 h-12 rounded-[12px] grid place-items-center bg-[var(--bg-surface)] border border-[var(--border-subtle)] shrink-0">
            <Icon className="w-6 h-6" strokeWidth={1.9} />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="t-h1">{title}</h1>
          {subtitle && <p className="sec2 t-small mt-1">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="row">{actions}</div>}
    </header>
  );
}

/** Compact number: 1200 → 1.2k */
export function compactNumber(n: number): string {
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, "")}k`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}

"use client";

import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { MultiSelect, type SelectOption } from "@/components/ui/select";
import { UniMark } from "@/components/ui";
import { useT } from "@/i18n";
import { targetsApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { TargetCountry, University } from "@/types/api";

export const TARGET_MIN = 3;
export const TARGET_MAX = 5;

/* Small module cache: the catalogue is tiny and shared by onboarding, settings and the profile editor. */
let cache: Promise<University[]> | null = null;
export function loadCatalogue(): Promise<University[]> {
  if (!cache) {
    cache = targetsApi.catalogue().catch((e) => {
      cache = null;
      throw e;
    });
  }
  return cache;
}

export function useUniversityCatalogue() {
  const [list, setList] = useState<University[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    loadCatalogue()
      .then((l) => alive && setList(l))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, []);
  return { list, error, loading: !list && !error };
}

function rateOf(u: University): string | null {
  const r = u.acceptance_rate === null || u.acceptance_rate === undefined ? NaN : Number(u.acceptance_rate);
  return Number.isFinite(r) ? String(Math.round(r * 10) / 10) : null;
}

export function TargetUniversityPicker({
  value,
  onChange,
  country,
  forceError,
  id = "targets",
}: {
  value: number[];
  onChange: (ids: number[]) => void;
  /** Suggest universities of this country first. */
  country?: TargetCountry | null;
  forceError?: boolean;
  id?: string;
}) {
  const { t, f } = useT();
  const tt = t.targets;
  const { list, loading } = useUniversityCatalogue();
  const [dragFrom, setDragFrom] = useState<number | null>(null);

  const options = useMemo<SelectOption<number>[]>(() => {
    if (!list) return [];
    const countryName = (c: string) => (t.adm.unis.countries as Record<string, string>)[c] ?? c;
    const toOpt = (u: University, group: string): SelectOption<number> => {
      const rate = rateOf(u);
      return {
        value: u.id,
        label: u.name,
        sub: [countryName(u.country), u.city, rate ? f(tt.rate, { n: rate }) : null].filter(Boolean).join(" · "),
        meta: u.world_ranking ? `#${u.world_ranking}` : undefined,
        icon: <UniMark name={u.name} logo={u.logo_url} flag={u.flag} />,
        keywords: `${u.country} ${countryName(u.country)} ${u.city} ${u.slug}`,
        group,
      };
    };
    const byRank = [...list].sort((a, b) => (a.world_ranking ?? 9999) - (b.world_ranking ?? 9999));
    if (!country || country === "OTHER") return byRank.map((u) => toOpt(u, tt.all));
    const first = byRank.filter((u) => u.country === country);
    const rest = byRank.filter((u) => u.country !== country);
    if (first.length === 0) return byRank.map((u) => toOpt(u, tt.all));
    return [...first.map((u) => toOpt(u, tt.suggested)), ...rest.map((u) => toOpt(u, tt.all))];
  }, [list, country, t, f, tt]);

  const byId = useMemo(() => new Map((list ?? []).map((u) => [u.id, u])), [list]);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length || from === to) return;
    const next = [...value];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    onChange(next);
  };

  return (
    <div className="grid gap-4 min-w-0" id={id}>
      <MultiSelect<number>
        id={`${id}-ms`}
        label={tt.label}
        values={value}
        onChange={onChange}
        options={options}
        min={TARGET_MIN}
        max={TARGET_MAX}
        loading={loading}
        forceError={forceError}
        chipIcon={(o) => {
          const u = byId.get(o.value);
          return <UniMark name={o.label} logo={u?.logo_url} size="sm" />;
        }}
        chipMeta={(o) => byId.get(o.value)?.flag ?? ""}
        messages={{ under: tt.under, ok: f(tt.ok, { n: TARGET_MAX - value.length }), full: tt.full, hint: tt.hint }}
      />

      {value.length > 1 && (
        <div className="grid gap-2">
          <div className="between">
            <span className="t-eyebrow">{tt.priority}</span>
            <span className="t-caption max-sm:hidden">{tt.priorityHint}</span>
          </div>
          <ol className="grid gap-1.5" aria-label={tt.priority}>
            {value.map((uid, i) => {
              const u = byId.get(uid);
              const name = u?.name ?? `#${uid}`;
              return (
                <li
                  key={uid}
                  draggable
                  onDragStart={(e) => {
                    setDragFrom(i);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragFrom !== null) move(dragFrom, i);
                    setDragFrom(null);
                  }}
                  onDragEnd={() => setDragFrom(null)}
                  className={cn(
                    "flex items-center gap-3 min-w-0 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2",
                    dragFrom === i && "opacity-50"
                  )}
                >
                  <GripVertical className="w-4 h-4 text-[var(--text-muted)] cursor-grab shrink-0 max-sm:hidden" aria-hidden="true" />
                  <span className="mono text-[12px] w-5 text-center text-[var(--text-muted)] shrink-0">{String(i + 1).padStart(2, "0")}</span>
                  <UniMark name={name} logo={u?.logo_url} flag={u?.flag} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate-1 font-semibold text-[14px]">{name}</span>
                    {i === 0 && <span className="pill pill--accent pill--sm mt-0.5">{tt.top}</span>}
                  </span>
                  <button
                    type="button"
                    className="btn-chunky btn-chunky--ghost btn-chunky--icon btn-chunky--sm"
                    aria-label={f(tt.moveUp, { name })}
                    disabled={i === 0}
                    onClick={() => move(i, i - 1)}
                  >
                    <ArrowUp strokeWidth={1.9} />
                  </button>
                  <button
                    type="button"
                    className="btn-chunky btn-chunky--ghost btn-chunky--icon btn-chunky--sm"
                    aria-label={f(tt.moveDown, { name })}
                    disabled={i === value.length - 1}
                    onClick={() => move(i, i + 1)}
                  >
                    <ArrowDown strokeWidth={1.9} />
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}

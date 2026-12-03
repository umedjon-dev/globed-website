"use client";

import { CheckCircle2, ExternalLink, PlaneTakeoff } from "lucide-react";
import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { PageHeader, Progress, Segmented } from "@/components/ui";
import { useT } from "@/i18n";
import { ApiError, admissionsApi } from "@/lib/api";
import type { VisaChecklistItem } from "@/types/api";

export default function VisaAndAdaptationPage() {
  const { t } = useT();
  const vp = t.visaPage;

  const [country, setCountry] = useState<"USA" | "CHINA" | "UK" | "EUROPE">("USA");
  const [items, setItems] = useState<VisaChecklistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    admissionsApi
      .visaChecklist(country)
      .then((res) => setItems(res.items))
      .catch((err) => setError(err instanceof ApiError ? err.message : t.common.errorGeneric))
      .finally(() => setLoading(false));
  }, [country, t.common.errorGeneric]);

  const doneCount = items.filter((i) => i.is_completed).length;

  return (
    <DashboardShell>
      <PageHeader
        icon={PlaneTakeoff}
        title={vp.title}
        subtitle={vp.subtitle}
        actions={
          <Segmented
            value={country}
            onChange={(c) => {
              setLoading(true);
              setCountry(c);
            }}
            options={[
              { value: "USA", label: "USA (F-1)" },
              { value: "CHINA", label: "China (X1)" },
              { value: "UK", label: "UK (CAS)" },
              { value: "EUROPE", label: "Europe (Type D)" },
            ]}
          />
        }
      />

      {error && <div className="banner banner--error t-small">{error}</div>}

      <section className="card card-pad grid gap-3">
        <div className="between">
          <span className="t-eyebrow">{country} Post-Admission Progress</span>
          <span className="pill pill--accent font-mono-num">
            {doneCount} / {items.length}
          </span>
        </div>
        <Progress value={items.length ? (doneCount * 100) / items.length : 0} />
      </section>

      {loading ? (
        <div className="card p-10 text-center sec2">{t.common.loading}</div>
      ) : (
        <div className="grid gap-3">
          {items.map((it) => (
            <div
              key={it.id}
              className={`card card-pad flex items-center justify-between gap-3 ${
                it.is_completed ? "!border-[var(--success)]/40" : ""
              }`}
            >
              <button
                type="button"
                onClick={() =>
                  admissionsApi.toggleVisaItem(it.id, !it.is_completed).then((upd) =>
                    setItems((prev) => prev.map((x) => (x.id === upd.id ? upd : x)))
                  )
                }
                className="flex items-start gap-3 text-left flex-1 min-w-0 cursor-pointer"
              >
                <span
                  className={`w-6 h-6 rounded-[7px] border grid place-items-center shrink-0 mt-0.5 ${
                    it.is_completed
                      ? "bg-[var(--success)] border-transparent text-white"
                      : "bg-[var(--bg-surface-elevated)] border-[var(--border-input)] text-transparent"
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </span>
                <div>
                  <span className="pill pill--sm mb-1">{it.category}</span>
                  <div className={`font-semibold text-[14.5px] ${it.is_completed ? "line-through text-[var(--text-muted)]" : ""}`}>
                    {it.title}
                  </div>
                  {it.official_source && (
                    <div className="text-[12px] text-[var(--text-muted)]">{it.official_source}</div>
                  )}
                </div>
              </button>

              {it.source_url && (
                <a href={it.source_url} target="_blank" rel="noreferrer" className="btn-chunky btn-chunky--secondary btn-chunky--sm shrink-0">
                  <ExternalLink className="w-3.5 h-3.5" /> Official
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}

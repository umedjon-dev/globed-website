"use client";

import { Award, BookmarkCheck, CheckCircle2, ExternalLink, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { PageHeader } from "@/components/ui";
import { useT } from "@/i18n";
import { ApiError, admissionsApi } from "@/lib/api";
import type { ScholarshipMatchRow } from "@/types/api";

export default function ScholarshipsPage() {
  const { t, f, formatDate } = useT();
  const sp = t.scholarshipsPage;

  const [rows, setRows] = useState<ScholarshipMatchRow[]>([]);
  const [coverage, setCoverage] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    admissionsApi
      .scholarships({ coverage: coverage !== "ALL" ? coverage : undefined, search: search.trim() || undefined })
      .then((res) => {
        if (active) setRows(res.results || []);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [coverage, search, t.common.errorGeneric]);

  const handleTrack = async (schId: number, currentTrackerId?: number) => {
    setSavingId(schId);
    try {
      if (!currentTrackerId) {
        const res = await admissionsApi.trackScholarship(schId, "SAVED");
        setRows((prev) =>
          prev.map((r) => (r.scholarship.id === schId ? { ...r, tracker: { id: res.id, status: res.status, notes: res.notes } } : r))
        );
      } else {
        const res = await admissionsApi.updateTrackedScholarship(currentTrackerId, { status: "PREPARING" });
        setRows((prev) =>
          prev.map((r) => (r.scholarship.id === schId ? { ...r, tracker: { id: res.id, status: res.status, notes: res.notes } } : r))
        );
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <DashboardShell>
      <PageHeader icon={Award} title={sp.title} subtitle={sp.subtitle} />

      <section className="card card-pad flex flex-wrap items-center gap-2.5">
        {[
          { value: "ALL", label: sp.allCoverage },
          { value: "FULL", label: sp.full },
          { value: "TUITION", label: sp.tuition },
          { value: "PARTIAL", label: sp.partial },
        ].map((c) => (
          <button
            key={c.value}
            type="button"
            onClick={() => setCoverage(c.value)}
            className={`chip ${coverage === c.value ? "is-selected" : ""}`}
          >
            {c.label}
          </button>
        ))}

        <div className="ml-auto relative w-full sm:w-[240px]">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="CSC, MIT, Chevening..."
            className="input !h-9 pl-9 text-[13.5px]"
          />
        </div>
      </section>

      {error && <div className="banner banner--error t-small">{error}</div>}

      {loading ? (
        <div className="card p-10 text-center sec2">{t.common.loading}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rows.map(({ scholarship: s, match: m, tracker }) => (
            <div key={s.id} className="card card-pad flex flex-col justify-between gap-4">
              <div className="grid gap-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="t-eyebrow">{s.provider} · {s.country}</div>
                    <h2 className="t-h4 mt-0.5">{s.name}</h2>
                  </div>
                  <span className="pill pill--accent font-mono-num shrink-0">{m.match_score}%</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <span className="pill pill--sm pill--xp">${s.amount_usd.toLocaleString()}/yr</span>
                  <span className={`pill pill--sm ${m.eligible ? "pill--success" : "pill--warning"}`}>
                    {m.eligible ? sp.eligibleYes : sp.eligibleCheck}
                  </span>
                  {s.deadline_date && (
                    <span className="pill pill--sm font-mono-num">{formatDate(s.deadline_date)}</span>
                  )}
                </div>

                <p className="text-[13px] text-[var(--text-secondary)]">{s.description}</p>

                {m.met_criteria.length > 0 && (
                  <div className="text-[12px] text-[var(--success-text)] flex flex-wrap gap-1.5">
                    <span className="font-bold">{sp.metLabel}:</span>
                    {m.met_criteria.slice(0, 2).map((c, idx) => (
                      <span key={idx} className="inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> {c}
                      </span>
                    ))}
                  </div>
                )}

                {m.unmet_criteria.length > 0 && (
                  <div className="text-[12px] text-[var(--danger-text)]">
                    <strong>{sp.unmetLabel}:</strong> {m.unmet_criteria.join(" · ")}
                  </div>
                )}
                {m.uncertainty_notes.length > 0 && (
                  <div className="text-[11.5px] text-[var(--text-muted)]">{m.uncertainty_notes[0]}</div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)] flex-wrap">
                {s.official_url ? (
                  <a href={s.official_url} target="_blank" rel="noreferrer" className="btn-chunky btn-chunky--ghost btn-chunky--sm">
                    <ExternalLink className="w-3.5 h-3.5" /> Official
                  </a>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  disabled={savingId === s.id}
                  onClick={() => handleTrack(s.id, tracker?.id)}
                  className={`btn-chunky btn-chunky--sm ${tracker ? "btn-chunky--secondary" : "btn-chunky--primary"}`}
                >
                  <BookmarkCheck className="w-3.5 h-3.5" />
                  {tracker ? f(sp.tracked, { status: tracker.status }) : sp.trackBtn}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}

"use client";

import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Building2,
  Calculator,
  Calendar,
  Check,
  Compass,
  Scale,
  Search,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { Modal, PageHeader, Segmented } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { ApiError, profileApi, universitiesApi } from "@/lib/api";
import type {
  GpaConvertResponse,
  University,
  UniversityDiscoveryResult,
  UniversityMatchItem,
  VirtualOpenDayItem,
} from "@/types/api";

import { DICTS, getStoredLocale, useT } from "@/i18n";

type ViewMode = "match" | "catalog" | "discover";

const DISCOVER_INTEREST_KEYS = ["TECH", "BUSINESS", "ENGINEERING", "MEDICINE_BIO", "LAW_POLICY", "DESIGN_MEDIA"] as const;
const DISCOVER_GOAL_KEYS = ["BALANCED", "MAX_SCHOLARSHIP", "TOP_RANKING", "LOW_COST"] as const;
const DISCOVER_BUDGET_KEYS = ["FULL_GRANT", "UNDER_10K", "UNDER_25K", "FLEXIBLE"] as const;
const DISCOVER_COUNTRY_KEYS = ["ANY", "USA", "CHINA", "UK", "EUROPE"] as const;

/** Current-locale strings for async handlers. */
const msg = () => DICTS[getStoredLocale()].unis;

export default function UniversitiesPage() {
  const { t, f, formatDate } = useT();
  const un = t.unis;
  const dc = t.discover;
  const { profile, setProfile } = useAuth();
  const [mode, setMode] = useState<ViewMode>("match");

  const [discoverInterests, setDiscoverInterests] = useState<string[]>(["TECH"]);
  const [discoverGoal, setDiscoverGoal] = useState<string>("BALANCED");
  const [discoverBudget, setDiscoverBudget] = useState<string>("UNDER_10K");
  const [discoverCountry, setDiscoverCountry] = useState<string>("ANY");
  const [discoverBusy, setDiscoverBusy] = useState(false);
  const [discovery, setDiscovery] = useState<UniversityDiscoveryResult | null>(null);
  const [savingPortfolio, setSavingPortfolio] = useState(false);

  const [gpaOpen, setGpaOpen] = useState(false);
  const [gpaScale, setGpaScale] = useState("5_POINT");
  const [gpaValue, setGpaValue] = useState("4.7");
  const [gpaResult, setGpaResult] = useState<GpaConvertResponse | null>(null);
  const [gpaBusy, setGpaBusy] = useState(false);

  const [openDays, setOpenDays] = useState<VirtualOpenDayItem[]>([]);
  const [dayBusyId, setDayBusyId] = useState<number | null>(null);
  const [countryFilter, setCountryFilter] = useState<string>("ALL");
  const [cscOnly, setCscOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [maxTuition, setMaxTuition] = useState("");

  const [matches, setMatches] = useState<UniversityMatchItem[]>([]);
  const [catalog, setCatalog] = useState<University[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedMatch, setSelectedMatch] = useState<UniversityMatchItem | null>(null);
  const [selectedUni, setSelectedUni] = useState<University | null>(null);
  const [grantCoverage, setGrantCoverage] = useState<0 | 50 | 100>(100);

  const [compareUnis, setCompareUnis] = useState<University[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [targetNotice, setTargetNotice] = useState<{ text: string; linkToProfile?: boolean } | null>(null);
  const [savingTargetId, setSavingTargetId] = useState<number | null>(null);

  const targetIds = (profile?.target_universities ?? []).map((u) => u.id);

  const toggleCompare = (u: University) => {
    setCompareUnis((prev) => {
      if (prev.some((x) => x.id === u.id)) {
        return prev.filter((x) => x.id !== u.id);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), u];
      }
      return [...prev, u];
    });
  };

  const handleToggleTarget = async (u: University) => {
    const isPinned = targetIds.includes(u.id);
    const nextIds = isPinned ? targetIds.filter((id) => id !== u.id) : [...targetIds, u.id];
    if (nextIds.length < 3 || nextIds.length > 5) {
      setTargetNotice({ text: un.targetNeedRange, linkToProfile: true });
      return;
    }
    setSavingTargetId(u.id);
    setTargetNotice(null);
    try {
      const updated = await profileApi.update({ target_university_ids: nextIds });
      setProfile(updated);
      setTargetNotice({ text: isPinned ? un.targetRemoved : un.targetAdded });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errLoad);
    } finally {
      setSavingTargetId(null);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const tab = new URLSearchParams(window.location.search).get("tab");
      if (tab === "discover" || tab === "catalog" || tab === "match") {
        queueMicrotask(() => setMode(tab));
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    universitiesApi
      .openDays()
      .then((list) => {
        if (active) setOpenDays(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (mode === "discover") {
      queueMicrotask(() => {
        if (active) setLoading(false);
      });
      return () => {
        active = false;
      };
    }
    const run = async () => {
      try {
        if (mode === "match") {
          const res = await universitiesApi.match({
            country: countryFilter !== "ALL" ? countryFilter : undefined,
            limit: 20,
          });
          if (!active) return;
          let items = res.results;
          if (cscOnly) {
            items = items.filter((i) => i.university.csc_eligible);
          }
          if (search.trim()) {
            const q = search.trim().toLowerCase();
            items = items.filter(
              (i) =>
                i.university.name.toLowerCase().includes(q) ||
                i.university.city.toLowerCase().includes(q)
            );
          }
          setMatches(items);
          setError(null);
        } else {
          const res = await universitiesApi.list({
            country: countryFilter !== "ALL" ? countryFilter : undefined,
            csc_eligible: cscOnly ? true : undefined,
            search: search.trim() || undefined,
            max_tuition: maxTuition ? Number(maxTuition) : undefined,
          });
          if (!active) return;
          setCatalog(res.results);
          setError(null);
        }
      } catch (err) {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : msg().errLoad);
      } finally {
        if (active) setLoading(false);
      }
    };
    run();
    return () => {
      active = false;
    };
  }, [mode, countryFilter, cscOnly, search, maxTuition]);

  const runDiscover = async () => {
    setDiscoverBusy(true);
    setError(null);
    try {
      const res = await universitiesApi.discover({
        interests: discoverInterests.length ? discoverInterests : ["TECH"],
        goal: discoverGoal,
        budget_level: discoverBudget,
        country_preference: discoverCountry,
        study_plan: profile?.study_plan || "BACHELOR",
      });
      setDiscovery(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errLoad);
    } finally {
      setDiscoverBusy(false);
    }
  };

  const applySuggestedPortfolio = async () => {
    if (!discovery?.suggested_target_ids?.length) return;
    setSavingPortfolio(true);
    setError(null);
    try {
      const updated = await profileApi.update({
        target_university_ids: discovery.suggested_target_ids.slice(0, 5),
      });
      setProfile(updated);
      setTargetNotice({ text: dc.appliedOk });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errLoad);
    } finally {
      setSavingPortfolio(false);
    }
  };

  const handleConvertGpa = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(gpaValue);
    if (!Number.isFinite(num)) return;
    setGpaBusy(true);
    try {
      const res = await universitiesApi.convertGpa(gpaScale, num);
      setGpaResult(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errLoad);
    } finally {
      setGpaBusy(false);
    }
  };

  const handleToggleOpenDay = async (day: VirtualOpenDayItem) => {
    setDayBusyId(day.id);
    try {
      const res = await universitiesApi.toggleOpenDayRegistration(day.id, !day.is_registered);
      setOpenDays((prev) => prev.map((d) => (d.id === day.id ? { ...d, is_registered: res.registered } : d)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errLoad);
    } finally {
      setDayBusyId(null);
    }
  };

  const activeUni = selectedMatch?.university || selectedUni;

  return (
    <DashboardShell>
      <PageHeader
        icon={Building2}
        title={un.title}
        subtitle={un.subtitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setGpaOpen(true)}
              className="btn-chunky btn-chunky--secondary btn-chunky--sm"
            >
              <Calculator className="w-3.5 h-3.5" />
              {dc.gpaBtn}
            </button>
            <Segmented
              value={mode}
              onChange={setMode}
              label={un.title}
              options={[
                { value: "match", label: un.smartMatch },
                { value: "discover", label: dc.tabLabel },
                { value: "catalog", label: un.catalog },
              ]}
            />
          </div>
        }
      />

      {/* Filters */}
      {mode !== "discover" && (
      <section className="card card-pad">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { value: "ALL", label: un.allCountries },
            { value: "USA", label: un.usa },
            { value: "CHINA", label: un.china },
            { value: "UK", label: "UK" },
          ].map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => setCountryFilter(c.value)}
              className={`chip ${countryFilter === c.value ? "is-selected" : ""}`}
            >
              {c.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setCscOnly((v) => !v)}
            className={`chip ${
              cscOnly ? "!bg-[var(--gold-soft)] !text-[var(--gold)] !border-[var(--gold)]/50" : ""
            }`}
          >
            {un.csc}
          </button>

          <div className="ml-auto relative w-full sm:w-[230px]">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={un.searchPh}
              className="input !h-9 pl-9 text-[13.5px]"
            />
          </div>

          {mode === "catalog" && (
            <input
              type="number"
              value={maxTuition}
              onChange={(e) => setMaxTuition(e.target.value)}
              placeholder={un.maxPricePh}
              className="input !h-9 w-full sm:w-[150px] text-[13.5px] font-mono-num"
            />
          )}
        </div>
      </section>
      )}

      {error && (
        <div className="banner banner--error t-small" role="alert">
          <span>{error}</span>
        </div>
      )}

      {targetNotice && (
        <div className="banner banner--info justify-between flex-wrap gap-3 text-[13.5px]">
          <span className="font-medium text-[var(--text-primary)] flex-1 min-w-[200px]">{targetNotice.text}</span>
          <div className="flex items-center gap-2 shrink-0">
            {targetNotice.linkToProfile && (
              <Link href="/dashboard/profile/edit#targets" className="btn-chunky btn-chunky--primary btn-chunky--sm">
                {t.guard.targetsCta}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setTargetNotice(null)}
              className="btn-chunky btn-chunky--ghost btn-chunky--sm btn-chunky--icon"
              aria-label={t.common.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="card p-10 text-center text-[var(--text-secondary)] font-semibold">
          {un.analyzing}
        </div>
      ) : mode === "discover" ? (
        <div className="grid gap-5">
          <section className="card card-pad grid gap-5">
            <div>
              <div className="flex items-center gap-2 text-[var(--accent-text)] font-bold text-[12px] uppercase tracking-wider mb-1">
                <Compass className="w-4 h-4" />
                {dc.tabLabel}
              </div>
              <h2 className="t-h3">{dc.title}</h2>
              <p className="text-[13.5px] text-[var(--text-secondary)] mt-1">{dc.subtitle}</p>
            </div>

            <div className="grid gap-4">
              <div>
                <div className="field-label">{dc.stepInterests}</div>
                <div className="flex flex-wrap gap-2">
                  {DISCOVER_INTEREST_KEYS.map((key) => {
                    const selected = discoverInterests.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          setDiscoverInterests((prev) =>
                            prev.includes(key)
                              ? prev.length > 1
                                ? prev.filter((k) => k !== key)
                                : prev
                              : [...prev.slice(-2), key]
                          )
                        }
                        className={`chip ${selected ? "is-selected" : ""}`}
                      >
                        {dc.interests[key]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <div className="field-label">{dc.stepGoal}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {DISCOVER_GOAL_KEYS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setDiscoverGoal(key)}
                        className={`chip ${discoverGoal === key ? "is-selected" : ""}`}
                      >
                        {dc.goals[key]}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="field-label">{dc.stepBudget}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {DISCOVER_BUDGET_KEYS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setDiscoverBudget(key)}
                        className={`chip ${discoverBudget === key ? "is-selected" : ""}`}
                      >
                        {dc.budgets[key]}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="field-label">{dc.stepCountry}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {DISCOVER_COUNTRY_KEYS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setDiscoverCountry(key)}
                        className={`chip ${discoverCountry === key ? "is-selected" : ""}`}
                      >
                        {dc.countries[key]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  disabled={discoverBusy}
                  onClick={runDiscover}
                  className="btn-chunky btn-chunky--primary"
                >
                  <Sparkles className="w-4 h-4" />
                  {discoverBusy ? dc.finding : dc.findBtn}
                </button>
              </div>
            </div>
          </section>

          {discovery && (
            <>
              <div className="banner banner--info text-[13.5px]">
                <span className="font-medium text-[var(--text-primary)]">{discovery.summary}</span>
              </div>

              {discovery.careers.length > 0 && (
                <section className="grid gap-3">
                  <h3 className="t-h4">{dc.careersTitle}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    {discovery.careers.map((c) => (
                      <div key={c.field_key} className="card card-pad grid gap-2">
                        <div className="font-display font-bold text-[15px] text-[var(--accent-text)]">
                          {c.track}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {c.majors.map((m) => (
                            <span key={m} className="pill pill--sm pill--accent">
                              {m}
                            </span>
                          ))}
                        </div>
                        <div className="text-[12.5px] text-[var(--text-secondary)]">
                          {c.careers.join(" • ")}
                        </div>
                        <div className="text-[11.5px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]">
                          {c.recommended_exams}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section className="grid gap-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <h3 className="t-h4">{dc.unisTitle}</h3>
                  {discovery.suggested_target_ids.length >= 3 && (
                    <button
                      type="button"
                      disabled={savingPortfolio}
                      onClick={applySuggestedPortfolio}
                      className="btn-chunky btn-chunky--primary btn-chunky--sm"
                    >
                      <BookmarkCheck className="w-4 h-4" />
                      {savingPortfolio ? dc.applying : dc.applyPortfolio}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {discovery.recommendations.map((rec) => {
                    const u = rec.university;
                    const tierLabel = dc.tiers[rec.category as keyof typeof dc.tiers] || rec.tier || rec.category;
                    return (
                      <div key={u.id} className="card card-pad flex flex-col justify-between gap-3">
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h4 className="font-display text-[16.5px] font-semibold leading-snug">{u.name}</h4>
                              <div className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
                                {u.country === "CHINA" ? "🇨🇳" : u.country === "USA" ? "🇺🇸" : "🌍"} {u.city}, {u.country}
                                {u.world_ranking ? ` • QS #${u.world_ranking}` : ""}
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <span className="pill pill--sm pill--accent">{tierLabel}</span>
                              <span className="font-mono-num text-[11.5px] font-bold text-[var(--text-muted)]">
                                {rec.score}%
                              </span>
                            </div>
                          </div>

                          <p className="text-[13px] text-[var(--text-secondary)] mt-2.5">{rec.reason}</p>

                          {rec.programs.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2.5">
                              {rec.programs.slice(0, 3).map((p) => (
                                <span key={p.id} className="pill pill--sm">
                                  {p.name} ({p.language})
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)] flex-wrap">
                          <span className="font-mono-num text-[12.5px] text-[var(--text-muted)]">
                            ${u.tuition_usd.toLocaleString()}
                            {un.perYear}
                          </span>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              disabled={savingTargetId === u.id}
                              onClick={() => handleToggleTarget(u)}
                              className={`btn-chunky btn-chunky--sm ${
                                targetIds.includes(u.id)
                                  ? "!bg-[var(--success-soft)] !text-[var(--success-text)] !border-[var(--success)]/35"
                                  : "btn-chunky--secondary"
                              }`}
                            >
                              {targetIds.includes(u.id) ? (
                                <BookmarkCheck className="w-3.5 h-3.5" />
                              ) : (
                                <Bookmark className="w-3.5 h-3.5" />
                              )}
                              {targetIds.includes(u.id) ? un.inTargets : un.addToTargets}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedMatch(null);
                                setSelectedUni(u);
                              }}
                              className="btn-chunky btn-chunky--secondary btn-chunky--sm"
                            >
                              {un.criteria}
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </div>
      ) : mode === "match" ? (
        matches.length === 0 ? (
          <div className="card p-10 text-center text-[var(--text-secondary)]">
            {un.noFiltered}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {matches.map((item) => {
              const u = item.university;
              return (
                <div
                  key={u.id}
                  className="card card-pad flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-display text-[17px] font-semibold leading-snug">
                          {u.name}
                        </h3>
                        <div className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                          {u.country === "CHINA" ? "🇨🇳" : u.country === "USA" ? "🇺🇸" : "🌍"}{" "}
                          {u.city}, {u.country}{" "}
                          {u.world_ranking ? `• QS #${u.world_ranking}` : ""}
                        </div>
                      </div>
                      <span className="pill pill--accent font-mono-num shrink-0">
                        {item.match_score}% match
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-3">
                      <span className="pill pill--sm pill--accent">
                        {item.fit_category}
                      </span>
                      {u.csc_eligible && (
                        <span className="pill pill--sm pill--xp">
                          ★ CSC Grant
                        </span>
                      )}
                      {u.common_app_required && (
                        <span className="pill pill--sm">
                          Common App
                        </span>
                      )}
                    </div>

                    <p className="text-[13px] text-[var(--text-secondary)] mt-3 line-clamp-2">
                      {item.recommendation}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)] flex-wrap">
                    <div className="font-mono-num text-[12.5px] text-[var(--text-muted)]">
                      ${u.tuition_usd.toLocaleString()}{un.perYear}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        disabled={savingTargetId === u.id}
                        onClick={() => handleToggleTarget(u)}
                        className={`btn-chunky btn-chunky--sm ${
                          targetIds.includes(u.id)
                            ? "!bg-[var(--success-soft)] !text-[var(--success-text)] !border-[var(--success)]/35"
                            : "btn-chunky--secondary"
                        }`}
                      >
                        {targetIds.includes(u.id) ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                        {targetIds.includes(u.id) ? un.inTargets : un.addToTargets}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCompare(u)}
                        className={`btn-chunky btn-chunky--sm ${
                          compareUnis.some((x) => x.id === u.id)
                            ? "!bg-[var(--accent-soft)] !text-[var(--accent-text)] !border-[var(--accent)]"
                            : "btn-chunky--secondary"
                        }`}
                      >
                        <Scale className="w-3.5 h-3.5" />
                        {compareUnis.some((x) => x.id === u.id) ? un.compareSelected : un.compareBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedUni(null);
                          setSelectedMatch(item);
                        }}
                        className="btn-chunky btn-chunky--secondary btn-chunky--sm"
                      >
                        {un.analysis}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : catalog.length === 0 ? (
        <div className="card p-10 text-center text-[var(--text-secondary)]">
          {un.notFound}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {catalog.map((u) => (
            <div
              key={u.id}
              className="card card-pad flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-[17px] font-semibold leading-snug">
                      {u.name}
                    </h3>
                    <div className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                      {u.country === "CHINA" ? "🇨🇳" : u.country === "USA" ? "🇺🇸" : "🌍"} {u.city},{" "}
                      {u.country} {u.world_ranking ? `• QS #${u.world_ranking}` : ""}
                    </div>
                  </div>
                  {u.csc_eligible && (
                    <span className="pill pill--sm pill--xp shrink-0">
                      ★ CSC
                    </span>
                  )}
                </div>
                <p className="text-[13px] text-[var(--text-secondary)] mt-3 line-clamp-2">
                  {u.description}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)] flex-wrap">
                <div className="font-mono-num text-[12.5px] text-[var(--text-muted)]">
                  ${u.tuition_usd.toLocaleString()}{un.perYear}
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    disabled={savingTargetId === u.id}
                    onClick={() => handleToggleTarget(u)}
                    className={`btn-chunky btn-chunky--sm ${
                      targetIds.includes(u.id)
                        ? "!bg-[var(--success-soft)] !text-[var(--success-text)] !border-[var(--success)]/35"
                        : "btn-chunky--secondary"
                    }`}
                  >
                    {targetIds.includes(u.id) ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                    {targetIds.includes(u.id) ? un.inTargets : un.addToTargets}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCompare(u)}
                    className={`btn-chunky btn-chunky--sm ${
                      compareUnis.some((x) => x.id === u.id)
                        ? "!bg-[var(--accent-soft)] !text-[var(--accent-text)] !border-[var(--accent)]"
                        : "btn-chunky--secondary"
                    }`}
                  >
                    <Scale className="w-3.5 h-3.5" />
                    {compareUnis.some((x) => x.id === u.id) ? un.compareSelected : un.compareBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMatch(null);
                      setSelectedUni(u);
                    }}
                    className="btn-chunky btn-chunky--secondary btn-chunky--sm"
                  >
                    {un.criteria}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Virtual Open Days */}
      {openDays.length > 0 && (
        <section className="card card-pad grid gap-3 mt-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="t-h4 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[var(--accent-text)]" />
              {dc.openDaysTitle}
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {openDays.slice(0, 6).map((day) => (
              <div
                key={day.id}
                className="p-3.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="text-[11.5px] font-bold text-[var(--accent-text)] uppercase">
                    {day.university_name} • {day.country}
                  </div>
                  <div className="font-semibold text-[14px] mt-0.5 leading-snug">{day.title}</div>
                  <div className="text-[12px] text-[var(--text-secondary)] mt-1">
                    {formatDate(day.starts_at)} • {day.duration_minutes} min
                  </div>
                </div>
                <button
                  type="button"
                  disabled={dayBusyId === day.id}
                  onClick={() => handleToggleOpenDay(day)}
                  className={`btn-chunky btn-chunky--sm w-full ${
                    day.is_registered ? "btn-chunky--secondary" : "btn-chunky--primary"
                  }`}
                >
                  {day.is_registered ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      {dc.registered}
                    </>
                  ) : (
                    dc.registerDay
                  )}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Detail Modal */}
      <Modal
        open={Boolean(activeUni)}
        onClose={() => {
          setSelectedMatch(null);
          setSelectedUni(null);
        }}
        label={activeUni?.name || un.criteria}
        className="!w-[min(660px,100%)]"
      >
        {activeUni && (
          <div>
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
              <div>
                <h2 className="t-h3">{activeUni.name}</h2>
                <p className="text-[13.5px] text-[var(--text-secondary)] mt-0.5">
                  {activeUni.city}, {activeUni.country} • {un.deadline}{" "}
                  <strong>{activeUni.application_deadline || un.tbd}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedMatch(null);
                  setSelectedUni(null);
                }}
                className="btn-chunky btn-chunky--secondary btn-chunky--sm btn-chunky--icon"
                aria-label={t.common.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedMatch && (
              <div className="mt-5 flex flex-col gap-4">
                <div className="p-4 rounded-[14px] bg-[var(--accent-soft)] border border-[var(--accent)]/30 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-mono-num text-[11px] font-bold uppercase text-[var(--accent-text)] flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5" />
                      {selectedMatch.fit_category}
                    </div>
                    <div className="text-[14px] font-semibold mt-1">
                      {selectedMatch.recommendation}
                    </div>
                  </div>
                  <div className="font-mono-num text-[24px] font-semibold text-[var(--accent-text)] shrink-0">
                    {selectedMatch.match_score}%
                  </div>
                </div>

                {selectedMatch.matched_criteria.length > 0 && (
                  <div>
                    <h3 className="font-display font-bold text-[15px] mb-2 text-[var(--success)]">
                      {un.strengths}
                    </h3>
                    <ul className="flex flex-col gap-1.5 text-[13.5px] text-[var(--text-secondary)]">
                      {selectedMatch.matched_criteria.map((c, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-[var(--accent-text)] shrink-0 mt-0.5" />
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedMatch.gaps.length > 0 && (
                  <div>
                    <h3 className="font-display font-bold text-[15px] mb-2 text-[var(--danger)]">
                      {un.gaps}
                    </h3>
                    <ul className="flex flex-col gap-1.5 text-[13.5px] text-[var(--text-secondary)]">
                      {selectedMatch.gaps.map((g, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-[var(--danger)] font-bold">!</span>
                          <span>{g}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="mt-5 pt-5 border-t border-[var(--border-subtle)]">
              <h3 className="font-display font-bold text-[15px] mb-3">
                {un.academicReq}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[13px]">
                <div className="p-3 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-muted)] text-[11.5px]">{un.minGpa}</div>
                  <div className="font-mono-num font-bold">{activeUni.min_gpa ?? "—"}</div>
                </div>
                <div className="p-3 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-muted)] text-[11.5px]">{un.satRange}</div>
                  <div className="font-mono-num font-bold">
                    {activeUni.sat_min ? `${activeUni.sat_min}–${activeUni.sat_max || 1600}` : un.optional}
                  </div>
                </div>
                <div className="p-3 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-muted)] text-[11.5px]">IELTS / TOEFL</div>
                  <div className="font-mono-num font-bold">
                    {activeUni.ielts_min || "—"} / {activeUni.toefl_min || "—"}
                  </div>
                </div>
                <div className="p-3 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-muted)] text-[11.5px]">{un.hskLevel}</div>
                  <div className="font-mono-num font-bold">
                    {activeUni.hsk_level_min ? `HSK ${activeUni.hsk_level_min}+` : un.notRequired}
                  </div>
                </div>
                <div className="p-3 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-muted)] text-[11.5px]">{un.tuitionYear}</div>
                  <div className="font-mono-num font-bold">${activeUni.tuition_usd.toLocaleString()}</div>
                </div>
                <div className="p-3 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-muted)] text-[11.5px]">{un.recs}</div>
                  <div className="font-mono-num font-bold">{f(un.pcs, { n: activeUni.recommendation_letters_count })}</div>
                </div>
              </div>

              {activeUni.scholarships.length > 0 && (
                <div className="mt-4">
                  <div className="text-[12.5px] font-bold text-[var(--text-muted)] mb-1.5">
                    {un.scholarships}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeUni.scholarships.map((s) => (
                      <span
                        key={s}
                        className="pill pill--sm pill--xp"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Interactive Grant & Cost Calculator */}
              <div className="mt-5 p-4 rounded-[14px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                  <span className="font-display font-bold text-[14px]">
                    {un.calculator}
                  </span>
                  <div className="flex gap-1.5">
                    {([0, 50, 100] as const).map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setGrantCoverage(pct)}
                        className={`px-2.5 py-1 rounded-[8px] text-[11.5px] font-bold cursor-pointer transition-all ${
                          grantCoverage === pct
                            ? "bg-[var(--accent)] text-white"
                            : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                        }`}
                      >
                        {pct === 0 ? un.noGrant : f(un.grantPct, { n: pct })}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-[13px]">
                  <div>
                    <div className="text-[var(--text-muted)] text-[11.5px]">{un.tuitionYear}</div>
                    <div className="font-mono-num font-bold text-[17px] text-[var(--accent-text)]">
                      ${Math.round(activeUni.tuition_usd * (1 - grantCoverage / 100)).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--text-muted)] text-[11.5px]">{un.savings}</div>
                    <div className="font-mono-num font-bold text-[17px] text-[var(--gold)]">
                      ${Math.round(activeUni.tuition_usd * (grantCoverage / 100)).toLocaleString()}{un.perYear}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Floating Compare Bar */}
      {compareUnis.length > 0 && (
        <div className="fixed bottom-20 lg:bottom-5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-[720px] card card-pad !py-3 !px-4 border-[var(--accent)]/50 shadow-[var(--shadow-2)] flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <Scale className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
            <span className="text-[12.5px] font-semibold">{f(un.compareTitle, { n: compareUnis.length })}</span>
            {compareUnis.map((u) => (
              <span
                key={u.id}
                className="pill pill--sm inline-flex items-center gap-1 bg-[var(--bg-surface-elevated)]"
              >
                <span className="truncate max-w-[120px]">{u.name}</span>
                <button
                  type="button"
                  onClick={() => toggleCompare(u)}
                  className="hover:text-[var(--danger)] cursor-pointer"
                  aria-label={t.common.close}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCompareUnis([])}
              className="btn-chunky btn-chunky--secondary btn-chunky--sm"
            >
              {un.compareClear}
            </button>
            <button
              type="button"
              disabled={compareUnis.length < 2}
              onClick={() => setCompareOpen(true)}
              className="btn-chunky btn-chunky--primary btn-chunky--sm"
            >
              {un.compareOpen}
            </button>
          </div>
        </div>
      )}

      {/* Comparison Modal */}
      <Modal
        open={compareOpen && compareUnis.length >= 2}
        onClose={() => setCompareOpen(false)}
        label={f(un.compareTitle, { n: compareUnis.length })}
        className="!w-[min(880px,100%)]"
      >
        <div>
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)] flex-wrap">
            <div>
              <h2 className="t-h3">{f(un.compareTitle, { n: compareUnis.length })}</h2>
              <p className="text-[12.5px] text-[var(--text-secondary)]">{un.compareMaxHint}</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {([0, 50, 100] as const).map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setGrantCoverage(pct)}
                  className={`px-2.5 py-1 rounded-[8px] text-[11.5px] font-bold cursor-pointer ${
                    grantCoverage === pct
                      ? "bg-[var(--accent)] text-white"
                      : "bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                  }`}
                >
                  {pct === 0 ? un.noGrant : f(un.grantPct, { n: pct })}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                className="btn-chunky btn-chunky--secondary btn-chunky--sm btn-chunky--icon"
                aria-label={t.common.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto mt-4">
            <table className="w-full text-left text-[13.5px] border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)]">
                  <th className="py-2.5 pr-4 text-[var(--text-muted)] font-semibold w-[170px]">{un.criteria}</th>
                  {compareUnis.map((u) => (
                    <th key={u.id} className="py-2.5 px-3 font-display font-bold text-[15px] min-w-[180px]">
                      {u.name}
                      <div className="text-[11.5px] font-normal text-[var(--text-secondary)]">{u.city}, {u.country}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-muted)]">
                <tr>
                  <td className="py-2.5 pr-4 text-[var(--text-muted)]">{un.ranking}</td>
                  {compareUnis.map((u) => (
                    <td key={u.id} className="py-2.5 px-3 font-mono-num font-semibold">
                      {u.world_ranking ? `QS #${u.world_ranking}` : "—"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-[var(--text-muted)]">{un.tuitionYear}</td>
                  {compareUnis.map((u) => (
                    <td key={u.id} className="py-2.5 px-3 font-mono-num font-bold text-[var(--accent-text)]">
                      ${Math.round(u.tuition_usd * (1 - grantCoverage / 100)).toLocaleString()}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-[var(--text-muted)]">{un.acceptanceRate}</td>
                  {compareUnis.map((u) => (
                    <td key={u.id} className="py-2.5 px-3 font-mono-num">{u.acceptance_rate ? `${u.acceptance_rate}%` : "—"}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-[var(--text-muted)]">{un.minGpa}</td>
                  {compareUnis.map((u) => (
                    <td key={u.id} className="py-2.5 px-3 font-mono-num">{u.min_gpa ?? "—"}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-[var(--text-muted)]">{un.satRange}</td>
                  {compareUnis.map((u) => (
                    <td key={u.id} className="py-2.5 px-3 font-mono-num">
                      {u.sat_min ? `${u.sat_min}–${u.sat_max || 1600}` : un.optional}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-[var(--text-muted)]">IELTS / HSK</td>
                  {compareUnis.map((u) => (
                    <td key={u.id} className="py-2.5 px-3 font-mono-num">
                      {u.ielts_min || "—"} / {u.hsk_level_min ? `HSK ${u.hsk_level_min}+` : "—"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-[var(--text-muted)]">{un.cscLabel}</td>
                  {compareUnis.map((u) => (
                    <td key={u.id} className="py-2.5 px-3">{u.csc_eligible ? un.yes : un.no}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-[var(--text-muted)]">{un.deadline.replace(":", "")}</td>
                  {compareUnis.map((u) => (
                    <td key={u.id} className="py-2.5 px-3">{u.application_deadline || un.tbd}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </Modal>

      {/* GPA Scale Converter Modal */}
      <Modal
        open={gpaOpen}
        onClose={() => setGpaOpen(false)}
        label={dc.gpaBtn}
        className="!w-[min(520px,100%)]"
      >
        <div className="grid gap-4">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
            <h2 className="t-h3 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-[var(--accent-text)]" />
              {dc.gpaBtn}
            </h2>
            <button
              type="button"
              onClick={() => setGpaOpen(false)}
              className="btn-chunky btn-chunky--secondary btn-chunky--sm btn-chunky--icon"
              aria-label={t.common.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleConvertGpa} className="grid gap-3">
            <div>
              <label className="field-label">{dc.gpaScaleLabel}</label>
              <select
                value={gpaScale}
                onChange={(e) => setGpaScale(e.target.value)}
                className="input"
              >
                <option value="5_POINT">5.0 (CIS / TJ / RU)</option>
                <option value="100_POINT">100%</option>
                <option value="UK_PERCENT">UK % Honours</option>
                <option value="4_POINT">4.0 US GPA</option>
              </select>
            </div>
            <div>
              <label className="field-label">{dc.gpaInputLabel}</label>
              <input
                type="number"
                step="0.01"
                value={gpaValue}
                onChange={(e) => setGpaValue(e.target.value)}
                className="input font-mono-num"
                required
              />
            </div>
            <button type="submit" disabled={gpaBusy} className="btn-chunky btn-chunky--primary">
              {dc.gpaConvertAction}
            </button>
          </form>

          {gpaResult && (
            <div className="p-4 rounded-[12px] bg-[var(--accent-soft)] border border-[var(--accent)]/30 grid gap-2">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-[8px] bg-[var(--bg-surface)]">
                  <div className="text-[11px] text-[var(--text-muted)]">4.0 US GPA</div>
                  <div className="font-mono-num font-bold text-[18px] text-[var(--accent-text)]">
                    {gpaResult.gpa_4_0}
                  </div>
                </div>
                <div className="p-2 rounded-[8px] bg-[var(--bg-surface)]">
                  <div className="text-[11px] text-[var(--text-muted)]">5.0 Scale</div>
                  <div className="font-mono-num font-bold text-[18px]">{gpaResult.five_point_equiv}</div>
                </div>
                <div className="p-2 rounded-[8px] bg-[var(--bg-surface)]">
                  <div className="text-[11px] text-[var(--text-muted)]">100%</div>
                  <div className="font-mono-num font-bold text-[18px]">{gpaResult.percent_100}%</div>
                </div>
              </div>
              <div className="text-[13px] font-semibold">UK: {gpaResult.uk_honours}</div>
              <div className="text-[12px] text-[var(--text-secondary)]">{gpaResult.note}</div>
            </div>
          )}
        </div>
      </Modal>
    </DashboardShell>
  );
}

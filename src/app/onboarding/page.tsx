"use client";

import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { TARGET_MAX, TARGET_MIN, TargetUniversityPicker } from "@/components/targets/TargetUniversityPicker";
import { FullScreenLoader, Spinner } from "@/components/ui";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { ApiError, authApi, universitiesApi } from "@/lib/api";
import type { StudyPlan, TargetCountry, UniversityDiscoveryResult } from "@/types/api";
import { useT, type Dict } from "@/i18n";

function countryOptions(o: Dict["onboard"]): { value: TargetCountry; label: string; code: string; desc: string }[] {
  return [
    { value: "USA", label: o.usa, code: "US", desc: o.usaDesc },
    { value: "CHINA", label: o.china, code: "CN", desc: o.chinaDesc },
    { value: "UK", label: o.uk, code: "UK", desc: o.ukDesc },
    { value: "EUROPE", label: o.europe, code: "EU", desc: o.europeDesc },
    { value: "OTHER", label: o.other, code: "GL", desc: o.otherDesc },
  ];
}

function studyPlanOptions(o: Dict["onboard"]): { value: StudyPlan; label: string; desc: string }[] {
  return [
    { value: "BACHELOR", label: o.bachelor, desc: o.bachelorDesc },
    { value: "MASTER", label: o.master, desc: o.masterDesc },
    { value: "PHD", label: o.phd, desc: o.phdDesc },
  ];
}

const POPULAR_MAJORS = [
  "Computer Science",
  "Data Science & AI",
  "Economics & Finance",
  "Business Administration",
  "Engineering",
  "Biotechnology",
  "International Relations",
];

export default function OnboardingPage() {
  const router = useRouter();
  const { t, f } = useT();
  const ob = t.onboard;
  const COUNTRIES = countryOptions(ob);
  const STUDY_PLANS = studyPlanOptions(ob);
  const { profile, isAuthenticated, isLoading, setProfile } = useAuth();

  const [step, setStep] = useState(1);
  const [targets, setTargets] = useState<number[]>(() => (profile?.target_universities ?? []).map((u) => u.id));
  const [targetsTried, setTargetsTried] = useState(false);

  const [targetCountry, setTargetCountry] = useState<TargetCountry>(
    () => profile?.target_country || "USA"
  );
  const [studyPlan, setStudyPlan] = useState<StudyPlan>(
    () => profile?.study_plan || "BACHELOR"
  );
  const [desiredMajor, setDesiredMajor] = useState(() => profile?.desired_major || "");
  const [budgetUsd, setBudgetUsd] = useState(
    () => (profile?.budget_usd ? String(profile.budget_usd) : "")
  );

  const [extracurriculars, setExtracurriculars] = useState(
    () => profile?.extracurriculars_summary || ""
  );
  const [leadership, setLeadership] = useState(
    () => Boolean(profile?.leadership_experience)
  );
  const [researchInterest, setResearchInterest] = useState(
    () => profile?.research_interest || ""
  );

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [helperOpen, setHelperOpen] = useState(false);
  const [helperInterests, setHelperInterests] = useState<string[]>(["TECH"]);
  const [helperBudget, setHelperBudget] = useState<string>("UNDER_10K");
  const [helperBusy, setHelperBusy] = useState(false);
  const [helperResult, setHelperResult] = useState<UniversityDiscoveryResult | null>(null);

  const runOnboardingDiscover = async () => {
    setHelperBusy(true);
    setError(null);
    try {
      const res = await universitiesApi.discover({
        interests: helperInterests.length ? helperInterests : ["TECH"],
        goal: helperBudget === "FULL_GRANT" ? "MAX_SCHOLARSHIP" : "BALANCED",
        budget_level: helperBudget,
        country_preference: targetCountry === "OTHER" ? "ANY" : targetCountry,
        study_plan: studyPlan,
      });
      setHelperResult(res);
      if (res.suggested_target_ids?.length) {
        setTargets(res.suggested_target_ids.slice(0, TARGET_MAX));
      }
      if (!desiredMajor.trim() && res.careers[0]?.majors[0]) {
        setDesiredMajor(res.careers[0].majors[0]);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : ob.errSave);
    } finally {
      setHelperBusy(false);
    }
  };

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login?next=/onboarding");
    } else if (!isLoading && isAuthenticated && profile && profile.email_verified === false) {
      router.replace("/verify-email");
    }
  }, [isLoading, isAuthenticated, profile, router]);

  const targetsValid = targets.length >= TARGET_MIN && targets.length <= TARGET_MAX;

  const toBudgetOrNull = (val: string): number | null => {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    if (!Number.isFinite(n) || n < 0) return null;
    return n;
  };

  const handleSubmit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await authApi.completeOnboarding({
        target_university_ids: targets,
        target_country: targetCountry,
        study_plan: studyPlan,
        desired_major: desiredMajor.trim(),
        budget_usd: toBudgetOrNull(budgetUsd),
        extracurriculars_summary: extracurriculars.trim(),
        leadership_experience: leadership,
        research_interest: researchInterest.trim(),
      });
      setProfile(res.profile);
      router.push("/dashboard/diagnostics?autostart=1");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.fieldError("target_university_ids") ?? err.message);
      } else {
        setError(ob.errSave);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading || !isAuthenticated || !profile || profile.email_verified === false) return <FullScreenLoader />;

  const totalSteps = 4;
  const next = () => {
    if (step === 2 && !targetsValid) {
      setTargetsTried(true);
      return;
    }
    setStep((x) => x + 1);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-[780px] w-full mx-auto px-4 py-10">
        <div className="mb-6 grid gap-3">
          <div className="flex items-center justify-between">
            <span className="t-eyebrow">{f(ob.stepOf, { step, total: totalSteps })}</span>
            <span className="t-eyebrow">{t.targets.route}</span>
          </div>
          <div className="route" aria-hidden="true">
            {Array.from({ length: totalSteps }).map((_, i) => (
              <span key={i} className="contents">
                {i > 0 && <span className={cn("route__leg", i < step && "is-done")} />}
                <span className={cn("route__stop", i + 1 < step && "is-done", i + 1 === step && "is-current")} />
              </span>
            ))}
          </div>
        </div>

        <motion.div
          key={step}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="card p-5 sm:p-9"
        >
          {error && (
            <div className="banner banner--error t-small mb-5" role="alert">
              {error}
            </div>
          )}

          {step === 1 && (
            <div>
              <h1 className="t-h1 mb-2">
                {ob.s1Title}
              </h1>
              <p className="text-[14.5px] text-[var(--text-secondary)] mb-6">
                {ob.s1Desc}
              </p>

              <div className="t-eyebrow mb-3">
                {ob.targetCountry}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                {COUNTRIES.map((c) => {
                  const selected = targetCountry === c.value;
                  return (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => {
                        setTargetCountry(c.value);
                      }}
                      aria-pressed={selected}
                      className={cn("option !items-start", selected && "is-selected")}
                    >
                      <span
                        className={`font-mono-num text-[11px] font-bold px-2 py-1 rounded-[8px] shrink-0 ${
                          selected
                            ? "bg-[var(--accent)] text-white"
                            : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                        }`}
                      >
                        {c.code}
                      </span>
                      <div>
                        <div className="font-display font-bold text-[15px]">{c.label}</div>
                        <div className="text-[12px] text-[var(--text-secondary)] mt-0.5">
                          {c.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="t-eyebrow mb-3">
                {ob.program}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {STUDY_PLANS.map((sp) => {
                  const selected = studyPlan === sp.value;
                  return (
                    <button
                      key={sp.value}
                      type="button"
                      onClick={() => setStudyPlan(sp.value)}
                      aria-pressed={selected}
                      className={cn("option !flex-col !items-start !gap-1", selected && "is-selected")}
                    >
                      <div className="font-display font-bold text-[14.5px]">{sp.label}</div>
                      <div className="text-[12px] text-[var(--text-secondary)] mt-1">{sp.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-5">
              <div>
                <h1 className="t-h1 mb-2">{t.targets.onboardTitle}</h1>
                <p className="t-small sec2">{t.targets.onboardSub}</p>
              </div>

              <div className="p-4 rounded-[14px] border border-[var(--accent)]/30 bg-[var(--accent-soft)]/50 grid gap-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 font-semibold text-[13.5px] text-[var(--accent-text)]">
                    <Compass className="w-4 h-4 shrink-0" />
                    <span>{t.discover.onboardCta}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHelperOpen((v) => !v)}
                    className="btn-chunky btn-chunky--secondary btn-chunky--sm"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {t.discover.tabLabel}
                  </button>
                </div>

                {helperOpen && (
                  <div className="grid gap-3 pt-2 border-t border-[var(--border-subtle)]">
                    <div className="flex flex-wrap gap-1.5">
                      {(["TECH", "BUSINESS", "ENGINEERING", "MEDICINE_BIO", "LAW_POLICY", "DESIGN_MEDIA"] as const).map((k) => {
                        const on = helperInterests.includes(k);
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() =>
                              setHelperInterests((prev) =>
                                prev.includes(k) ? (prev.length > 1 ? prev.filter((x) => x !== k) : prev) : [...prev.slice(-2), k]
                              )
                            }
                            className={`chip ${on ? "is-selected" : ""}`}
                          >
                            {t.discover.interests[k]}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(["FULL_GRANT", "UNDER_10K", "UNDER_25K", "FLEXIBLE"] as const).map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setHelperBudget(b)}
                          className={`chip ${helperBudget === b ? "is-selected" : ""}`}
                        >
                          {t.discover.budgets[b]}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={helperBusy}
                        onClick={runOnboardingDiscover}
                        className="btn-chunky btn-chunky--primary btn-chunky--sm"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {helperBusy ? t.discover.finding : t.discover.findBtn}
                      </button>
                    </div>
                    {helperResult && (
                      <div className="text-[12.5px] text-[var(--text-primary)] bg-[var(--bg-surface)] p-3 rounded-[10px] border border-[var(--border-subtle)] grid gap-1.5">
                        <div className="font-semibold">{helperResult.summary}</div>
                        {helperResult.careers.length > 0 && (
                          <div className="text-[var(--text-secondary)]">
                            {helperResult.careers.map((c) => c.careers.slice(0, 2).join(", ")).join(" • ")}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <TargetUniversityPicker
                id="ob-targets"
                value={targets}
                onChange={setTargets}
                country={targetCountry}
                forceError={targetsTried && !targetsValid}
              />
            </div>
          )}

          {step === 3 && (
            <div>
              <h1 className="t-h1 mb-2">
                {ob.s2Title}
              </h1>
              <p className="text-[14.5px] text-[var(--text-secondary)] mb-6">
                {f(ob.s2Desc, { country: (t.adm.unis.countries as Record<string, string>)[targetCountry] ?? targetCountry })}
              </p>

              <div className="mb-5">
                <label className="field-label">
                  {ob.major}
                </label>
                <input
                  type="text"
                  value={desiredMajor}
                  onChange={(e) => setDesiredMajor(e.target.value)}
                  placeholder={ob.majorPh}
                  className="input"
                />
                <div className="flex flex-wrap gap-2 mt-3">
                  {POPULAR_MAJORS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDesiredMajor(m)}
                      className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border transition-all cursor-pointer ${
                        desiredMajor === m
                          ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)]"
                          : "bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="field-label">
                  {ob.budget}
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={budgetUsd}
                  onChange={(e) => setBudgetUsd(e.target.value)}
                  placeholder={ob.budgetPh}
                  className="input mono"
                />
              </div>
            </div>
          )}

          {step === 4 && (
            <div>
              <h1 className="t-h1 mb-2">
                {ob.s3Title}
              </h1>
              <p className="text-[14.5px] text-[var(--text-secondary)] mb-6">
                {ob.s3Desc}
              </p>

              <div className="flex flex-col gap-4">
                <label className="flex items-center gap-3 p-4 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={leadership}
                    onChange={(e) => setLeadership(e.target.checked)}
                    className="w-5 h-5 accent-[var(--accent)]"
                  />
                  <div>
                    <div className="font-bold text-[14.5px]">{ob.leadership}</div>
                    <div className="text-[12.5px] text-[var(--text-secondary)]">
                      {ob.leadershipDesc}
                    </div>
                  </div>
                </label>

                <div>
                  <label className="field-label">
                    {ob.ec}
                  </label>
                  <textarea
                    rows={3}
                    value={extracurriculars}
                    onChange={(e) => setExtracurriculars(e.target.value)}
                    placeholder={ob.ecPh}
                    className="textarea"
                  />
                </div>

                <div>
                  <label className="field-label">
                    {ob.research}
                  </label>
                  <textarea
                    rows={2}
                    value={researchInterest}
                    onChange={(e) => setResearchInterest(e.target.value)}
                    placeholder={ob.researchPh}
                    className="textarea"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="flex items-center justify-between gap-3 mt-8 pt-6 border-t border-[var(--border-subtle)]">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="btn-chunky btn-chunky--secondary"
              >
                <ArrowLeft className="w-4 h-4" />
                {ob.back}
              </button>
            ) : (
              <div />
            )}

            {step < totalSteps ? (
              <button
                type="button"
                onClick={next}
                className="btn-chunky btn-chunky--primary btn-chunky--lg"
                aria-disabled={step === 2 && !targetsValid}
              >
                {ob.next}
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting || !targetsValid}
                className="btn-chunky btn-chunky--primary btn-chunky--lg"
                aria-busy={submitting}
              >
                {submitting && <Spinner />}
                {submitting ? ob.saving : ob.finish}
                {!submitting && <CheckCircle2 className="w-4 h-4" />}
              </button>
            )}
          </div>
        </motion.div>
      </main>
    </div>
  );
}

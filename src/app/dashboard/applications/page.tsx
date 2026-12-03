"use client";

import { Calculator, Kanban, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { PageHeader, Segmented } from "@/components/ui";
import { Select } from "@/components/ui/select";
import { useT } from "@/i18n";
import { ApiError, admissionsApi, universitiesApi } from "@/lib/api";
import type { FinancialPlanItem, University, UniversityApplicationItem } from "@/types/api";

const APP_STATUSES: UniversityApplicationItem["status"][] = [
  "PREP",
  "READY",
  "SUBMITTED",
  "UNDER_REVIEW",
  "ACCEPTED",
  "WAITLISTED",
  "REJECTED",
];

export default function ApplicationsAndFinancePage() {
  const { t } = useT();
  const ap = t.appsPage;

  const [tab, setTab] = useState<"crm" | "finance">("crm");
  const [apps, setApps] = useState<UniversityApplicationItem[]>([]);
  const [plans, setPlans] = useState<FinancialPlanItem[]>([]);
  const [universities, setUniversities] = useState<University[]>([]);
  const [selectedUniId, setSelectedUniId] = useState<string>("");
  const [programName, setProgramName] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Calculator state
  const [planName, setPlanName] = useState("Target Budget Scenario");
  const [tuition, setTuition] = useState(15000);
  const [grantPct, setGrantPct] = useState(50);
  const [housing, setHousing] = useState(6000);
  const [living, setLiving] = useState(4000);
  const [visaIns, setVisaIns] = useState(900);
  const [flights, setFlights] = useState(1200);
  const [years, setYears] = useState(4);

  useEffect(() => {
    Promise.all([admissionsApi.listApplications(), admissionsApi.listFinancialPlans(), universitiesApi.list({ page: 1 })])
      .then(([a, p, u]) => {
        setApps(a);
        setPlans(p);
        setUniversities(u.results);
        if (u.results[0]) setSelectedUniId(String(u.results[0].id));
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : t.common.errorGeneric));
  }, [t.common.errorGeneric]);

  const netTuition = Math.round(tuition * (1 - Math.min(100, Math.max(0, grantPct)) / 100));
  const netAnnual = netTuition + housing + living + visaIns + flights;
  const totalProgram = netAnnual * Math.max(1, years);

  const handleAddApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUniId) return;
    try {
      const created = await admissionsApi.createApplication({
        university: Number(selectedUniId),
        program_name: programName.trim() || "Bachelor Program",
        intake: "Fall 2027",
      });
      setApps((prev) => [created, ...prev.filter((x) => x.id !== created.id)]);
      setProgramName("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
    }
  };

  const handleStatusChange = async (app: UniversityApplicationItem, status: UniversityApplicationItem["status"]) => {
    try {
      const updated = await admissionsApi.updateApplication(app.id, { status });
      setApps((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
    }
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const saved = await admissionsApi.createFinancialPlan({
        name: planName.trim() || "Budget Plan",
        tuition_usd: tuition,
        grant_percent: grantPct,
        housing_usd: housing,
        living_usd: living,
        insurance_visa_usd: visaIns,
        flights_usd: flights,
        other_usd: 0,
        program_years: years,
      });
      setPlans((prev) => [saved, ...prev]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
    }
  };

  return (
    <DashboardShell>
      <PageHeader
        icon={Kanban}
        title={ap.title}
        subtitle={ap.subtitle}
        actions={
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: "crm", label: ap.tabCrm },
              { value: "finance", label: ap.tabFinance },
            ]}
          />
        }
      />

      {error && <div className="banner banner--error t-small">{error}</div>}

      {tab === "crm" ? (
        <div className="grid gap-5">
          <form onSubmit={handleAddApp} className="card card-pad grid grid-cols-1 md:grid-cols-[1.2fr_1fr_auto] gap-3 items-end">
            <div>
              <label className="field-label mb-1">{ap.addApp}</label>
              <Select<string>
                value={selectedUniId}
                onChange={setSelectedUniId}
                options={universities.map((u) => ({ value: String(u.id), label: u.name, sub: u.country }))}
              />
            </div>
            <input
              type="text"
              value={programName}
              onChange={(e) => setProgramName(e.target.value)}
              placeholder="Computer Science..."
              className="input"
            />
            <button type="submit" className="btn-chunky btn-chunky--primary">
              <Plus className="w-4 h-4" /> {ap.addApp}
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {apps.map((app) => (
              <div key={app.id} className="card card-pad grid gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="t-h4">{app.university_name}</h3>
                    <div className="text-[12.5px] text-[var(--text-secondary)]">
                      {app.program_name || app.intake} · {app.university_country}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => admissionsApi.deleteApplication(app.id).then(() => setApps((p) => p.filter((x) => x.id !== app.id)))}
                    className="btn-chunky btn-chunky--ghost btn-chunky--sm text-[var(--danger)]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <Select<UniversityApplicationItem["status"]>
                    value={app.status}
                    onChange={(v) => handleStatusChange(app, v)}
                    options={APP_STATUSES.map((st) => ({ value: st, label: st }))}
                  />
                </div>

                {app.history && app.history.length > 0 && (
                  <div className="pt-2 border-t border-[var(--border-muted)] text-[11.5px] text-[var(--text-muted)]">
                    <strong>{ap.statusHistory}:</strong>{" "}
                    {app.history.slice(0, 3).map((h) => h.to_status).join(" → ")}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-5 items-start">
          <form onSubmit={handleSavePlan} className="card card-pad grid gap-3.5">
            <h2 className="t-h4 flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[var(--accent-text)]" />
              {ap.calcTitle}
            </h2>
            <input type="text" value={planName} onChange={(e) => setPlanName(e.target.value)} className="input" />

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <label className="grid gap-1">
                <span className="t-caption">{ap.tuition}</span>
                <input type="number" value={tuition} onChange={(e) => setTuition(Number(e.target.value) || 0)} className="input font-mono-num" />
              </label>
              <label className="grid gap-1">
                <span className="t-caption">{ap.grantPct}</span>
                <input type="number" min={0} max={100} value={grantPct} onChange={(e) => setGrantPct(Number(e.target.value) || 0)} className="input font-mono-num" />
              </label>
              <label className="grid gap-1">
                <span className="t-caption">{ap.housing}</span>
                <input type="number" value={housing} onChange={(e) => setHousing(Number(e.target.value) || 0)} className="input font-mono-num" />
              </label>
              <label className="grid gap-1">
                <span className="t-caption">{ap.living}</span>
                <input type="number" value={living} onChange={(e) => setLiving(Number(e.target.value) || 0)} className="input font-mono-num" />
              </label>
              <label className="grid gap-1">
                <span className="t-caption">{ap.insuranceVisa}</span>
                <input type="number" value={visaIns} onChange={(e) => setVisaIns(Number(e.target.value) || 0)} className="input font-mono-num" />
              </label>
              <label className="grid gap-1">
                <span className="t-caption">{ap.flights}</span>
                <input type="number" value={flights} onChange={(e) => setFlights(Number(e.target.value) || 0)} className="input font-mono-num" />
              </label>
              <label className="grid gap-1">
                <span className="t-caption">{ap.years}</span>
                <input type="number" min={1} max={6} value={years} onChange={(e) => setYears(Number(e.target.value) || 1)} className="input font-mono-num" />
              </label>
            </div>

            <div className="p-4 rounded-[12px] bg-[var(--accent-soft)] flex items-center justify-between flex-wrap gap-3">
              <div>
                <div className="t-caption">{ap.netAnnual}</div>
                <div className="t-stat text-[var(--accent-text)]">${netAnnual.toLocaleString()}</div>
              </div>
              <div className="text-right">
                <div className="t-caption">{years}y Total</div>
                <div className="font-mono-num font-bold text-[18px]">${totalProgram.toLocaleString()}</div>
              </div>
            </div>

            <button type="submit" className="btn-chunky btn-chunky--primary">
              {ap.saveScenario}
            </button>
          </form>

          <section className="grid gap-3">
            {plans.map((p) => (
              <div key={p.id} className="card card-pad flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-[15px]">{p.name}</div>
                  <div className="text-[12.5px] text-[var(--text-secondary)] font-mono-num">
                    Tuition ${p.tuition_usd.toLocaleString()} (-{p.grant_percent}%) · Total {p.program_years}y: ${p.total_program_usd.toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="pill pill--accent font-mono-num">${p.total_annual_usd.toLocaleString()}/yr</span>
                  <button
                    type="button"
                    onClick={() => admissionsApi.deleteFinancialPlan(p.id).then(() => setPlans((prev) => prev.filter((x) => x.id !== p.id)))}
                    className="btn-chunky btn-chunky--ghost btn-chunky--sm text-[var(--danger)]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </section>
        </div>
      )}
    </DashboardShell>
  );
}

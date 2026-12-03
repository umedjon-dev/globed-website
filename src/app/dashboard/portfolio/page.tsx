"use client";

import { Award, Check, Copy, ExternalLink, FileBadge, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { PageHeader, Switch } from "@/components/ui";
import { Select } from "@/components/ui/select";
import { useT } from "@/i18n";
import { ApiError, assessmentsApi } from "@/lib/api";
import type { PortfolioItemRow } from "@/types/api";

const CATEGORIES = ["PROJECT", "OLYMPIAD", "CERTIFICATE", "RESEARCH", "VOLUNTEERING", "SPORT", "RECOMMENDATION"];

export default function PortfolioPage() {
  const { t } = useT();
  const pf = t.portfolioPage;

  const [items, setItems] = useState<PortfolioItemRow[]>([]);
  const [headline, setHeadline] = useState("");
  const [summary, setSummary] = useState("");
  const [publicSlug, setPublicSlug] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [cvMarkdown, setCvMarkdown] = useState("");
  const [copiedCv, setCopiedCv] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [cat, setCat] = useState("PROJECT");
  const [title, setTitle] = useState("");
  const [org, setOrg] = useState("");
  const [role, setRole] = useState("");
  const [impact, setImpact] = useState("");

  useEffect(() => {
    Promise.all([assessmentsApi.portfolio(), assessmentsApi.portfolioCv()])
      .then(([res, cv]) => {
        setItems(res.items);
        setHeadline(res.settings.headline || "");
        setSummary(res.settings.summary || "");
        setPublicSlug(res.settings.public_slug || "");
        setIsPublic(Boolean(res.settings.is_public));
        setCvMarkdown(cv.markdown_cv);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : t.common.errorGeneric));
  }, [t.common.errorGeneric]);

  const refreshCv = async () => {
    const cv = await assessmentsApi.portfolioCv();
    setCvMarkdown(cv.markdown_cv);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      const created = await assessmentsApi.addPortfolioItem({
        category: cat,
        title: title.trim(),
        organization: org.trim(),
        role: role.trim(),
        impact_metric: impact.trim(),
        highlight: true,
      });
      setItems((prev) => [created, ...prev]);
      setTitle("");
      setOrg("");
      setRole("");
      setImpact("");
      await refreshCv();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
    }
  };

  const handleTogglePublic = async (checked: boolean) => {
    setIsPublic(checked);
    try {
      const upd = await assessmentsApi.updatePortfolioSettings({ is_public: checked, headline, summary, public_slug: publicSlug });
      setPublicSlug(upd.public_slug || publicSlug);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
    }
  };

  const handleCopyCv = async () => {
    try {
      await navigator.clipboard.writeText(cvMarkdown);
      setCopiedCv(true);
      setTimeout(() => setCopiedCv(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <DashboardShell>
      <PageHeader
        icon={FileBadge}
        title={pf.title}
        subtitle={pf.subtitle}
        actions={
          <button type="button" onClick={handleCopyCv} className="btn-chunky btn-chunky--primary btn-chunky--sm">
            {copiedCv ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {pf.copyCv}
          </button>
        }
      />

      {error && <div className="banner banner--error t-small">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-5 items-start">
        <div className="grid gap-4">
          <section className="card card-pad grid gap-3">
            <div className="between flex-wrap gap-2">
              <span className="font-semibold text-[14px]">{pf.makePublic}</span>
              <Switch checked={isPublic} onChange={handleTogglePublic} label={pf.makePublic} />
            </div>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="CS Applicant · Math Olympiad Medalist"
              className="input"
            />
            <div className="flex items-center justify-between gap-2 text-[12px] font-mono-num text-[var(--text-muted)]">
              <span>{pf.publicLink}: /api/assessments/portfolio/public/{publicSlug}/</span>
              <button
                type="button"
                onClick={() => assessmentsApi.updatePortfolioSettings({ headline, summary, public_slug: publicSlug, is_public: isPublic }).then(refreshCv)}
                className="btn-chunky btn-chunky--secondary btn-chunky--sm"
              >
                {t.common.save}
              </button>
            </div>
          </section>

          <form onSubmit={handleAdd} className="card card-pad grid gap-3">
            <h2 className="t-h4">{pf.addEntry}</h2>
            <Select<string>
              value={cat}
              onChange={setCat}
              options={CATEGORIES.map((c) => ({ value: c, label: c }))}
            />
            <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title (e.g. Republican Olympiad Gold)" className="input" />
            <div className="grid grid-cols-2 gap-2.5">
              <input type="text" value={org} onChange={(e) => setOrg(e.target.value)} placeholder="Organization" className="input" />
              <input type="text" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Role / Rank" className="input" />
            </div>
            <input type="text" value={impact} onChange={(e) => setImpact(e.target.value)} placeholder="Measurable impact (e.g. Top 1%, 300+ users)" className="input" />
            <button type="submit" className="btn-chunky btn-chunky--primary">
              <Plus className="w-4 h-4" /> {pf.addEntry}
            </button>
          </form>

          <div className="grid gap-2.5">
            {items.map((it) => (
              <div key={it.id} className="card card-pad flex items-start justify-between gap-3">
                <div>
                  <span className="pill pill--sm pill--accent mb-1">{it.category}</span>
                  <div className="font-semibold text-[14.5px] flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-[var(--accent-text)]" />
                    {it.title}
                  </div>
                  <div className="text-[12.5px] sec2">
                    {[it.role, it.organization, it.impact_metric].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => assessmentsApi.deletePortfolioItem(it.id).then(() => { setItems((p) => p.filter((x) => x.id !== it.id)); void refreshCv(); })}
                  className="btn-chunky btn-chunky--ghost btn-chunky--sm text-[var(--danger)]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <section className="card card-pad grid gap-3">
          <div className="between">
            <h2 className="t-h4">Academic CV Preview</h2>
            <ExternalLink className="w-4 h-4 text-[var(--text-muted)]" />
          </div>
          <pre className="p-4 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[12.5px] whitespace-pre-wrap font-mono overflow-x-auto">
            {cvMarkdown || "Add achievements to populate your Academic CV."}
          </pre>
        </section>
      </div>
    </DashboardShell>
  );
}

"use client";

import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { RequirePerm } from "@/components/admin/AdminShell";
import { EmptyState, ErrorState, Modal, Skeleton, Spinner, Switch, UniMark } from "@/components/ui";
import { ConfirmDialog, Pagination } from "@/components/ui/dialogs";
import { ImagePicker } from "@/components/ui/ImageUpload";
import { Select } from "@/components/ui/select";
import { useGamification } from "@/context/GamificationContext";
import { useT } from "@/i18n";
import { adminApi, ApiError, targetsApi, type UniversityPayload } from "@/lib/api";
import { errorText, useApi } from "@/lib/hooks";
import type { TargetCountry, University } from "@/types/api";

const PAGE_SIZE = 20;
const COUNTRIES: TargetCountry[] = ["USA", "CHINA", "UK", "EUROPE", "OTHER"];

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 200);
}

type Form = {
  name: string;
  slug: string;
  country: TargetCountry;
  city: string;
  world_ranking: string;
  tuition_usd: string;
  acceptance_rate: string;
  description: string;
  website_url: string;
  application_deadline: string;
  min_gpa: string;
  sat_min: string;
  act_min: string;
  ielts_min: string;
  toefl_min: string;
  hsk_level_min: string;
  common_app_required: boolean;
  csc_eligible: boolean;
};

const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
function toForm(u?: University): Form {
  return {
    name: u?.name ?? "",
    slug: u?.slug ?? "",
    country: u?.country ?? "USA",
    city: u?.city ?? "",
    world_ranking: s(u?.world_ranking),
    tuition_usd: s(u?.tuition_usd),
    acceptance_rate: s(u?.acceptance_rate),
    description: u?.description ?? "",
    website_url: u?.website_url ?? "",
    application_deadline: u?.application_deadline ?? "",
    min_gpa: s(u?.min_gpa),
    sat_min: s(u?.sat_min),
    act_min: s(u?.act_min),
    ielts_min: s(u?.ielts_min),
    toefl_min: s(u?.toefl_min),
    hsk_level_min: s(u?.hsk_level_min),
    common_app_required: u?.common_app_required ?? false,
    csc_eligible: u?.csc_eligible ?? false,
  };
}
const num = (v: string) => (v.trim() === "" ? null : Number(v));
function toPayload(f: Form): UniversityPayload {
  return {
    name: f.name.trim(),
    slug: f.slug.trim() || slugify(f.name),
    country: f.country,
    city: f.city.trim(),
    world_ranking: num(f.world_ranking),
    tuition_usd: Number(f.tuition_usd || 0),
    acceptance_rate: f.acceptance_rate.trim() === "" ? null : f.acceptance_rate.trim(),
    description: f.description.trim(),
    website_url: f.website_url.trim(),
    application_deadline: (f.application_deadline || null) as string,
    min_gpa: f.min_gpa.trim() === "" ? null : f.min_gpa.trim(),
    sat_min: num(f.sat_min),
    act_min: num(f.act_min),
    ielts_min: f.ielts_min.trim() === "" ? null : f.ielts_min.trim(),
    toefl_min: num(f.toefl_min),
    hsk_level_min: num(f.hsk_level_min),
    common_app_required: f.common_app_required,
    csc_eligible: f.csc_eligible,
  };
}

function UniversityModal({
  initial,
  onClose,
  onSaved,
}: {
  initial: University | null;
  onClose: () => void;
  onSaved: (u: University, created: boolean) => void;
}) {
  const { t } = useT();
  const a = t.adm.unis;
  const fl = a.form;
  const { toast } = useGamification();
  const [uni, setUni] = useState<University | null>(initial);
  const [form, setForm] = useState<Form>(() => toForm(initial ?? undefined));
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((x) => ({ ...x, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.city.trim() || !form.description.trim() || form.tuition_usd === "") {
      setErrors({ form: a.required });
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      const saved = uni ? await adminApi.updateUniversity(uni.id, toPayload(form)) : await adminApi.createUniversity(toPayload(form));
      toast("success", uni ? a.saved : a.created);
      onSaved(saved, !uni);
      setUni(saved);
      setForm(toForm(saved));
    } catch (err) {
      if (err instanceof ApiError && err.data && typeof err.data === "object") {
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(err.data as Record<string, unknown>)) out[k] = Array.isArray(v) ? String(v[0]) : String(v);
        setErrors(out);
      }
      toast("error", errorText(err, t.common.errorGeneric));
    } finally {
      setBusy(false);
    }
  };

  const field = (k: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="field min-w-0">
      <span className="field-label">{label}</span>
      <input
        className={`input ${errors[k] ? "is-error" : ""}`}
        value={form[k] as string}
        onChange={(e) => set(k, e.target.value as never)}
        {...props}
      />
      {errors[k] && <span className="field-error">{errors[k]}</span>}
    </label>
  );

  return (
    <Modal open onClose={() => !busy && onClose()} label={uni ? a.editTitle : a.newTitle} className="modal--lg">
      <form className="grid gap-4" onSubmit={submit} noValidate>
        <div className="modal__head !mb-0">
          <h2 className="t-h3">{uni ? a.editTitle : a.newTitle}</h2>
        </div>
        {uni && (
          <div className="flex items-center gap-4 flex-wrap">
            <UniMark name={uni.name} logo={uni.logo_url} flag={uni.flag} size="lg" />
            <ImagePicker
              kind="logo"
              onUpload={async (blob, name) => {
                try {
                  const u = await adminApi.uploadUniversityLogo(uni.id, blob, name);
                  setUni(u);
                  onSaved(u, false);
                  toast("success", a.logoUploaded);
                } catch (err) {
                  toast("error", errorText(err, t.common.errorGeneric));
                  throw err;
                }
              }}
            >
              {(open) => (
                <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--sm" onClick={open}>
                  {fl.logo}
                </button>
              )}
            </ImagePicker>
            {uni.logo_url && (
              <button
                type="button"
                className="btn-chunky btn-chunky--ghost btn-chunky--sm"
                onClick={async () => {
                  try {
                    const u = await adminApi.deleteUniversityLogo(uni.id);
                    setUni(u);
                    onSaved(u, false);
                    toast("success", a.logoRemoved);
                  } catch (err) {
                    toast("error", errorText(err, t.common.errorGeneric));
                  }
                }}
              >
                {t.ui.upload.remove}
              </button>
            )}
          </div>
        )}
        <div className="form-grid">
          {field("name", `${fl.name} *`, { required: true, maxLength: 200, onBlur: () => !form.slug && set("slug", slugify(form.name)) })}
          <label className="field min-w-0">
            <span className="field-label">{fl.slug}</span>
            <input className={`input ${errors.slug ? "is-error" : ""}`} value={form.slug} onChange={(e) => set("slug", slugify(e.target.value))} />
            {errors.slug ? <span className="field-error">{errors.slug}</span> : <span className="field-hint">{fl.slugHint}</span>}
          </label>
          <div className="field min-w-0">
            <span className="field-label" id="uni-country">{fl.country}</span>
            <Select<TargetCountry>
              aria-labelledby="uni-country"
              value={form.country}
              onChange={(v) => set("country", v)}
              options={COUNTRIES.map((c) => ({ value: c, label: a.countries[c] }))}
            />
          </div>
          {field("city", `${fl.city} *`, { required: true, maxLength: 120 })}
          {field("world_ranking", fl.ranking, { type: "number", min: 1, inputMode: "numeric" })}
          {field("tuition_usd", `${fl.tuition} *`, { type: "number", min: 0, inputMode: "numeric" })}
          {field("acceptance_rate", fl.rate, { type: "number", min: 0, max: 100, step: 0.01 })}
          {field("application_deadline", fl.deadline, { type: "date" })}
          {field("website_url", fl.website, { type: "url", placeholder: "https://" })}
          {field("min_gpa", fl.minGpa, { type: "number", min: 0, max: 5, step: 0.01 })}
          {field("sat_min", fl.sat, { type: "number", min: 400, max: 1600 })}
          {field("act_min", fl.act, { type: "number", min: 1, max: 36 })}
          {field("ielts_min", fl.ielts, { type: "number", min: 0, max: 9, step: 0.5 })}
          {field("toefl_min", fl.toefl, { type: "number", min: 0, max: 120 })}
          {field("hsk_level_min", fl.hsk, { type: "number", min: 1, max: 9 })}
        </div>
        <label className="field">
          <span className="field-label">{fl.description} *</span>
          <textarea
            className={`textarea ${errors.description ? "is-error" : ""}`}
            rows={3}
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
          />
          {errors.description && <span className="field-error">{errors.description}</span>}
        </label>
        <div className="flex gap-6 flex-wrap">
          <span className="flex items-center gap-3">
            <Switch checked={form.common_app_required} onChange={(v) => set("common_app_required", v)} label={fl.commonApp} />
            <span className="t-small">{fl.commonApp}</span>
          </span>
          <span className="flex items-center gap-3">
            <Switch checked={form.csc_eligible} onChange={(v) => set("csc_eligible", v)} label={fl.csc} />
            <span className="t-small">{fl.csc}</span>
          </span>
        </div>
        {errors.form && (
          <div className="banner banner--error t-small" role="alert">
            {errors.form}
          </div>
        )}
        <div className="modal__foot !mt-0">
          <button type="button" className="btn-chunky btn-chunky--ghost" onClick={onClose} disabled={busy}>
            {t.common.close}
          </button>
          <button type="submit" className="btn-chunky btn-chunky--primary" disabled={busy}>
            {busy && <Spinner />}
            {t.common.save}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Universities() {
  const { t, f, formatDate } = useT();
  const a = t.adm.unis;
  const { toast } = useGamification();
  const list = useApi(() => targetsApi.catalogue(), "admin-unis");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<University | null | "new">(null);
  const [deleting, setDeleting] = useState<University | null>(null);

  const filtered = useMemo(() => {
    const n = q.trim().toLowerCase();
    const all = [...(list.data ?? [])].sort((x, y) => x.name.localeCompare(y.name));
    return n ? all.filter((u) => `${u.name} ${u.city} ${u.country}`.toLowerCase().includes(n)) : all;
  }, [list.data, q]);
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const upsert = (u: University) =>
    list.mutate((d) => (d ? (d.some((x) => x.id === u.id) ? d.map((x) => (x.id === u.id ? u : x)) : [u, ...d]) : d));

  return (
    <section className="card min-w-0 overflow-hidden">
      <div className="table-toolbar">
        <div className="combobox flex-1 min-w-[200px] !max-w-[360px]">
          <Search aria-hidden="true" />
          <input
            className="combobox__input"
            type="search"
            value={q}
            placeholder={a.search}
            aria-label={a.search}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <span className="flex-1" />
        <button type="button" className="btn-chunky btn-chunky--primary btn-chunky--sm" onClick={() => setEditing("new")}>
          <Plus /> {a.add}
        </button>
      </div>
      {list.error && !list.data ? (
        <ErrorState message={errorText(list.error, t.common.errorGeneric)} onRetry={list.reload} />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>{a.colName}</th>
                <th>{a.colCountry}</th>
                <th className="num">{a.colRanking}</th>
                <th className="num">{a.colRate}</th>
                <th>{a.colDeadline}</th>
                <th className="table__actions" />
              </tr>
            </thead>
            <tbody>
              {!list.data &&
                [0, 1, 2, 3].map((i) => (
                  <tr key={i}>
                    <td colSpan={6}>
                      <Skeleton text />
                    </td>
                  </tr>
                ))}
              {rows.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="table__user">
                      <UniMark name={u.name} logo={u.logo_url} />
                      <div className="min-w-0">
                        <span className="block font-semibold truncate-1 max-w-[280px]">{u.name}</span>
                        <span className="t-caption block truncate-1 max-w-[280px]">{u.city}</span>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap">
                    {u.flag} {(a.countries as Record<string, string>)[u.country] ?? u.country}
                  </td>
                  <td className="num">{u.world_ranking ? `#${u.world_ranking}` : "—"}</td>
                  <td className="num">{u.acceptance_rate !== null && u.acceptance_rate !== "" ? `${Number(u.acceptance_rate)}%` : "—"}</td>
                  <td className="mono text-[12.5px] whitespace-nowrap">{u.application_deadline ? formatDate(u.application_deadline) : "—"}</td>
                  <td className="table__actions">
                    <div className="inline-flex gap-1">
                      <button
                        type="button"
                        className="btn-chunky btn-chunky--ghost btn-chunky--icon btn-chunky--sm"
                        aria-label={`${t.common.edit}: ${u.name}`}
                        onClick={() => setEditing(u)}
                      >
                        <Pencil />
                      </button>
                      <button
                        type="button"
                        className="btn-chunky btn-chunky--ghost btn-chunky--icon btn-chunky--sm text-[var(--danger-text)]"
                        aria-label={`${t.common.delete}: ${u.name}`}
                        onClick={() => setDeleting(u)}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.data && filtered.length === 0 && <EmptyState title={a.empty} />}
        </div>
      )}
      <Pagination page={page} pageSize={PAGE_SIZE} count={filtered.length} onPage={setPage} />
      {editing && (
        <UniversityModal
          initial={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(u) => upsert(u)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          open
          danger
          title={f(a.confirmDelete, { name: deleting.name })}
          confirmLabel={t.common.delete}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            try {
              await adminApi.deleteUniversity(deleting.id);
              list.mutate((d) => d?.filter((x) => x.id !== deleting.id));
              toast("success", a.deleted);
              setDeleting(null);
            } catch (err) {
              toast("error", errorText(err, t.common.errorGeneric));
              throw err;
            }
          }}
        />
      )}
    </section>
  );
}

export default function AdminUniversitiesPage() {
  return (
    <RequirePerm perm="universities.manage">
      <Universities />
    </RequirePerm>
  );
}

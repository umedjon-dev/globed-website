"use client";

import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileCheck2,
  FileUp,
  Pencil,
  Plus,
  RotateCcw,
  ScanLine,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { ProgressBar } from "@/components/ProgressBar";
import { NumberTicker } from "@/components/magicui/NumberTicker";
import { PageHeader } from "@/components/ui";
import { ApiError, documentsApi } from "@/lib/api";
import type {
  AdmissionDocument,
  DocumentCategory,
  DocumentPriority,
  DocumentStatus,
} from "@/types/api";
import { DICTS, getStoredLocale, useT } from "@/i18n";
import { Select } from "@/components/ui/select";

const CATEGORY_KEYS: (DocumentCategory | "ALL")[] = ["ALL", "ACADEMIC", "LANGUAGE", "ESSAY", "FINANCIAL", "VISA"];

/** Current-locale strings for async handlers. */
const msg = () => DICTS[getStoredLocale()].docs;

const NEXT_STATUS: Record<DocumentStatus, DocumentStatus> = {
  NOT_STARTED: "IN_PROGRESS",
  IN_PROGRESS: "READY",
  READY: "SUBMITTED",
  SUBMITTED: "NOT_STARTED",
};

const PRIORITY_CLS: Record<DocumentPriority, string> = {
  HIGH: "pill pill--sm pill--danger",
  MEDIUM: "pill pill--sm pill--xp",
  LOW: "pill pill--sm",
};

export default function DocumentsPage() {
  const { t } = useT();
  const dc = t.docs;
  const CATEGORY_LABELS: Record<DocumentCategory | "ALL", string> = {
    ALL: dc.all,
    ACADEMIC: dc.academic,
    LANGUAGE: dc.language,
    ESSAY: dc.essay,
    FINANCIAL: dc.financial,
    VISA: dc.visa,
  };
  const STATUS_LABELS: Record<DocumentStatus, string> = {
    NOT_STARTED: dc.notStarted,
    IN_PROGRESS: dc.inProgress,
    READY: dc.ready,
    SUBMITTED: dc.submitted,
  };
  const PRIORITY_BADGE: Record<DocumentPriority, { label: string; cls: string }> = {
    HIGH: { label: dc.high, cls: PRIORITY_CLS.HIGH },
    MEDIUM: { label: dc.medium, cls: PRIORITY_CLS.MEDIUM },
    LOW: { label: dc.low, cls: PRIORITY_CLS.LOW },
  };
  const [docs, setDocs] = useState<AdmissionDocument[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<DocumentCategory | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<DocumentStatus | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedSummary, setCopiedSummary] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDue, setEditDue] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editPriority, setEditPriority] = useState<DocumentPriority>("MEDIUM");
  const [savingEdit, setSavingEdit] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [resetting, setResetting] = useState(false);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<DocumentCategory>("ACADEMIC");
  const [newPriority, setNewPriority] = useState<DocumentPriority>("MEDIUM");
  const [newDue, setNewDue] = useState("");
  const [creating, setCreating] = useState(false);

  const [vaultDocId, setVaultDocId] = useState<number | null>(null);
  const [scanHint, setScanHint] = useState("");
  const [scanBusy, setScanBusy] = useState(false);
  const [scanResult, setScanResult] = useState<{
    docId: number;
    extracted_fields: Record<string, unknown>;
    warnings: string[];
  } | null>(null);
  const [vaultNotice, setVaultNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    documentsApi
      .list()
      .then((list) => {
        if (!active) return;
        setDocs(list);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : msg().errLoad);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCycleStatus = async (doc: AdmissionDocument) => {
    const nextStatus = NEXT_STATUS[doc.status];
    setUpdatingId(doc.id);
    try {
      const updated = await documentsApi.update(doc.id, { status: nextStatus });
      setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errStatus);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const created = await documentsApi.create({
        title: newTitle.trim(),
        category: newCategory,
        priority: newPriority,
        due_label: newDue.trim(),
      });
      setDocs((prev) => [created, ...prev]);
      setNewTitle("");
      setNewDue("");
      setShowAddForm(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errAdd);
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await documentsApi.remove(id);
      setDocs((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errDelete);
    }
  };

  const handleUploadVersion = async (docId: number, file: File) => {
    setScanBusy(true);
    setError(null);
    setVaultNotice(null);
    try {
      const res = await documentsApi.uploadVersion(docId, file, scanHint.trim());
      setScanResult({
        docId,
        extracted_fields: res.scan?.extracted_fields || {},
        warnings: res.scan?.warnings || [],
      });
      const updatedDocs = await documentsApi.list();
      setDocs(updatedDocs);
      setVaultNotice(`Uploaded v${res.version.version_number} (${res.version.original_filename})`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errStatus);
    } finally {
      setScanBusy(false);
    }
  };

  const handleTextScan = async (docId: number) => {
    if (!scanHint.trim()) return;
    setScanBusy(true);
    setError(null);
    setVaultNotice(null);
    try {
      const res = await documentsApi.scanDocument(docId, scanHint.trim());
      setScanResult({
        docId,
        extracted_fields: res.scan?.extracted_fields || {},
        warnings: res.scan?.warnings || [],
      });
      const updatedDocs = await documentsApi.list();
      setDocs(updatedDocs);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errStatus);
    } finally {
      setScanBusy(false);
    }
  };

  const handleApplyScan = async (docId: number, fields: Record<string, unknown>) => {
    setScanBusy(true);
    setError(null);
    try {
      await documentsApi.applyScanToProfile(docId, fields);
      setVaultNotice("Extracted fields verified and synced to your Applicant Profile!");
      setScanResult(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errStatus);
    } finally {
      setScanBusy(false);
    }
  };

  const handleResetTemplate = async () => {
    setResetting(true);
    setError(null);
    try {
      const list = await documentsApi.resetTemplate();
      setDocs(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errTemplate);
    } finally {
      setResetting(false);
    }
  };

  const startEditDoc = (doc: AdmissionDocument) => {
    setEditingId(doc.id);
    setEditDue(doc.due_label || "");
    setEditNotes(doc.notes || "");
    setEditPriority(doc.priority);
  };

  const handleSaveEdit = async (docId: number) => {
    setSavingEdit(true);
    setError(null);
    try {
      const updated = await documentsApi.update(docId, {
        due_label: editDue.trim(),
        notes: editNotes.trim(),
        priority: editPriority,
      });
      setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setEditingId(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errStatus);
    } finally {
      setSavingEdit(false);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const filteredDocs = docs.filter((d) => {
    if (categoryFilter !== "ALL" && d.category !== categoryFilter) return false;
    if (statusFilter !== "ALL" && d.status !== statusFilter) return false;
    if (q && !d.title.toLowerCase().includes(q) && !(d.notes || "").toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const handleCopyChecklist = async () => {
    const lines = filteredDocs.map((d) => {
      const mark = d.status === "READY" || d.status === "SUBMITTED" ? "[x]" : d.status === "IN_PROGRESS" ? "[~]" : "[ ]";
      const due = d.due_label ? ` (${d.due_label})` : "";
      const note = d.notes ? ` — ${d.notes}` : "";
      return `${mark} ${d.title}${due} — ${STATUS_LABELS[d.status]}${note}`;
    });
    const text = `${dc.title}\n${"=".repeat(24)}\n${lines.join("\n")}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Ignore clipboard errors in restricted contexts
    }
  };

  const readyCount = docs.filter(
    (d) => d.status === "READY" || d.status === "SUBMITTED"
  ).length;
  const inProgressCount = docs.filter((d) => d.status === "IN_PROGRESS").length;
  const percent = docs.length > 0 ? Math.round((readyCount / docs.length) * 100) : 0;

  return (
    <DashboardShell>
      <PageHeader
        icon={FileCheck2}
        title={dc.title}
        subtitle={dc.subtitle}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleCopyChecklist}
              disabled={filteredDocs.length === 0}
              className="btn-chunky btn-chunky--secondary btn-chunky--sm"
            >
              {copiedSummary ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedSummary ? dc.copied : dc.copyChecklist}
            </button>
            <button
              type="button"
              onClick={handleResetTemplate}
              disabled={resetting}
              className="btn-chunky btn-chunky--secondary btn-chunky--sm"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {resetting ? dc.updating : dc.template}
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="btn-chunky btn-chunky--primary btn-chunky--sm"
            >
              <Plus className="w-4 h-4" />
              {dc.addItem}
            </button>
          </div>
        }
      />

      {/* Summary & Filters */}
      <section className="card card-pad">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
          <div className="p-3.5 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
            <div className="text-[11.5px] text-[var(--text-muted)] font-medium">{dc.readySubmitted}</div>
            <div className="font-mono-num text-[22px] font-semibold text-[var(--accent-text)]">
              <NumberTicker value={readyCount} /> / {docs.length}
            </div>
          </div>
          <div className="p-3.5 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
            <div className="text-[11.5px] text-[var(--text-muted)] font-medium">{dc.working}</div>
            <div className="font-mono-num text-[22px] font-semibold text-[var(--gold)]">
              <NumberTicker value={inProgressCount} />
            </div>
          </div>
          <div className="p-3.5 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
            <div className="text-[11.5px] text-[var(--text-muted)] font-medium">{dc.overall}</div>
            <div className="font-mono-num text-[22px] font-semibold text-[var(--accent-text)]">
              <NumberTicker value={percent} suffix="%" />
            </div>
          </div>
        </div>

        <ProgressBar value={percent} />

        {/* Category + Status Filters & Search */}
        <div className="flex flex-col gap-3 mt-5 pt-4 border-t border-[var(--border-subtle)]">
          <div className="flex flex-wrap gap-2">
            {CATEGORY_KEYS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`chip ${categoryFilter === cat ? "is-selected" : ""}`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2.5 flex-wrap">
            <div className="flex flex-wrap gap-1.5">
              {(["ALL", "NOT_STARTED", "IN_PROGRESS", "READY", "SUBMITTED"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-[8px] text-[12px] font-semibold border cursor-pointer transition-all ${
                    statusFilter === st
                      ? "bg-[var(--accent)] border-transparent text-white"
                      : "bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-input)]"
                  }`}
                >
                  {st === "ALL" ? dc.allStatuses : STATUS_LABELS[st]}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-[230px]">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={dc.searchPh}
                className="input !h-9 pl-8 text-[13px]"
              />
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="banner banner--error t-small" role="alert">
          <span>{error}</span>
        </div>
      )}

      {/* Add Custom Document Form */}
      {showAddForm && (
        <form onSubmit={handleCreate} className="card card-pad flex flex-col gap-4">
          <h2 className="t-h4">{dc.newDoc}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={dc.namePlaceholder}
              className="input md:col-span-2"
            />
            <div className="relative">
              <Select<DocumentCategory>
                aria-label={t.docsx.category}
                value={newCategory}
                onChange={setNewCategory}
                options={[
                  { value: "ACADEMIC", label: dc.academic },
                  { value: "LANGUAGE", label: dc.language },
                  { value: "ESSAY", label: dc.essay },
                  { value: "FINANCIAL", label: dc.financial },
                  { value: "VISA", label: dc.visa },
                ]}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="relative">
                <Select<DocumentPriority>
                  aria-label={t.docsx.priority}
                  value={newPriority}
                  onChange={setNewPriority}
                  options={[
                    { value: "HIGH", label: dc.high },
                    { value: "MEDIUM", label: dc.medium },
                    { value: "LOW", label: dc.low },
                  ]}
                />
              </div>
              <input
                type="text"
                value={newDue}
                onChange={(e) => setNewDue(e.target.value)}
                placeholder={dc.duePlaceholder}
                className="input"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="btn-chunky btn-chunky--secondary btn-chunky--sm"
            >
              {dc.cancel}
            </button>
            <button
              type="submit"
              disabled={creating}
              className="btn-chunky btn-chunky--primary btn-chunky--sm"
            >
              {creating ? dc.saving : dc.add}
            </button>
          </div>
        </form>
      )}

      {/* Documents List */}
      {loading ? (
        <div className="card p-10 text-center font-semibold text-[var(--text-secondary)]">
          {dc.loading}
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="card p-10 text-center text-[var(--text-secondary)]">
          {dc.empty}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredDocs.map((doc) => {
            const isDone = doc.status === "READY" || doc.status === "SUBMITTED";
            const prio = PRIORITY_BADGE[doc.priority] || PRIORITY_BADGE.MEDIUM;
            return (
              <div
                key={doc.id}
                className={`card card-pad !py-4 flex items-start justify-between gap-4 flex-wrap transition-all ${
                  isDone ? "!border-[var(--accent)]/40" : ""
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <button
                    type="button"
                    disabled={updatingId === doc.id}
                    onClick={() => handleCycleStatus(doc)}
                    className={`w-7 h-7 rounded-[9px] border grid place-items-center shrink-0 mt-0.5 cursor-pointer transition-all ${
                      isDone
                        ? "bg-[var(--accent)] border-transparent text-white"
                        : doc.status === "IN_PROGRESS"
                        ? "bg-[var(--gold-soft)] border-[var(--gold)] text-[var(--gold)]"
                        : "bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)] text-transparent"
                    }`}
                    title={dc.clickToChange}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center flex-wrap gap-2 mb-1">
                      <span className="pill pill--sm">
                        {CATEGORY_LABELS[doc.category]}
                      </span>
                      <span className={prio.cls}>
                        {prio.label}
                      </span>
                      {doc.due_label && (
                        <span className="inline-flex items-center gap-1 font-mono-num text-[11px] text-[var(--text-muted)]">
                          <Clock className="w-3 h-3" />
                          {doc.due_label}
                        </span>
                      )}
                    </div>

                    <h3
                      className={`font-display font-bold text-[15.5px] ${
                        isDone ? "line-through text-[var(--text-muted)]" : "text-[var(--text-primary)]"
                      }`}
                    >
                      {doc.title}
                    </h3>
                    {doc.notes && editingId !== doc.id && (
                      <p className="text-[13px] text-[var(--text-secondary)] mt-1">{doc.notes}</p>
                    )}

                    {doc.versions && doc.versions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {doc.versions.map((v) => (
                          <span key={v.id} className="pill pill--sm">
                            v{v.version_number} • {v.original_filename}
                          </span>
                        ))}
                      </div>
                    )}

                    {vaultDocId === doc.id && (
                      <div className="mt-3 p-3.5 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] grid gap-3">
                        <div className="t-eyebrow flex items-center gap-1.5 text-[var(--accent-text)]">
                          <ScanLine className="w-3.5 h-3.5" />
                          Document Vault & AI Scanner
                        </div>
                        {vaultNotice && <div className="banner banner--info text-[12.5px]">{vaultNotice}</div>}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <label className="btn-chunky btn-chunky--secondary btn-chunky--sm cursor-pointer justify-center">
                            <FileUp className="w-3.5 h-3.5" />
                            <span>{scanBusy ? "..." : "Upload File (PDF / Image)"}</span>
                            <input
                              type="file"
                              accept=".pdf,.png,.jpg,.jpeg,.txt"
                              className="sr-only"
                              disabled={scanBusy}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) void handleUploadVersion(doc.id, file);
                              }}
                            />
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={scanHint}
                              onChange={(e) => setScanHint(e.target.value)}
                              placeholder="Or paste text (e.g. GPA: 3.9, IELTS: 7.5)"
                              className="input !h-9 text-[12.5px] flex-1 min-w-0"
                            />
                            <button
                              type="button"
                              disabled={scanBusy || !scanHint.trim()}
                              onClick={() => handleTextScan(doc.id)}
                              className="btn-chunky btn-chunky--primary btn-chunky--sm shrink-0"
                            >
                              Scan
                            </button>
                          </div>
                        </div>

                        {scanResult && scanResult.docId === doc.id && (
                          <div className="p-3 rounded-[10px] border border-[var(--accent)]/30 bg-[var(--accent-soft)] grid gap-2 text-[12.5px]">
                            {scanResult.warnings.length > 0 && (
                              <div className="text-[var(--danger-text)] font-medium">
                                {scanResult.warnings.join(" • ")}
                              </div>
                            )}
                            {Object.keys(scanResult.extracted_fields).length > 0 ? (
                              <div className="flex items-center justify-between gap-3 flex-wrap">
                                <span>
                                  Detected:{" "}
                                  <strong>
                                    {Object.entries(scanResult.extracted_fields)
                                      .map(([k, v]) => `${k}: ${String(v)}`)
                                      .join(", ")}
                                  </strong>
                                </span>
                                <button
                                  type="button"
                                  disabled={scanBusy}
                                  onClick={() => handleApplyScan(doc.id, scanResult.extracted_fields)}
                                  className="btn-chunky btn-chunky--primary btn-chunky--sm"
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                  Confirm & Apply to Profile
                                </button>
                              </div>
                            ) : (
                              <span>No numeric scores/dates detected — upload or paste transcript/certificate text.</span>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {editingId === doc.id && (
                      <div className="mt-3 p-3.5 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] grid gap-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={editDue}
                            onChange={(e) => setEditDue(e.target.value)}
                            placeholder={dc.duePlaceholder}
                            className="input !h-9 text-[13px]"
                          />
                          <Select<DocumentPriority>
                            aria-label={t.docsx.priority}
                            value={editPriority}
                            onChange={setEditPriority}
                            options={[
                              { value: "HIGH", label: dc.high },
                              { value: "MEDIUM", label: dc.medium },
                              { value: "LOW", label: dc.low },
                            ]}
                          />
                        </div>
                        <input
                          type="text"
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          placeholder={dc.notesPh}
                          className="input !h-9 text-[13px]"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="btn-chunky btn-chunky--secondary btn-chunky--sm"
                          >
                            <X className="w-3.5 h-3.5" />
                            {dc.cancel}
                          </button>
                          <button
                            type="button"
                            disabled={savingEdit}
                            onClick={() => handleSaveEdit(doc.id)}
                            className="btn-chunky btn-chunky--primary btn-chunky--sm"
                          >
                            {savingEdit ? dc.saving : dc.saveChanges}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={updatingId === doc.id}
                    onClick={() => handleCycleStatus(doc)}
                    className={`btn-chunky btn-chunky--sm ${
                      isDone
                        ? "btn-chunky--primary"
                        : doc.status === "IN_PROGRESS"
                        ? "!bg-[var(--gold-soft)] !text-[var(--gold)] !border-[var(--gold)]/35"
                        : "btn-chunky--secondary"
                    }`}
                  >
                    {updatingId === doc.id ? "..." : STATUS_LABELS[doc.status]}
                  </button>

                  <button
                    type="button"
                    onClick={() => setVaultDocId((cur) => (cur === doc.id ? null : doc.id))}
                    className={`p-2 rounded-[10px] hover:bg-[var(--bg-surface-elevated)] cursor-pointer transition-colors ${
                      vaultDocId === doc.id ? "text-[var(--accent-text)] bg-[var(--accent-soft)]" : "text-[var(--text-secondary)]"
                    }`}
                    title="Vault & AI Scan"
                  >
                    <ScanLine className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => (editingId === doc.id ? setEditingId(null) : startEditDoc(doc))}
                    className="p-2 rounded-[10px] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] cursor-pointer transition-colors"
                    title={dc.editDoc}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(doc.id)}
                    className="p-2 rounded-[10px] hover:bg-[var(--danger-soft)] text-[var(--danger)] cursor-pointer transition-colors"
                    title={dc.remove}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </DashboardShell>
  );
}

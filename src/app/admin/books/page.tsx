"use client";

import { BookOpen, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { RequirePerm } from "@/components/admin/AdminShell";
import { EmptyState, ErrorState, Modal, Segmented, Skeleton, Spinner, Switch } from "@/components/ui";
import { ConfirmDialog, Pagination } from "@/components/ui/dialogs";
import { ImagePicker } from "@/components/ui/ImageUpload";
import { Select } from "@/components/ui/select";
import { useGamification } from "@/context/GamificationContext";
import { useT } from "@/i18n";
import { adminApi, ApiError, libraryApi, type BookPayload } from "@/lib/api";
import { errorText, useApi, localizeLibraryMeta } from "@/lib/hooks";
import type { Book, LibraryMeta } from "@/types/api";

const PAGE_SIZE = 20;

type Form = {
  title: string;
  author: string;
  description: string;
  subject: string;
  level: string;
  language: string;
  resource_type: string;
  pages: string;
  external_url: string;
  is_premium: boolean;
  is_published: boolean;
};

function toForm(b?: Book | null): Form {
  return {
    title: b?.title ?? "",
    author: b?.author ?? "",
    description: b?.description ?? "",
    subject: b?.subject ?? "other",
    level: b?.level ?? "intermediate",
    language: b?.language ?? "en",
    resource_type: b?.resource_type ?? "book",
    pages: b?.pages ? String(b.pages) : "",
    external_url: b?.external_url ?? "",
    is_premium: b?.is_premium ?? false,
    is_published: b?.is_published ?? false,
  };
}

function Cover({ book, className }: { book: Pick<Book, "title" | "cover_url">; className?: string }) {
  return (
    <span
      className={`grid place-items-center overflow-hidden rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-inverse)] text-[var(--text-inverse)] shrink-0 ${className ?? "w-9 h-12"}`}
      aria-hidden="true"
    >
      {book.cover_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={book.cover_url} alt="" className="w-full h-full object-cover" />
      ) : (
        <BookOpen className="w-4 h-4" />
      )}
    </span>
  );
}

function BookModal({
  initial,
  meta,
  onClose,
  onSaved,
}: {
  initial: Book | null;
  meta: LibraryMeta | undefined;
  onClose: () => void;
  onSaved: (b: Book) => void;
}) {
  const { t } = useT();
  const a = t.adm.books;
  const fl = a.form;
  const { toast } = useGamification();
  const [book, setBook] = useState<Book | null>(initial);
  const [form, setForm] = useState<Form>(() => toForm(initial));
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((x) => ({ ...x, [k]: v }));
  const opts = (list?: { value: string; label: string }[]) => (list ?? []).map((o) => ({ value: o.value, label: o.label }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setErrors({ title: t.adm.unis.required });
      return;
    }
    setBusy(true);
    setErrors({});
    const payload: BookPayload = {
      title: form.title.trim(),
      author: form.author.trim(),
      description: form.description.trim(),
      subject: form.subject as Book["subject"],
      level: form.level as Book["level"],
      language: form.language as Book["language"],
      resource_type: form.resource_type as Book["resource_type"],
      pages: form.pages ? Number(form.pages) : null,
      external_url: form.external_url.trim(),
      is_premium: form.is_premium,
      is_published: form.is_published,
    };
    try {
      const saved = book ? await adminApi.updateBook(book.id, payload) : await adminApi.createBook(payload);
      toast("success", book ? a.saved : a.created);
      setBook(saved);
      onSaved(saved);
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

  const sel = (k: "subject" | "level" | "language" | "resource_type", label: string, list?: { value: string; label: string }[]) => (
    <div className="field min-w-0">
      <span className="field-label" id={`bk-${k}`}>
        {label}
      </span>
      <Select<string> aria-labelledby={`bk-${k}`} value={form[k]} onChange={(v) => set(k, v)} options={opts(list)} loading={!meta} />
    </div>
  );

  return (
    <Modal open onClose={() => !busy && onClose()} label={book ? a.editTitle : a.newTitle} className="modal--lg">
      <form className="grid gap-4" onSubmit={submit} noValidate>
        <div className="modal__head !mb-0">
          <h2 className="t-h3">{book ? a.editTitle : a.newTitle}</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-[150px_minmax(0,1fr)] items-start">
          <div className="grid gap-2 justify-items-start">
            <Cover book={book ?? { title: form.title, cover_url: "" }} className="w-[120px] h-[160px]" />
            {book ? (
              <div className="flex gap-1 flex-wrap">
                <ImagePicker
                  kind="cover"
                  onUpload={async (blob, name) => {
                    try {
                      const b = await adminApi.uploadBookCover(book.id, blob, name);
                      setBook(b);
                      onSaved(b);
                      toast("success", a.coverUploaded);
                    } catch (err) {
                      toast("error", errorText(err, t.common.errorGeneric));
                      throw err;
                    }
                  }}
                >
                  {(open) => (
                    <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--sm" onClick={open}>
                      {fl.cover}
                    </button>
                  )}
                </ImagePicker>
              </div>
            ) : (
              <span className="t-caption">{fl.cover}</span>
            )}
          </div>
          <div className="form-grid !grid-cols-1 sm:!grid-cols-2">
            <label className="field min-w-0 sm:col-span-2">
              <span className="field-label">{fl.title} *</span>
              <input className={`input ${errors.title ? "is-error" : ""}`} value={form.title} maxLength={255} onChange={(e) => set("title", e.target.value)} />
              {errors.title && <span className="field-error">{errors.title}</span>}
            </label>
            <label className="field min-w-0">
              <span className="field-label">{fl.author}</span>
              <input className="input" value={form.author} maxLength={255} onChange={(e) => set("author", e.target.value)} />
            </label>
            <label className="field min-w-0">
              <span className="field-label">{fl.pages}</span>
              <input className="input" type="number" min={1} value={form.pages} onChange={(e) => set("pages", e.target.value)} />
            </label>
            {sel("subject", fl.subject, meta?.subjects)}
            {sel("level", fl.level, meta?.levels)}
            {sel("language", fl.language, meta?.languages)}
            {sel("resource_type", fl.type, meta?.resource_types)}
            <label className="field min-w-0 sm:col-span-2">
              <span className="field-label">{fl.externalUrl}</span>
              <input
                className={`input ${errors.external_url ? "is-error" : ""}`}
                type="url"
                placeholder="https://"
                value={form.external_url}
                onChange={(e) => set("external_url", e.target.value)}
              />
              {errors.external_url && <span className="field-error">{errors.external_url}</span>}
            </label>
          </div>
        </div>
        <label className="field">
          <span className="field-label">{fl.description}</span>
          <textarea className="textarea" rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} />
        </label>
        <div className="flex gap-6 flex-wrap items-center">
          <div className="grid gap-1.5">
            <span className="field-label">{fl.access}</span>
            <Segmented<"free" | "pro">
              value={form.is_premium ? "pro" : "free"}
              onChange={(v) => set("is_premium", v === "pro")}
              label={fl.access}
              options={[
                { value: "free", label: a.everyone },
                { value: "pro", label: a.premium },
              ]}
            />
          </div>
          <span className="flex items-center gap-3">
            <Switch checked={form.is_published} onChange={(v) => set("is_published", v)} label={a.published} />
            <span className="t-small">{form.is_published ? a.published : a.draft}</span>
          </span>
        </div>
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

function Books() {
  const { t, f } = useT();
  const a = t.adm.books;
  const { toast } = useGamification();
  const meta = useApi(() => libraryApi.meta(), "library-meta");
  const metaL = localizeLibraryMeta(meta.data, t.libx);
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Book | null | "new">(null);
  const [deleting, setDeleting] = useState<Book | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);
  const list = useApi(() => adminApi.books({ search: q, page }), `admin-books-${q}-${page}`);
  const labelOf = (l: { value: string; label: string }[] | undefined, v: string) => l?.find((o) => o.value === v)?.label ?? v;

  const upsert = (b: Book) =>
    list.mutate((d) =>
      d
        ? d.results.some((x) => x.id === b.id)
          ? { ...d, results: d.results.map((x) => (x.id === b.id ? b : x)) }
          : { ...d, count: d.count + 1, results: [b, ...d.results] }
        : d
    );

  const togglePublish = async (b: Book) => {
    try {
      const saved = await adminApi.updateBook(b.id, { is_published: !b.is_published });
      upsert(saved);
      toast("success", a.saved);
    } catch (err) {
      toast("error", errorText(err, t.common.errorGeneric));
    }
  };

  return (
    <section className="card min-w-0 overflow-hidden">
      <div className="table-toolbar">
        <div className="combobox flex-1 min-w-[200px] !max-w-[360px]">
          <Search aria-hidden="true" />
          <input
            className="combobox__input"
            type="search"
            value={search}
            placeholder={a.search}
            aria-label={a.search}
            onChange={(e) => {
              setSearch(e.target.value);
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
                <th>{a.colTitle}</th>
                <th>{a.colSubject}</th>
                <th>{a.colLanguage}</th>
                <th>{a.colAccess}</th>
                <th>{a.colStatus}</th>
                <th className="table__actions" />
              </tr>
            </thead>
            <tbody>
              {!list.data &&
                [0, 1, 2].map((i) => (
                  <tr key={i}>
                    <td colSpan={6}>
                      <Skeleton text />
                    </td>
                  </tr>
                ))}
              {list.data?.results.map((b) => (
                <tr key={b.id}>
                  <td>
                    <div className="table__user">
                      <Cover book={b} />
                      <div className="min-w-0">
                        <span className="block font-semibold truncate-1 max-w-[280px]">{b.title}</span>
                        <span className="t-caption block truncate-1 max-w-[280px]">{b.author || "—"}</span>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap">{labelOf(metaL?.subjects, b.subject)}</td>
                  <td className="mono text-[12.5px] uppercase">{b.language}</td>
                  <td>{b.is_premium ? <span className="pro-badge">PRO</span> : <span className="t-caption">{a.everyone}</span>}</td>
                  <td>
                    <button type="button" className="inline-flex items-center gap-2" onClick={() => void togglePublish(b)} title={b.is_published ? a.unpublish : a.publish}>
                      <span className={`status ${b.is_published ? "status--active" : "status--pending"}`}>{b.is_published ? a.published : a.draft}</span>
                    </button>
                  </td>
                  <td className="table__actions">
                    <div className="inline-flex gap-1">
                      <button
                        type="button"
                        className="btn-chunky btn-chunky--ghost btn-chunky--icon btn-chunky--sm"
                        aria-label={`${t.common.edit}: ${b.title}`}
                        onClick={() => setEditing(b)}
                      >
                        <Pencil />
                      </button>
                      <button
                        type="button"
                        className="btn-chunky btn-chunky--ghost btn-chunky--icon btn-chunky--sm text-[var(--danger-text)]"
                        aria-label={`${t.common.delete}: ${b.title}`}
                        onClick={() => setDeleting(b)}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.data && list.data.results.length === 0 && <EmptyState title={a.empty} />}
        </div>
      )}
      {list.data && <Pagination page={page} pageSize={PAGE_SIZE} count={list.data.count} onPage={setPage} />}
      {editing && <BookModal initial={editing === "new" ? null : editing} meta={metaL} onClose={() => setEditing(null)} onSaved={upsert} />}
      {deleting && (
        <ConfirmDialog
          open
          danger
          title={f(a.confirmDelete, { name: deleting.title })}
          confirmLabel={t.common.delete}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            try {
              await adminApi.deleteBook(deleting.id);
              list.mutate((d) => (d ? { ...d, count: d.count - 1, results: d.results.filter((x) => x.id !== deleting.id) } : d));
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

export default function AdminBooksPage() {
  return (
    <RequirePerm perm="library.manage">
      <Books />
    </RequirePerm>
  );
}

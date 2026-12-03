"use client";

import { BookOpen, Bookmark, Crown, ExternalLink, Lock, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { EmptyState, ErrorState, Modal, PageHeader, Progress, Segmented, Skeleton, Spinner } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useGamification } from "@/context/GamificationContext";
import { useT } from "@/i18n";
import { ApiError, libraryApi } from "@/lib/api";
import { errorText, useApi, usePaginated, localizeLibraryMeta } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { Book, BookSubject } from "@/types/api";
import { Select } from "@/components/ui/select";

type Seg = "all" | "reading" | "bookmarks";

const COVER: Record<BookSubject, { bg: string; fg: string; border?: string }> = {
  sat: { bg: "#0D0D0E", fg: "#FFFFFF" },
  essays: { bg: "#2B36F5", fg: "#FFFFFF" },
  ielts: { bg: "#00A386", fg: "#FFFFFF" },
  math: { bg: "#FFFFFF", fg: "#0D0D0E", border: "#0D0D0E" },
  hsk: { bg: "#FF5B14", fg: "#FFFFFF" },
  science: { bg: "#EDAA00", fg: "#0D0D0E" },
  english: { bg: "#9C3AB0", fg: "#FFFFFF" },
  admissions: { bg: "#3B3A37", fg: "#FFFFFF" },
  scholarships: { bg: "#E5372B", fg: "#FFFFFF" },
  other: { bg: "#ECEAE4", fg: "#0D0D0E" },
};

function BookCover({ book, subjectLabel }: { book: Book; subjectLabel: string }) {
  const c = COVER[book.subject] ?? COVER.other;
  if (book.cover_url)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={book.cover_url} alt="" className="aspect-[3/4] w-full object-cover rounded-[12px] shadow-[0_4px_0_var(--border-press)]" />;
  return (
    <div className="book-cover" style={{ background: c.bg, color: c.fg, border: c.border ? `2px solid ${c.border}` : undefined }}>
      <span className="pill pill--sm w-fit relative" style={{ background: "transparent", color: c.fg, borderColor: c.fg }}>
        {subjectLabel}
      </span>
      <span className="book-cover__title relative line-clamp-3">{book.title}</span>
    </div>
  );
}

export default function LibraryPage() {
  const { t, f } = useT();
  const { profile } = useAuth();
  const { toast } = useGamification();
  const isPro = Boolean(profile?.is_subscribed);
  const [seg, setSeg] = useState<Seg>("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("");
  const [level, setLevel] = useState("");
  const [language, setLanguage] = useState("");
  const [type, setType] = useState("");
  const [open, setOpen] = useState<Book | null>(null);
  const [percent, setPercent] = useState(0);
  const [page, setPage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => window.clearTimeout(id);
  }, [searchInput]);

  const meta = useApi(() => libraryApi.meta(), "library-meta");

  const metaL = localizeLibraryMeta(meta.data, t.libx);
  const progress = useApi(() => libraryApi.myProgress(), "library-progress");
  const key = JSON.stringify({ seg, search, subject, level, language, type });
  const books = usePaginated<Book>(
    (p) =>
      libraryApi.books({
        page: p,
        page_size: 24,
        search: search || undefined,
        subject: subject || undefined,
        level: level || undefined,
        language: language || undefined,
        resource_type: type || undefined,
        bookmarked: seg === "bookmarks" || undefined,
        in_progress: seg === "reading" || undefined,
      }),
    key
  );

  const label = (list: { value: string; label: string }[] | undefined, v: string) => list?.find((o) => o.value === v)?.label ?? v;
  const filtersActive = Boolean(search || subject || level || language || type);
  const reading = (progress.data ?? []).filter((p) => !p.completed).slice(0, 3);

  const openBook = (b: Book) => {
    setOpen(b);
    setPercent(b.progress?.progress_percent ?? 0);
    setPage(b.progress?.current_page ? String(b.progress.current_page) : "");
  };

  const syncBook = (b: Book) => {
    books.update((items) => items.map((x) => (x.id === b.id ? b : x)));
    setOpen((o) => (o && o.id === b.id ? b : o));
  };

  const toggleBookmark = async (b: Book) => {
    const on = !b.is_bookmarked;
    syncBook({ ...b, is_bookmarked: on });
    try {
      await libraryApi.bookmark(b.id, on);
      if (seg === "bookmarks" && !on) books.update((items) => items.filter((x) => x.id !== b.id));
    } catch (err) {
      syncBook(b);
      toast("error", errorText(err, t.common.errorGeneric));
    }
  };

  const saveProgress = async (b: Book, finished = false) => {
    setSaving(true);
    try {
      const payload =
        finished ? { progress_percent: 100 } : page && b.pages ? { current_page: Number(page) } : { progress_percent: percent };
      const res = await libraryApi.setProgress(b.id, payload);
      syncBook({
        ...b,
        progress: {
          progress_percent: res.progress_percent,
          current_page: res.current_page,
          completed: res.completed,
          last_read_at: res.last_read_at,
        },
      });
      setPercent(res.progress_percent);
      toast("success", t.library.progressSaved);
      progress.reload();
    } catch (err) {
      toast("error", err instanceof ApiError && err.status === 403 ? t.library.proLocked : errorText(err, t.common.errorGeneric));
    } finally {
      setSaving(false);
    }
  };

  const resetFilters = () => {
    setSearchInput("");
    setSubject("");
    setLevel("");
    setLanguage("");
    setType("");
  };

  const empty =
    seg === "bookmarks"
      ? { title: t.library.emptyBookmarksTitle, desc: t.library.emptyBookmarksDesc }
      : seg === "reading"
        ? { title: t.library.emptyReadingTitle, desc: t.library.emptyReadingDesc }
        : filtersActive
          ? { title: t.library.emptyFilteredTitle, desc: t.library.emptyFilteredDesc }
          : { title: t.library.emptyAllTitle, desc: t.library.emptyAllDesc };

  const select = (value: string, set: (v: string) => void, name: string, list?: { value: string; label: string }[]) => (
    <Select<string>
      aria-label={name}
      value={value}
      onChange={set}
      loading={!list}
      options={[{ value: "", label: `${name}: ${t.library.any}` }, ...(list ?? []).map((o) => ({ value: o.value, label: o.label }))]}
    />
  );

  return (
    <>
      <PageHeader title={t.library.title} subtitle={t.library.subtitle} icon={BookOpen} />

      {reading.length > 0 && seg === "all" && !filtersActive && (
        <section className="grid gap-3">
          <h2 className="t-h3">{t.library.continueReading}</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {reading.map((p) => (
              <button
                key={p.book.id}
                type="button"
                className="card card--interactive card-pad text-left grid gap-2"
                onClick={() => libraryApi.book(p.book.id).then(openBook).catch(() => {})}
              >
                <b className="font-heading line-clamp-3">{p.book.title}</b>
                <Progress value={p.progress_percent} small />
                <span className="t-caption">
                  {p.progress_percent}%{p.current_page ? ` · ${f(t.library.page, { n: p.current_page })}` : ""}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="card card-pad grid gap-3">
        <div className="between flex-wrap">
          <label className="relative flex-1 min-w-[220px]">
            <span className="sr-only">{t.common.search}</span>
            <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input className="input !pl-12" type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder={t.library.searchPh} />
          </label>
          <Segmented
            value={seg}
            onChange={setSeg}
            options={[
              { value: "all" as Seg, label: t.library.segAll },
              { value: "reading" as Seg, label: t.library.segReading },
              { value: "bookmarks" as Seg, label: t.library.segBookmarks },
            ]}
          />
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {select(subject, setSubject, t.library.subject, metaL?.subjects)}
          {select(level, setLevel, t.library.level, metaL?.levels)}
          {select(language, setLanguage, t.library.language, metaL?.languages)}
          {select(type, setType, t.library.type, metaL?.resource_types)}
        </div>
      </div>

      {books.loading ? (
        <div className="grid gap-5 grid-cols-[repeat(auto-fill,minmax(170px,1fr))]" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="grid gap-2">
              <Skeleton className="aspect-[3/4] !rounded-[12px]" />
              <Skeleton text className="w-3/4" />
            </div>
          ))}
        </div>
      ) : books.error ? (
        <div className="card">
          <ErrorState message={errorText(books.error, t.common.errorGeneric)} onRetry={books.reload} />
        </div>
      ) : books.items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={BookOpen}
            title={empty.title}
            description={empty.desc}
            action={
              filtersActive ? (
                <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--sm" onClick={resetFilters}>
                  {t.common.resetFilters}
                </button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          <div className="grid gap-5 grid-cols-[repeat(auto-fill,minmax(170px,1fr))]">
            {books.items.map((b) => (
              <div key={b.id} className="book-card">
                <button type="button" className="text-left" onClick={() => openBook(b)} aria-label={b.title}>
                  <BookCover book={b} subjectLabel={label(metaL?.subjects, b.subject)} />
                </button>
                <div className="flex items-start gap-2">
                  <button type="button" className="flex-1 min-w-0 text-left" onClick={() => openBook(b)}>
                    <b className="font-heading text-[14px] line-clamp-3">{b.title}</b>
                    <span className="t-caption block truncate">{b.author}</span>
                  </button>
                  <button
                    type="button"
                    className={cn("icon-action !px-1.5", b.is_bookmarked && "is-active")}
                    aria-pressed={b.is_bookmarked}
                    aria-label={b.is_bookmarked ? t.library.unbookmark : t.library.bookmark}
                    onClick={() => void toggleBookmark(b)}
                  >
                    <Bookmark />
                  </button>
                </div>
                {b.is_premium && !isPro ? (
                  <span className="pro-badge w-fit">
                    <Crown className="w-3.5 h-3.5" fill="currentColor" /> PRO
                  </span>
                ) : b.progress ? (
                  <div className="grid gap-1">
                    <Progress value={b.progress.progress_percent} small />
                    <span className="t-caption">
                      {b.progress.completed
                        ? t.library.finished
                        : `${b.progress.progress_percent}%${b.progress.current_page ? ` · ${f(t.library.page, { n: b.progress.current_page })}` : ""}`}
                    </span>
                  </div>
                ) : (
                  <span className="t-caption">{t.library.notStarted}</span>
                )}
              </div>
            ))}
          </div>
          {books.hasMore && (
            <button type="button" className="btn-chunky btn-chunky--secondary" onClick={books.loadMore} disabled={books.loadingMore}>
              {books.loadingMore ? <Spinner /> : t.common.loadMore}
            </button>
          )}
        </>
      )}

      <Modal open={open !== null} onClose={() => setOpen(null)} label={open?.title ?? ""} className="!w-[min(560px,100%)]">
        {open && (
          <div className="grid gap-4 text-left">
            <div className="flex gap-4">
              <div className="w-[110px] shrink-0">
                <BookCover book={open} subjectLabel={label(metaL?.subjects, open.subject)} />
              </div>
              <div className="min-w-0 grid gap-1 content-start">
                <h2 className="t-h3">{open.title}</h2>
                <span className="t-small sec2">{f(t.library.by, { author: open.author })}</span>
                <div className="row !gap-1.5 mt-1">
                  <span className="pill pill--sm">{label(metaL?.levels, open.level)}</span>
                  <span className="pill pill--sm">{label(metaL?.languages, open.language)}</span>
                  <span className="pill pill--sm">{label(metaL?.resource_types, open.resource_type)}</span>
                  {open.pages ? <span className="pill pill--sm">{f(t.library.pages, { n: open.pages })}</span> : null}
                </div>
              </div>
            </div>
            {open.description && <p className="t-small sec2">{open.description}</p>}
            {open.universities.length > 0 && (
              <p className="t-caption">
                {t.library.universitiesFor}: {open.universities.map((u) => u.name).join(", ")}
              </p>
            )}
            {open.is_premium && !isPro ? (
              <div className="banner banner--info t-small">
                <Lock className="w-5 h-5" /> {t.library.proLocked}
              </div>
            ) : (
              <>
                {(open.file_url || open.external_url) && (
                  <a
                    href={open.file_url || open.external_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-chunky btn-chunky--primary btn-chunky--block"
                  >
                    <ExternalLink /> {t.library.openResource}
                  </a>
                )}
                <div className="card card--flat card-pad grid gap-3 !bg-[var(--bg-surface-elevated)]">
                  <div className="between">
                    <b className="font-heading">{t.library.progressTitle}</b>
                    <span className="num">{percent}%</span>
                  </div>
                  {open.pages ? (
                    <label className="grid">
                      <span className="field-label">{t.library.currentPage}</span>
                      <input
                        className="input"
                        type="number"
                        min={0}
                        max={open.pages}
                        value={page}
                        onChange={(e) => {
                          setPage(e.target.value);
                          const n = Number(e.target.value);
                          if (open.pages && n >= 0) setPercent(Math.min(100, Math.round((n / open.pages) * 100)));
                        }}
                      />
                    </label>
                  ) : (
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={percent}
                      onChange={(e) => setPercent(Number(e.target.value))}
                      aria-label={t.library.progressPct}
                      className="w-full accent-[var(--accent)]"
                    />
                  )}
                  <div className="row">
                    <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--sm" onClick={() => void saveProgress(open)} disabled={saving}>
                      {saving ? <Spinner /> : null} {t.library.saveProgress}
                    </button>
                    {!open.progress?.completed && (
                      <button type="button" className="btn-chunky btn-chunky--primary btn-chunky--sm" onClick={() => void saveProgress(open, true)} disabled={saving}>
                        {t.library.markFinished}
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
            <div className="row justify-between">
              <button type="button" className="btn-chunky btn-chunky--ghost btn-chunky--sm" onClick={() => void toggleBookmark(open)}>
                <Bookmark fill={open.is_bookmarked ? "currentColor" : "none"} />
                {open.is_bookmarked ? t.library.unbookmark : t.library.bookmark}
              </button>
              <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--sm" onClick={() => setOpen(null)}>
                {t.common.close}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

"use client";

import { ArrowLeft, BadgeCheck, Bold, Heading2, Hourglass, Italic, List, Quote, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { isModerator } from "@/components/AppShell";
import { Modal, Segmented, Spinner } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useGamification } from "@/context/GamificationContext";
import { useT } from "@/i18n";
import { ApiError, communityApi } from "@/lib/api";
import { errorText, useUniversityOptions } from "@/lib/hooks";
import type { Locale, Post } from "@/types/api";
import { Markdown } from "./Markdown";
import { Select } from "@/components/ui/select";

const COUNTRIES = ["USA", "CHINA", "UK", "EUROPE", "OTHER"];

export function NotVerifiedCard() {
  const { t } = useT();
  return (
    <div className="card card-pad !p-8 grid justify-items-center text-center gap-3 max-w-[560px]">
      <span className="w-16 h-16 rounded-[18px] grid place-items-center bg-[var(--gem-soft)] text-[var(--gem-text)]">
        <BadgeCheck className="w-9 h-9" />
      </span>
      <h2 className="t-h3">{t.editor.notVerifiedTitle}</h2>
      <p className="sec2 t-small max-w-[400px]">{t.editor.notVerifiedDesc}</p>
      <Link href="/dashboard/community/verify" className="btn-chunky btn-chunky--primary">
        {t.community.verifyCardCta}
      </Link>
    </div>
  );
}

export function PostEditor({ initial }: { initial?: Post }) {
  const { t, locale } = useT();
  const { profile } = useAuth();
  const { toast } = useGamification();
  const router = useRouter();
  const unis = useUniversityOptions();
  const ref = useRef<HTMLTextAreaElement | null>(null);

  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [tags, setTags] = useState<string[]>(initial?.tags.map((x) => x.name) ?? []);
  const [tagInput, setTagInput] = useState("");
  const [language, setLanguage] = useState<Locale>(initial?.language ?? locale);
  const [university, setUniversity] = useState<string>(initial?.university ? String(initial.university.id) : "");
  const [country, setCountry] = useState(initial?.country ?? "");
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [pendingPost, setPendingPost] = useState<Post | null>(null);
  const [touched, setTouched] = useState(false);

  const canPost = Boolean(profile?.is_verified_student) || isModerator(profile);
  if (!initial && (!canPost || forbidden)) return <NotVerifiedCard />;

  const titleOk = title.trim().length >= 5 && title.trim().length <= 200;
  const bodyOk = body.trim().length >= 20 && body.length <= 20000;

  const wrap = (before: string, after = before, linePrefix = false) => {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const selected = body.slice(s, e);
    let next: string;
    let cursor: number;
    if (linePrefix) {
      const lineStart = body.lastIndexOf("\n", s - 1) + 1;
      next = body.slice(0, lineStart) + before + body.slice(lineStart);
      cursor = e + before.length;
    } else {
      next = body.slice(0, s) + before + selected + after + body.slice(e);
      cursor = selected ? e + before.length + after.length : s + before.length;
    }
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(cursor, cursor);
    });
  };

  const addTag = (raw: string) => {
    const v = raw.replace(/^#/, "").trim();
    if (!v || tags.length >= 8 || tags.some((x) => x.toLowerCase() === v.toLowerCase())) return;
    setTags([...tags, v.slice(0, 40)]);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!titleOk || !bodyOk) return;
    setSubmitting(true);
    setError(null);
    const pendingTag = tagInput.trim() ? [...tags, tagInput.replace(/^#/, "").trim()].slice(0, 8) : tags;
    const payload = {
      title: title.trim(),
      body: body.trim(),
      tags: pendingTag,
      language,
      university: university ? Number(university) : null,
      ...(country ? { country } : {}),
    };
    try {
      const post = initial ? await communityApi.updatePost(initial.id, payload) : await communityApi.createPost(payload);
      if (post.status === "pending") {
        setPendingPost(post);
      } else {
        toast("success", initial ? t.common.saved : t.community.published);
        router.push(`/dashboard/community/${post.id}`);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 403 && !initial) setForbidden(true);
      setError(errorText(err, t.common.errorGeneric));
    } finally {
      setSubmitting(false);
    }
  };

  const toolbar = [
    { icon: Bold, label: t.editor.bold, before: "**", after: "**", line: false },
    { icon: Italic, label: t.editor.italic, before: "*", after: "*", line: false },
    { icon: Heading2, label: t.editor.heading, before: "## ", after: "", line: true },
    { icon: Quote, label: t.editor.quote, before: "> ", after: "", line: true },
    { icon: List, label: t.editor.list, before: "- ", after: "", line: true },
  ];

  return (
    <form onSubmit={submit} className="grid gap-5 max-w-[760px] w-full">
      <div className="between">
        <Link href={initial ? `/dashboard/community/${initial.id}` : "/dashboard/community"} className="btn-chunky btn-chunky--ghost btn-chunky--sm">
          <ArrowLeft /> {t.common.back}
        </Link>
        <h1 className="t-h3">{initial ? t.editor.editTitle : t.editor.newTitle}</h1>
      </div>

      {initial && initial.status !== "published" && (
        <div className="banner banner--pending t-small">
          <Hourglass className="w-5 h-5 text-[var(--mod)]" /> {initial.status === "rejected" ? t.community.rejectedHint : t.community.pendingBanner}
        </div>
      )}
      {!initial && !isModerator(profile) && <div className="banner banner--info t-small">{t.editor.premodNote}</div>}
      {error && (
        <div className="banner banner--error t-small" role="alert">
          {error}
        </div>
      )}

      <div className="card card-pad grid gap-4">
        <input
          className="w-full bg-transparent border-0 outline-none font-heading font-semibold text-[22px] placeholder:text-[var(--text-muted)]"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          placeholder={t.editor.titlePh}
          aria-label={t.editor.titlePh}
          aria-invalid={touched && !titleOk}
        />
        {touched && !titleOk && <div className="field-error !mt-0">{t.editor.titleLength}</div>}

        <div className="between flex-wrap border-y border-[var(--border-muted)] py-2">
          <div className="row !gap-1">
            {toolbar.map(({ icon: Icon, label, before, after, line }) => (
              <button
                key={label}
                type="button"
                className="icon-action"
                onClick={() => wrap(before, after, line)}
                aria-label={label}
                title={label}
                disabled={mode === "preview"}
              >
                <Icon />
              </button>
            ))}
          </div>
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: "write" as const, label: t.editor.write },
              { value: "preview" as const, label: t.editor.preview },
            ]}
          />
        </div>

        {mode === "write" ? (
          <textarea
            ref={ref}
            className="textarea !min-h-[280px] !bg-transparent !border-0 !p-0 focus:!bg-transparent"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={t.editor.bodyPh}
            aria-label={t.editor.bodyPh}
            aria-invalid={touched && !bodyOk}
            maxLength={20000}
          />
        ) : (
          <Markdown source={body || "…"} className="t-body min-h-[280px] break-words" lang={language} />
        )}
        <div className="between t-caption">
          <span className={touched && !bodyOk ? "!text-[var(--danger-text)]" : ""}>{t.editor.bodyLength}</span>
          <span>{body.length.toLocaleString()} / 20 000</span>
        </div>
      </div>

      <div className="card card-pad grid gap-4">
        <div>
          <span className="field-label">{t.editor.tagsLabel}</span>
          <div className="input flex flex-wrap gap-2 items-center !py-2">
            {tags.map((tag) => (
              <span key={tag} className="pill pill--ink pill--sm">
                #{tag}
                <button type="button" aria-label={`${t.common.delete} ${tag}`} onClick={() => setTags(tags.filter((x) => x !== tag))}>
                  <X className="!w-3 !h-3" />
                </button>
              </span>
            ))}
            <input
              className="flex-1 min-w-[120px] bg-transparent outline-none"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  addTag(tagInput);
                  setTagInput("");
                } else if (e.key === "Backspace" && !tagInput && tags.length) {
                  setTags(tags.slice(0, -1));
                }
              }}
              onBlur={() => {
                if (tagInput.trim()) {
                  addTag(tagInput);
                  setTagInput("");
                }
              }}
              placeholder={tags.length < 8 ? t.editor.tagPh : ""}
              disabled={tags.length >= 8}
              aria-label={t.editor.tagsLabel}
            />
          </div>
          <div className="field-hint">{t.editor.tagsHint}</div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <label className="grid">
            <span className="field-label">{t.editor.universityLabel}</span>
            <Select<string>
              aria-label={t.editor.universityLabel}
              value={university}
              onChange={setUniversity}
              loading={!unis.data}
              options={[{ value: "", label: "—" }, ...(unis.data ?? []).map((u) => ({ value: String(u.id), label: u.name, sub: u.city }))]}
            />
          </label>
          <label className="grid">
            <span className="field-label">{t.editor.countryLabel}</span>
            <Select<string>
              aria-label={t.editor.countryLabel}
              value={country}
              onChange={setCountry}
              options={[{ value: "", label: "—" }, ...COUNTRIES.map((c) => ({ value: c, label: t.community.countries[c] }))]}
            />
          </label>
        </div>

        <div>
          <span className="field-label">{t.editor.languageLabel}</span>
          <Segmented
            value={language}
            onChange={setLanguage}
            label={t.editor.languageLabel}
            options={(["ru", "tg", "en"] as Locale[]).map((l) => ({ value: l, label: t.community.langNames[l] }))}
          />
        </div>
      </div>

      <div className="row justify-end">
        <button type="submit" className="btn-chunky btn-chunky--ink btn-chunky--lg" disabled={submitting} aria-busy={submitting}>
          {submitting ? <Spinner /> : null}
          {submitting ? t.editor.publishing : initial ? t.editor.saveChanges : t.editor.publish}
        </button>
      </div>

      <Modal
        open={pendingPost !== null}
        onClose={() => pendingPost && router.push(`/dashboard/community/${pendingPost.id}`)}
        label={t.community.sentForModeration}
      >
        <div className="grid justify-items-center gap-3 text-center">
          <span className="w-14 h-14 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)] grid place-items-center">
            <Hourglass className="w-7 h-7" />
          </span>
          <h2 className="t-h2">{t.community.sentForModeration}</h2>
          <p className="t-small sec2">{t.community.sentForModerationDesc}</p>
          <button
            type="button"
            className="btn-chunky btn-chunky--primary btn-chunky--block mt-2"
            onClick={() => pendingPost && router.push(`/dashboard/community/${pendingPost.id}`)}
          >
            {t.common.continue}
          </button>
        </div>
      </Modal>
    </form>
  );
}

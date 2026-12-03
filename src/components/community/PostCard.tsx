"use client";

import { Heart, BadgeCheck, Bookmark, Ellipsis, Flag, Hourglass, MessageCircle, Pencil, Trash2, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Avatar, compactNumber, Modal, Spinner } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useGamificationOptional } from "@/context/GamificationContext";
import { useT } from "@/i18n";
import { communityApi } from "@/lib/api";
import { errorText, useNow } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { Post, ReportReason } from "@/types/api";
import { excerpt, Markdown } from "./Markdown";

const REASONS: ReportReason[] = ["spam", "misleading", "offensive", "off_topic", "other"];

export function VerifiedBadge({ label }: { label: string }) {
  return (
    <span className="verified-badge max-w-[200px]">
      <BadgeCheck />
      <span className="truncate">{label}</span>
    </span>
  );
}

/** Upvote / save / report / delete with optimistic updates. */
export function usePostActions(post: Post, onChange: (p: Post | null) => void) {
  const { t } = useT();
  const { isAuthenticated } = useAuth();
  const g = useGamificationOptional();
  const notify = (kind: "success" | "error", text: string) => (g ? g.toast(kind, text) : undefined);
  const [busy, setBusy] = useState(false);

  const vote = async () => {
    if (!isAuthenticated) return notify("error", t.community.loginToInteract);
    if (post.is_mine) return notify("error", t.community.errors.own_post);
    const on = !post.is_upvoted;
    onChange({ ...post, is_upvoted: on, upvotes_count: post.upvotes_count + (on ? 1 : -1) });
    try {
      const res = await communityApi.upvote(post.id, on);
      onChange({ ...post, is_upvoted: res.is_upvoted, upvotes_count: res.upvotes_count });
    } catch (err) {
      onChange(post);
      notify("error", errorText(err, t.common.errorGeneric, t.community.errors));
    }
  };

  const save = async () => {
    if (!isAuthenticated) return notify("error", t.community.loginToInteract);
    const on = !post.is_saved;
    onChange({ ...post, is_saved: on });
    try {
      const res = await communityApi.save(post.id, on);
      onChange({ ...post, is_saved: res.is_saved });
    } catch (err) {
      onChange(post);
      notify("error", errorText(err, t.common.errorGeneric, t.community.errors));
    }
  };

  const remove = async () => {
    if (!window.confirm(t.community.deleteConfirm)) return false;
    setBusy(true);
    try {
      await communityApi.deletePost(post.id);
      notify("success", t.community.deleted);
      onChange(null);
      return true;
    } catch (err) {
      notify("error", errorText(err, t.common.errorGeneric));
      return false;
    } finally {
      setBusy(false);
    }
  };

  return { vote, save, remove, busy, notify };
}

export function ReportModal({ post, open, onClose }: { post: Post; open: boolean; onClose: () => void }) {
  const { t } = useT();
  const g = useGamificationOptional();
  const [reason, setReason] = useState<ReportReason>("spam");
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setSending(true);
    setError(null);
    try {
      const res = await communityApi.report(post.id, reason, details.trim());
      g?.toast("success", res.detail || t.community.reportSent);
      onClose();
      setDetails("");
    } catch (err) {
      setError(errorText(err, t.common.errorGeneric, t.community.errors));
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} label={t.community.reportTitle}>
      <div className="grid gap-4 text-left">
        <div>
          <h2 className="t-h3">{t.community.reportTitle}</h2>
          <p className="t-small sec2 mt-1">{t.community.reportDesc}</p>
        </div>
        <div className="grid gap-2" role="radiogroup" aria-label={t.community.reportTitle}>
          {REASONS.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={reason === r}
              className={cn("option !py-3", reason === r && "is-selected")}
              onClick={() => setReason(r)}
            >
              {t.community.reasons[r]}
            </button>
          ))}
        </div>
        <label className="grid">
          <span className="field-label">{t.community.reportDetails}</span>
          <textarea className="textarea" rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} />
        </label>
        {error && <div className="field-error">{error}</div>}
        <div className="row justify-end">
          <button type="button" className="btn-chunky btn-chunky--ghost" onClick={onClose}>
            {t.common.cancel}
          </button>
          <button type="button" className="btn-chunky btn-chunky--danger" onClick={() => void submit()} disabled={sending}>
            {sending ? <Spinner /> : <Flag />}
            {t.community.reportSend}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** Links an author to their public profile `/u/{handle}` (plain text when the API has no handle). */
export function AuthorLink({
  handle,
  children,
  className,
  label,
}: {
  handle?: string;
  children: React.ReactNode;
  className?: string;
  label?: string;
}) {
  if (!handle) return <span className={className}>{children}</span>;
  return (
    <Link href={`/u/${handle}`} className={className} aria-label={label}>
      {children}
    </Link>
  );
}

export function PostMeta({ post }: { post: Post }) {
  const { t, timeAgo } = useT();
  const now = useNow();
  return (
    <div className="post-card__meta">
      <AuthorLink handle={post.author.handle} label={post.author.display_name}>
        <Avatar name={post.author.display_name} src={post.author.avatar_url} frame={post.author.frame} />
      </AuthorLink>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <AuthorLink handle={post.author.handle} className="font-heading font-semibold truncate-1 hover:underline">
            {post.author.display_name}
          </AuthorLink>
          {post.author.is_verified_student && <VerifiedBadge label={post.university?.name ?? t.community.verified} />}
          {(post.author.role === "moderator" || post.author.role === "super_admin") && (
            <span className="pill pill--sm pill--mod">{t.roles[post.author.role]}</span>
          )}
        </div>
        <div className="t-caption">
          {[post.university?.name, post.country ? t.community.countries[post.country] ?? post.country : null]
            .filter(Boolean)
            .join(" · ")}
          {now ? ` · ${timeAgo(post.published_at ?? post.created_at, now)}` : ""}
        </div>
      </div>
    </div>
  );
}

export function PostStatusBanner({ post }: { post: Post }) {
  const { t, f } = useT();
  if (post.status === "pending")
    return (
      <div className="banner banner--pending" role="status">
        <Hourglass className="w-5 h-5 shrink-0 text-[var(--mod)]" />
        <span className="t-small">{t.community.pendingBanner}</span>
      </div>
    );
  if (post.status === "rejected")
    return (
      <div className="banner banner--error" role="status">
        <TriangleAlert className="w-5 h-5 shrink-0" />
        <div className="t-small">
          <b>{f(t.community.rejectedBanner, { reason: post.rejection_reason || "—" })}</b>
          <div className="sec2">{t.community.rejectedHint}</div>
        </div>
      </div>
    );
  return null;
}

export function PostActions({
  post,
  onChange,
  showComments = true,
  onDeleted,
}: {
  post: Post;
  onChange: (p: Post) => void;
  showComments?: boolean;
  onDeleted?: () => void;
}) {
  const { t } = useT();
  const [reportOpen, setReportOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const { vote, save, remove } = usePostActions(post, (p) => (p ? onChange(p) : onDeleted?.()));

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menuOpen]);

  const published = post.status === "published";
  return (
    <div className="post-card__actions">
      <button
        type="button"
        className={cn("vote", post.is_upvoted && "is-active")}
        aria-pressed={post.is_upvoted}
        aria-label={`${t.community.upvote}: ${post.upvotes_count}`}
        onClick={() => void vote()}
        disabled={!published}
      >
        <Heart />
        {compactNumber(post.upvotes_count)}
      </button>
      {showComments && (
        <Link href={`/dashboard/community/${post.id}#comments`} className="icon-action" aria-label={`${t.community.comments}: ${post.comments_count}`}>
          <MessageCircle />
          {compactNumber(post.comments_count)}
        </Link>
      )}
      <button
        type="button"
        className={cn("icon-action", post.is_saved && "is-active")}
        aria-pressed={post.is_saved}
        aria-label={post.is_saved ? t.community.unsave : t.community.save}
        title={post.is_saved ? t.community.unsave : t.community.save}
        onClick={() => void save()}
        disabled={!published}
      >
        <Bookmark />
      </button>
      <div className="flex-1" />
      {post.is_mine ? (
        <div ref={menuRef} className="relative">
          <button
            type="button"
            className="icon-action"
            aria-label={t.nav.menu}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <Ellipsis />
          </button>
          {menuOpen && (
            <div className="dropdown absolute right-0 bottom-[calc(100%+6px)] !w-[200px] p-1.5 z-30" role="menu">
              <Link href={`/dashboard/community/${post.id}/edit`} className="side-nav__item !h-11" role="menuitem">
                <Pencil className="!w-5 !h-5" /> {t.common.edit}
              </Link>
              <button
                type="button"
                role="menuitem"
                className="side-nav__item !h-11 !text-[var(--danger-text)]"
                onClick={() => {
                  setMenuOpen(false);
                  void remove();
                }}
              >
                <Trash2 className="!w-5 !h-5" /> {t.common.delete}
              </button>
            </div>
          )}
        </div>
      ) : (
        published && (
          <button type="button" className="icon-action" aria-label={t.community.report} title={t.community.report} onClick={() => setReportOpen(true)}>
            <Flag />
          </button>
        )
      )}
      <ReportModal post={post} open={reportOpen} onClose={() => setReportOpen(false)} />
    </div>
  );
}

export function PostCard({
  post,
  onChange,
  onDeleted,
}: {
  post: Post;
  onChange: (p: Post) => void;
  onDeleted?: () => void;
}) {
  const { t } = useT();
  return (
    <article
      className={cn(
        "card post-card",
        post.status === "pending" && "!border-dashed !border-[var(--mod)]",
        post.status === "rejected" && "!border-dashed !border-[var(--danger)]"
      )}
    >
      <PostMeta post={post} />
      {post.status !== "published" && (
        <div className="mt-3">
          <PostStatusBanner post={post} />
        </div>
      )}
      <Link href={`/dashboard/community/${post.id}`} className="block no-underline text-inherit">
        <h2 className="post-card__title hover:underline">{post.title}</h2>
        <p className="post-card__body line-clamp-3" lang={post.language}>
          {excerpt(post.body)}
        </p>
      </Link>
      <div className="row !gap-1.5 mt-3">
        <span className="pill pill--sm pill--ink">{t.community.langNames[post.language] ?? post.language}</span>
        {post.tags.slice(0, 5).map((tag) => (
          <Link key={tag.slug} href={`/dashboard/community?tag=${encodeURIComponent(tag.slug)}`} className="pill pill--sm hover:border-[var(--ink-400)]">
            #{tag.name}
          </Link>
        ))}
      </div>
      <PostActions post={post} onChange={onChange} onDeleted={onDeleted} />
    </article>
  );
}

export { Markdown };

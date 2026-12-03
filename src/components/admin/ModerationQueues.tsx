"use client";

import { Check, ExternalLink, Flag, Hourglass, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { excerpt } from "@/components/community/Markdown";
import { EmptyState, ErrorState, Modal, Segmented, SkeletonList, Spinner } from "@/components/ui";
import { useGamification } from "@/context/GamificationContext";
import { useT } from "@/i18n";
import { communityApi } from "@/lib/api";
import { errorText, useNow, usePaginated } from "@/lib/hooks";
import type { ModerationReport, Post, PostStatus, VerificationRequest, VerificationStatus } from "@/types/api";

function RejectModal({
  open,
  title,
  placeholder,
  minLength,
  onClose,
  onSubmit,
}: {
  open: boolean;
  title: string;
  placeholder: string;
  minLength: number;
  onClose: () => void;
  onSubmit: (text: string) => Promise<void>;
}) {
  const { t } = useT();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} label={title}>
      <form
        className="grid gap-4 text-left"
        onSubmit={async (e) => {
          e.preventDefault();
          if (text.trim().length < minLength) return;
          setBusy(true);
          await onSubmit(text.trim());
          setBusy(false);
          setText("");
        }}
      >
        <h2 className="t-h3">{title}</h2>
        <textarea className="textarea" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} maxLength={500} required />
        <div className="row justify-end">
          <button type="button" className="btn-chunky btn-chunky--ghost" onClick={onClose}>
            {t.common.cancel}
          </button>
          <button type="submit" className="btn-chunky btn-chunky--danger" disabled={busy || text.trim().length < minLength}>
            {busy ? <Spinner /> : <X />} {t.moderation.reject}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function PostsQueue() {
  const { t, timeAgo } = useT();
  const { toast } = useGamification();
  const now = useNow();
  const [status, setStatus] = useState<PostStatus>("pending");
  const list = usePaginated<Post>((page) => communityApi.modPosts(status, page), `mod-posts-${status}`);
  const [rejecting, setRejecting] = useState<Post | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  const approve = async (p: Post) => {
    setBusy(p.id);
    try {
      await communityApi.approvePost(p.id);
      list.update((items) => items.filter((x) => x.id !== p.id));
      toast("success", t.moderation.approved);
    } catch (err) {
      toast("error", errorText(err, t.common.errorGeneric));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid gap-4">
      <Segmented
        value={status}
        onChange={setStatus}
        options={(["pending", "published", "rejected"] as PostStatus[]).map((s) => ({ value: s, label: t.moderation.statuses[s] }))}
      />
      {list.loading ? (
        <SkeletonList rows={3} />
      ) : list.error ? (
        <div className="card">
          <ErrorState message={errorText(list.error, t.common.errorGeneric)} onRetry={list.reload} />
        </div>
      ) : list.items.length === 0 ? (
        <div className="card">
          <EmptyState icon={Hourglass} title={t.moderation.queueEmpty} description={t.moderation.queueEmptyDesc} />
        </div>
      ) : (
        <div className="card overflow-hidden">
          {list.items.map((p) => (
            <div key={p.id} className="mod-row max-sm:!grid-cols-1">
              <div className="min-w-0 grid gap-1">
                <div className="row !gap-2 t-caption">
                  <b className="!text-[var(--text-primary)]">{p.author.display_name}</b>
                  {!p.author.is_verified_student && <span className="pill pill--sm pill--mod">{t.moderation.newAuthor}</span>}
                  {p.university && <span>{p.university.name}</span>}
                  <span>{now ? timeAgo(p.created_at, now) : ""}</span>
                </div>
                <Link href={`/dashboard/community/${p.id}`} className="t-h4 hover:underline">
                  {p.title}
                </Link>
                <p className="t-small sec2 line-clamp-3">{excerpt(p.body, 220)}</p>
                {p.rejection_reason && <p className="t-caption !text-[var(--danger-text)]">{p.rejection_reason}</p>}
              </div>
              <div className="row !flex-nowrap">
                {p.status !== "published" && (
                  <button type="button" className="btn-chunky btn-chunky--primary btn-chunky--sm" onClick={() => void approve(p)} disabled={busy === p.id}>
                    {busy === p.id ? <Spinner /> : <Check />} {t.moderation.approve}
                  </button>
                )}
                {p.status !== "rejected" && (
                  <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--sm" onClick={() => setRejecting(p)}>
                    <X /> {t.moderation.reject}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {list.hasMore && (
        <button type="button" className="btn-chunky btn-chunky--secondary" onClick={list.loadMore} disabled={list.loadingMore}>
          {t.common.loadMore}
        </button>
      )}
      <RejectModal
        open={rejecting !== null}
        title={t.moderation.reasonTitle}
        placeholder={t.moderation.reasonPh}
        minLength={3}
        onClose={() => setRejecting(null)}
        onSubmit={async (reason) => {
          if (!rejecting) return;
          try {
            await communityApi.rejectPost(rejecting.id, reason);
            list.update((items) => items.filter((x) => x.id !== rejecting.id));
            toast("success", t.moderation.rejectedDone);
            setRejecting(null);
          } catch (err) {
            toast("error", errorText(err, t.common.errorGeneric));
          }
        }}
      />
    </div>
  );
}

export function VerificationsQueue() {
  const { t, timeAgo } = useT();
  const { toast } = useGamification();
  const now = useNow();
  const [status, setStatus] = useState<VerificationStatus>("pending");
  const list = usePaginated<VerificationRequest>((page) => communityApi.modVerifications(status, page), `mod-ver-${status}`);
  const [rejecting, setRejecting] = useState<VerificationRequest | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  const approve = async (v: VerificationRequest) => {
    setBusy(v.id);
    try {
      await communityApi.approveVerification(v.id);
      list.update((items) => items.filter((x) => x.id !== v.id));
      toast("success", t.moderation.approved);
    } catch (err) {
      toast("error", errorText(err, t.common.errorGeneric));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid gap-4">
      <Segmented
        value={status}
        onChange={setStatus}
        options={(["pending", "approved", "rejected"] as VerificationStatus[]).map((s) => ({ value: s, label: t.moderation.statuses[s] }))}
      />
      {list.loading ? (
        <SkeletonList rows={3} />
      ) : list.error ? (
        <div className="card">
          <ErrorState message={errorText(list.error, t.common.errorGeneric)} onRetry={list.reload} />
        </div>
      ) : list.items.length === 0 ? (
        <div className="card">
          <EmptyState icon={Hourglass} title={t.moderation.queueEmpty} description={t.moderation.queueEmptyDesc} />
        </div>
      ) : (
        <div className="card overflow-hidden">
          {list.items.map((v) => (
            <div key={v.id} className="mod-row max-sm:!grid-cols-1">
              <div className="min-w-0 grid gap-1">
                <div className="row !gap-2 t-caption">
                  <b className="!text-[var(--text-primary)]">{v.user.display_name}</b>
                  <span>{v.user.email}</span>
                  <span>{now ? timeAgo(v.created_at, now) : ""}</span>
                </div>
                <div className="t-h4">{v.university_name}</div>
                <div className="t-small">{v.student_email}</div>
                {v.proof_text && <p className="t-small sec2 whitespace-pre-wrap">{v.proof_text}</p>}
                {v.review_note && <p className="t-caption">{v.review_note}</p>}
              </div>
              {v.status === "pending" && (
                <div className="row !flex-nowrap">
                  <button type="button" className="btn-chunky btn-chunky--primary btn-chunky--sm" onClick={() => void approve(v)} disabled={busy === v.id}>
                    {busy === v.id ? <Spinner /> : <Check />} {t.moderation.approve}
                  </button>
                  <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--sm" onClick={() => setRejecting(v)}>
                    <X /> {t.moderation.reject}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <RejectModal
        open={rejecting !== null}
        title={t.moderation.reasonTitle}
        placeholder={t.moderation.notePh}
        minLength={1}
        onClose={() => setRejecting(null)}
        onSubmit={async (note) => {
          if (!rejecting) return;
          try {
            await communityApi.rejectVerification(rejecting.id, note);
            list.update((items) => items.filter((x) => x.id !== rejecting.id));
            toast("success", t.moderation.rejectedDone);
            setRejecting(null);
          } catch (err) {
            toast("error", errorText(err, t.moderation.noteRequired));
          }
        }}
      />
    </div>
  );
}

export function ReportsQueue() {
  const { t, timeAgo, f } = useT();
  const { toast } = useGamification();
  const now = useNow();
  const list = usePaginated<ModerationReport>((page) => communityApi.modReports(false, page), "mod-reports");
  const [busy, setBusy] = useState<number | null>(null);

  const resolve = async (r: ModerationReport) => {
    setBusy(r.id);
    try {
      await communityApi.resolveReport(r.id);
      list.update((items) => items.filter((x) => x.id !== r.id));
      toast("success", t.moderation.resolved);
    } catch (err) {
      toast("error", errorText(err, t.common.errorGeneric));
    } finally {
      setBusy(null);
    }
  };

  if (list.loading) return <SkeletonList rows={3} />;
  if (list.error)
    return (
      <div className="card">
        <ErrorState message={errorText(list.error, t.common.errorGeneric)} onRetry={list.reload} />
      </div>
    );
  if (list.items.length === 0)
    return (
      <div className="card">
        <EmptyState icon={Flag} title={t.moderation.queueEmpty} description={t.moderation.queueEmptyDesc} />
      </div>
    );
  return (
    <div className="card overflow-hidden">
      {list.items.map((r) => (
        <div key={r.id} className="mod-row max-sm:!grid-cols-1">
          <div className="min-w-0 grid gap-1">
            <div className="row !gap-2 t-caption">
              <span className="pill pill--sm pill--danger">{t.community.reasons[r.reason] ?? r.reason}</span>
              <span>{f(t.moderation.reportedBy, { name: r.reporter.display_name })}</span>
              <span>{now ? timeAgo(r.created_at, now) : ""}</span>
            </div>
            <div className="t-h4">{r.post_title}</div>
            {r.details && <p className="t-small sec2">{r.details}</p>}
          </div>
          <div className="row !flex-nowrap">
            <Link href={`/dashboard/community/${r.post}`} className="btn-chunky btn-chunky--secondary btn-chunky--sm">
              <ExternalLink /> {t.moderation.openPost}
            </Link>
            <button type="button" className="btn-chunky btn-chunky--ghost btn-chunky--sm" onClick={() => void resolve(r)} disabled={busy === r.id}>
              {busy === r.id ? <Spinner /> : <Check />} {t.moderation.resolve}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

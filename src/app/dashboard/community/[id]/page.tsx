"use client";

import { ArrowLeft, CornerDownRight, Send, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { Markdown } from "@/components/community/Markdown";
import { AuthorLink, PostActions, PostMeta, PostStatusBanner, VerifiedBadge } from "@/components/community/PostCard";
import { isModerator } from "@/components/AppShell";
import { Avatar, EmptyState, ErrorState, Skeleton, SkeletonList, Spinner } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useGamification } from "@/context/GamificationContext";
import { useT } from "@/i18n";
import { ApiError, communityApi } from "@/lib/api";
import { errorText, useApi, useNow, usePaginated } from "@/lib/hooks";
import type { Comment } from "@/types/api";

function PostDetailInner() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const router = useRouter();
  const { t, f, timeAgo } = useT();
  const { profile } = useAuth();
  const { toast } = useGamification();
  const now = useNow();
  const post = useApi(() => communityApi.getPost(id), `post-${id}`);
  const comments = usePaginated<Comment>((page) => communityApi.comments(id, page), `comments-${id}`, post.data?.status === "published");
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [sending, setSending] = useState(false);

  const threads = useMemo(() => {
    const byId = new Map(comments.items.map((c) => [c.id, c]));
    const rootOf = (c: Comment): number => {
      let cur = c;
      let guard = 0;
      while (cur.parent && byId.has(cur.parent) && guard++ < 10) cur = byId.get(cur.parent)!;
      return cur.id;
    };
    const roots = comments.items.filter((c) => !c.parent || !byId.has(c.parent));
    return roots.map((r) => ({ root: r, replies: comments.items.filter((c) => c.id !== r.id && c.parent && rootOf(c) === r.id) }));
  }, [comments.items]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;
    setSending(true);
    try {
      const c = await communityApi.addComment(id, text, replyTo?.id ?? null);
      comments.update((items) => [...items, c]);
      post.mutate((p) => (p ? { ...p, comments_count: p.comments_count + 1 } : p));
      setBody("");
      setReplyTo(null);
    } catch (err) {
      toast("error", errorText(err, t.common.errorGeneric, t.community.errors));
    } finally {
      setSending(false);
    }
  };

  const removeComment = async (c: Comment) => {
    if (!window.confirm(t.community.deleteConfirm)) return;
    try {
      await communityApi.deleteComment(c.id);
      comments.update((items) => items.filter((x) => x.id !== c.id));
      post.mutate((p) => (p ? { ...p, comments_count: Math.max(0, p.comments_count - 1) } : p));
    } catch (err) {
      toast("error", errorText(err, t.common.errorGeneric));
    }
  };

  const renderComment = (c: Comment, reply = false) => {
    const isAuthor = post.data && c.author.id === post.data.author.id;
    return (
      <div key={c.id} className={reply ? "comment comment--reply" : "comment"}>
        <AuthorLink handle={c.author.handle} label={c.author.display_name}>
          <Avatar name={c.author.display_name} size="sm" src={c.author.avatar_url} frame={c.author.frame} />
        </AuthorLink>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <AuthorLink handle={c.author.handle} className="font-heading font-semibold text-[14px] truncate-1 hover:underline">
              {c.author.display_name}
            </AuthorLink>
            {isAuthor && <span className="pill pill--sm pill--ink">{t.community.author}</span>}
            {c.author.is_verified_student && <VerifiedBadge label={t.community.verified} />}
            <span className="t-caption">{now ? timeAgo(c.created_at, now) : ""}</span>
          </div>
          <p className="t-body mt-1 whitespace-pre-wrap break-words">{c.body}</p>
          <div className="row !gap-1 mt-1">
            <button type="button" className="icon-action !h-8 !text-[13px]" onClick={() => setReplyTo(c)}>
              <CornerDownRight className="!w-4 !h-4" /> {t.community.reply}
            </button>
            {(c.is_mine || isModerator(profile)) && (
              <button type="button" className="icon-action !h-8 !text-[13px]" onClick={() => void removeComment(c)} aria-label={t.common.delete}>
                <Trash2 className="!w-4 !h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const notFound = post.error instanceof ApiError && post.error.status === 404;

  return (
    <div className="grid gap-5 max-w-[760px] w-full">
      <Link href="/dashboard/community" className="btn-chunky btn-chunky--ghost btn-chunky--sm w-fit">
        <ArrowLeft /> {t.community.backToFeed}
      </Link>

      {post.error && !post.data ? (
        <div className="card">
          {notFound ? (
            <EmptyState title={t.community.notFound} />
          ) : (
            <ErrorState message={errorText(post.error, t.common.errorGeneric)} onRetry={post.reload} />
          )}
        </div>
      ) : !post.data ? (
        <div className="card card-pad grid gap-4" aria-busy="true">
          <div className="flex gap-3 items-center">
            <Skeleton circle className="w-10 h-10" />
            <Skeleton text className="w-40" />
          </div>
          <Skeleton className="h-8 w-3/4" />
          <Skeleton text />
          <Skeleton text />
          <Skeleton text className="w-2/3" />
        </div>
      ) : (
        <>
          <article className="card card-pad !p-6 grid gap-3">
            <PostMeta post={post.data} />
            <PostStatusBanner post={post.data} />
            <h1 className="t-h2 mt-1">{post.data.title}</h1>
            <Markdown source={post.data.body} className="t-body max-w-[var(--reading-max)] break-words" lang={post.data.language} />
            <div className="row !gap-1.5">
              <span className="pill pill--sm pill--ink">{t.community.langNames[post.data.language]}</span>
              {post.data.tags.map((tag) => (
                <Link key={tag.slug} href={`/dashboard/community?tag=${encodeURIComponent(tag.slug)}`} className="pill pill--sm">
                  #{tag.name}
                </Link>
              ))}
            </div>
            <PostActions
              post={post.data}
              onChange={(p) => post.mutate(() => p)}
              showComments={false}
              onDeleted={() => router.replace("/dashboard/community?tab=mine")}
            />
          </article>

          {post.data.status === "published" && (
            <section id="comments" className="card card-pad grid gap-2">
              <h2 className="t-h3">
                {t.community.comments} · {post.data.comments_count}
              </h2>
              <form onSubmit={submit} className="grid gap-2">
                {replyTo && (
                  <div className="pill w-fit">
                    {f(t.community.replyingTo, { name: replyTo.author.display_name })}
                    <button type="button" aria-label={t.common.cancel} onClick={() => setReplyTo(null)}>
                      <X />
                    </button>
                  </div>
                )}
                <div className="flex gap-2 items-end">
                  <textarea
                    className="textarea flex-1 !min-h-[48px]"
                    rows={2}
                    maxLength={3000}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder={t.community.commentPh}
                    aria-label={t.community.commentPh}
                  />
                  <button
                    type="submit"
                    className="btn-chunky btn-chunky--ink btn-chunky--icon"
                    disabled={sending || !body.trim()}
                    aria-label={t.common.send}
                  >
                    {sending ? <Spinner /> : <Send />}
                  </button>
                </div>
              </form>
              {comments.loading ? (
                <div className="grid gap-3 mt-2" aria-busy="true">
                  <Skeleton className="h-14" />
                  <Skeleton className="h-14" />
                </div>
              ) : comments.error ? (
                <ErrorState onRetry={comments.reload} />
              ) : threads.length === 0 ? (
                <p className="t-small sec2 py-4">{t.community.noComments}</p>
              ) : (
                <div className="divide-y-2 divide-[var(--border-muted)]">
                  {threads.map(({ root, replies }) => (
                    <div key={root.id}>
                      {renderComment(root)}
                      {replies.map((r) => renderComment(r, true))}
                    </div>
                  ))}
                </div>
              )}
              {comments.hasMore && (
                <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--sm" onClick={comments.loadMore} disabled={comments.loadingMore}>
                  {comments.loadingMore ? <Spinner /> : t.common.loadMore}
                </button>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

export default function PostDetailPage() {
  return (
    <Suspense fallback={<SkeletonList rows={2} height={200} />}>
      <PostDetailInner />
    </Suspense>
  );
}

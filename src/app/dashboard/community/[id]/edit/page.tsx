"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import { PostEditor } from "@/components/community/PostEditor";
import { ErrorState, SkeletonList } from "@/components/ui";
import { useT } from "@/i18n";
import { communityApi } from "@/lib/api";
import { errorText, useApi } from "@/lib/hooks";

function EditPostInner() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { t } = useT();
  const post = useApi(() => communityApi.getPost(id), `post-edit-${id}`);
  if (post.error && !post.data)
    return (
      <div className="card">
        <ErrorState message={errorText(post.error, t.common.errorGeneric)} onRetry={post.reload} />
      </div>
    );
  if (!post.data) return <SkeletonList rows={2} height={200} />;
  return <PostEditor key={post.data.id} initial={post.data} />;
}

export default function EditPostPage() {
  return (
    <Suspense fallback={<SkeletonList rows={2} height={200} />}>
      <EditPostInner />
    </Suspense>
  );
}

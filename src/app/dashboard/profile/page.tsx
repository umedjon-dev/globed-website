"use client";

import { Flame, Settings, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { PostCard } from "@/components/community/PostCard";
import { ProfileSkeleton, ProfileView } from "@/components/profile/ProfileView";
import { ErrorState, Skeleton } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useT } from "@/i18n";
import { communityApi, profileApi } from "@/lib/api";
import { errorText, useApi, usePaginated } from "@/lib/hooks";
import type { Post } from "@/types/api";

export default function ProfilePage() {
  const { t } = useT();
  const { profile } = useAuth();
  const handle = profile?.handle ?? "";
  const data = useApi(() => profileApi.publicProfile(handle), `own-profile-${handle}-${profile?.updated_at}`, Boolean(handle));
  const posts = usePaginated<Post>((page) => communityApi.listPosts({ mine: true, page, page_size: 3 }), "profile-posts");

  if (!profile) return null;

  return (
    <>
      <div className="row justify-end -mb-2">
        <Link href="/onboarding" className="btn-chunky btn-chunky--ghost btn-chunky--sm">
          <SlidersHorizontal /> {t.profile.editGoal}
        </Link>
        <Link href="/dashboard/settings" className="btn-chunky btn-chunky--ghost btn-chunky--sm btn-chunky--icon" aria-label={t.profile.settings}>
          <Settings />
        </Link>
      </div>
      {data.error && !data.data ? (
        <div className="card">
          <ErrorState message={errorText(data.error, t.common.errorGeneric)} onRetry={data.reload} />
        </div>
      ) : !data.data ? (
        <ProfileSkeleton />
      ) : (
        <ProfileView
          data={data.data}
          own
          isPro={profile.is_subscribed}
          extra={
            <section className="grid gap-3">
              <div className="between">
                <h2 className="t-h4">{t.profile.myPosts}</h2>
                <Link href="/dashboard/community?tab=mine" className="btn-chunky btn-chunky--ghost btn-chunky--sm">
                  {t.common.seeAll}
                </Link>
              </div>
              {posts.loading ? (
                <Skeleton className="h-[160px] !rounded-[14px]" />
              ) : posts.error ? (
                <div className="card">
                  <ErrorState onRetry={posts.reload} />
                </div>
              ) : posts.items.length === 0 ? (
                <div className="card card-pad t-small sec2 flex items-center gap-3">
                  <Flame className="w-5 h-5" /> {t.profile.noPosts}
                </div>
              ) : (
                posts.items.slice(0, 3).map((p) => (
                  <PostCard
                    key={p.id}
                    post={p}
                    onChange={(np) => posts.update((items) => items.map((x) => (x.id === np.id ? np : x)))}
                    onDeleted={() => posts.update((items) => items.filter((x) => x.id !== p.id))}
                  />
                ))
              )}
            </section>
          }
        />
      )}
    </>
  );
}

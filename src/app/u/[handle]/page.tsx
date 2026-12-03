"use client";

import { ArrowLeft, UserX } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { ProfileSkeleton, ProfileView } from "@/components/profile/ProfileView";
import { EmptyState, ErrorState, FullScreenLoader } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useT } from "@/i18n";
import { ApiError, profileApi } from "@/lib/api";
import { errorText, useApi } from "@/lib/hooks";

/** Public profile page — works for guests and signed-in users. */
function PublicProfile() {
  const { t } = useT();
  const params = useParams<{ handle: string }>();
  const handle = decodeURIComponent(params.handle ?? "").replace(/^@/, "");
  const { isLoading, isAuthenticated, profile } = useAuth();
  // wait for the session so the owner / staff get the full view of a private profile
  const data = useApi(() => profileApi.publicProfile(handle), `public-profile-${handle}-${isAuthenticated}`, !isLoading && Boolean(handle));
  const notFound = data.error instanceof ApiError && data.error.status === 404;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 w-full max-w-[1040px] mx-auto px-3 sm:px-6 py-5 sm:py-8 grid gap-4 content-start min-w-0">
        <Link href={isAuthenticated ? "/dashboard/community" : "/"} className="btn-chunky btn-chunky--ghost btn-chunky--sm justify-self-start">
          <ArrowLeft /> {isAuthenticated ? t.prof.backCommunity : t.common.back}
        </Link>
        {notFound ? (
          <div className="card">
            <EmptyState icon={UserX} title={t.prof.notFound} description={t.prof.notFoundText} />
          </div>
        ) : data.error && !data.data ? (
          <div className="card">
            <ErrorState message={errorText(data.error, t.common.errorGeneric)} onRetry={data.reload} />
          </div>
        ) : !data.data ? (
          <ProfileSkeleton />
        ) : (
          <ProfileView data={data.data} own={data.data.is_me} isPro={data.data.is_me ? profile?.is_subscribed : undefined} />
        )}
      </main>
    </div>
  );
}

export default function PublicProfilePage() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <PublicProfile />
    </Suspense>
  );
}

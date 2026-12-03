"use client";

import { BadgeCheck, Building2, Hourglass, PenLine, Search, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { PostCard } from "@/components/community/PostCard";
import { EmptyState, ErrorState, PageHeader, Segmented, SkeletonList, Spinner, Tabs } from "@/components/ui";
import { isModerator } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { useT } from "@/i18n";
import { communityApi } from "@/lib/api";
import { errorText, useApi, usePaginated, useUniversityOptions } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { CommunitySort, Locale, Post } from "@/types/api";
import { Select } from "@/components/ui/select";

type Tab = "feed" | "saved" | "mine";
const COUNTRIES = ["USA", "CHINA", "UK", "EUROPE", "OTHER"];
const LANGS: Locale[] = ["ru", "tg", "en"];

function CommunityFeed() {
  const { t, f, plural } = useT();
  const { profile } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const tab = (params.get("tab") as Tab) || "feed";
  const sort = (params.get("sort") as CommunitySort) || "new";
  const q = params.get("q") ?? "";
  const university = params.get("university") ?? "";
  const country = params.get("country") ?? "";
  const language = (params.get("language") as Locale | null) ?? "";
  const tag = params.get("tag") ?? "";
  const [searchInput, setSearchInput] = useState(q);

  const setParams = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  // debounce search → URL
  useEffect(() => {
    if (searchInput === q) return;
    const id = window.setTimeout(() => setParams({ q: searchInput.trim() }), 400);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const filtersActive = Boolean(q || university || country || language || tag);
  const key = JSON.stringify({ tab, sort, q, university, country, language, tag });
  const feed = usePaginated<Post>(
    (page) =>
      tab === "saved"
        ? communityApi.saved(page)
        : communityApi.listPosts({
            page,
            page_size: 20,
            sort,
            search: q || undefined,
            university: university ? Number(university) : undefined,
            country: country || undefined,
            language: language || undefined,
            tag: tag || undefined,
            mine: tab === "mine" || undefined,
          }),
    key
  );
  const tags = useApi(() => communityApi.tags(), "community-tags");
  const unis = useUniversityOptions();
  const verification = useApi(() => communityApi.verification(), "verification-state");

  const popular = useMemo(() => {
    const counts = new Map<number, { id: number; name: string; n: number }>();
    for (const p of feed.items) {
      if (!p.university) continue;
      const c = counts.get(p.university.id) ?? { id: p.university.id, name: p.university.name, n: 0 };
      c.n++;
      counts.set(p.university.id, c);
    }
    return [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 5);
  }, [feed.items]);

  const updatePost = (p: Post) => feed.update((items) => items.map((x) => (x.id === p.id ? p : x)));
  const removePost = (id: number) => feed.update((items) => items.filter((x) => x.id !== id));
  const canPost = Boolean(profile?.is_verified_student) || isModerator(profile);

  const emptyCopy =
    tab === "saved"
      ? { title: t.community.emptySavedTitle, desc: t.community.emptySavedDesc }
      : tab === "mine"
        ? { title: t.community.emptyMineTitle, desc: t.community.emptyMineDesc }
        : filtersActive
          ? { title: t.community.emptyFilteredTitle, desc: t.community.emptyFilteredDesc }
          : { title: t.community.emptyFeedTitle, desc: t.community.emptyFeedDesc };

  return (
    <>
      <PageHeader
        title={t.community.title}
        subtitle={t.community.subtitle}
        icon={Users}
        actions={
          <>
            {isModerator(profile) && (
              <Link href="/dashboard/community/moderation" className="btn-chunky btn-chunky--secondary">
                <Hourglass /> {t.nav.moderation}
              </Link>
            )}
            <Link href="/dashboard/community/new" className="btn-chunky btn-chunky--ink">
              <PenLine /> {t.community.write}
            </Link>
          </>
        }
      />

      <Tabs
        value={tab}
        onChange={(v) => setParams({ tab: v === "feed" ? "" : v })}
        label={t.community.title}
        options={[
          { value: "feed", label: t.community.tabFeed },
          { value: "saved", label: t.community.tabSaved },
          { value: "mine", label: t.community.tabMine },
        ]}
      />

      <div className="grid xl:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
        <div className="grid gap-4 min-w-0">
          {tab === "feed" && (
            <div className="card card-pad grid gap-3">
              <label className="relative block">
                <span className="sr-only">{t.common.search}</span>
                <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  className="input !pl-12"
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={t.community.searchPh}
                />
              </label>
              <div className="grid sm:grid-cols-3 gap-3">
                <Select<string>
                  aria-label={t.community.university}
                  value={university}
                  onChange={(v) => setParams({ university: v })}
                  loading={!unis.data}
                  options={[{ value: "", label: t.community.anyUniversity }, ...(unis.data ?? []).map((u) => ({ value: String(u.id), label: u.name, sub: u.city }))]}
                />
                <Select<string>
                  aria-label={t.community.country}
                  value={country}
                  onChange={(v) => setParams({ country: v })}
                  options={[{ value: "", label: t.community.anyCountry }, ...COUNTRIES.map((c) => ({ value: c, label: t.community.countries[c] }))]}
                />
                <Select<string>
                  aria-label={t.community.language}
                  value={language}
                  onChange={(v) => setParams({ language: v })}
                  options={[{ value: "", label: t.community.anyLanguage }, ...LANGS.map((l) => ({ value: l, label: t.community.langNames[l] }))]}
                />
              </div>
              <div className="between flex-wrap">
                <Segmented
                  value={sort}
                  onChange={(v) => setParams({ sort: v === "new" ? "" : v })}
                  label={t.community.sortNew}
                  options={[
                    { value: "new" as CommunitySort, label: t.community.sortNew },
                    { value: "top" as CommunitySort, label: t.community.sortTop },
                    { value: "trending" as CommunitySort, label: t.community.sortTrending },
                  ]}
                />
                {filtersActive && (
                  <button
                    type="button"
                    className="btn-chunky btn-chunky--ghost btn-chunky--sm"
                    onClick={() => {
                      setSearchInput("");
                      setParams({ q: "", university: "", country: "", language: "", tag: "" });
                    }}
                  >
                    <X /> {t.common.resetFilters}
                  </button>
                )}
              </div>
              {tags.data && tags.data.length > 0 && (
                <div className="chip-scroll" role="group" aria-label={t.community.tags}>
                  {tags.data.map((tg) => (
                    <button
                      key={tg.slug}
                      type="button"
                      className={cn("chip shrink-0", tag === tg.slug && "is-selected")}
                      aria-pressed={tag === tg.slug}
                      onClick={() => setParams({ tag: tag === tg.slug ? "" : tg.slug })}
                    >
                      #{tg.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {feed.loading ? (
            <SkeletonList rows={3} height={180} />
          ) : feed.error ? (
            <div className="card">
              <ErrorState message={errorText(feed.error, t.common.errorGeneric, undefined, t.common.networkError)} onRetry={feed.reload} />
            </div>
          ) : feed.items.length === 0 ? (
            <div className="card">
              <EmptyState
                title={emptyCopy.title}
                description={emptyCopy.desc}
                action={
                  <>
                    {filtersActive && tab === "feed" && (
                      <button
                        type="button"
                        className="btn-chunky btn-chunky--secondary btn-chunky--sm"
                        onClick={() => {
                          setSearchInput("");
                          setParams({ q: "", university: "", country: "", language: "", tag: "" });
                        }}
                      >
                        {t.common.resetFilters}
                      </button>
                    )}
                    {tab !== "saved" && (
                      <Link href="/dashboard/community/new" className="btn-chunky btn-chunky--ink btn-chunky--sm">
                        {t.community.write}
                      </Link>
                    )}
                  </>
                }
              />
            </div>
          ) : (
            <div className="grid gap-4 max-w-[var(--reading-max)] w-full">
              {feed.items.map((p) => (
                <PostCard key={p.id} post={p} onChange={updatePost} onDeleted={() => removePost(p.id)} />
              ))}
              {feed.hasMore && (
                <button
                  type="button"
                  className="btn-chunky btn-chunky--secondary btn-chunky--block"
                  onClick={feed.loadMore}
                  disabled={feed.loadingMore}
                >
                  {feed.loadingMore ? <Spinner /> : t.common.loadMore}
                </button>
              )}
            </div>
          )}
        </div>

        <aside className="grid gap-5 min-w-0 [&>*]:min-w-0">
          {!canPost && (
            <div className="card card-pad grid gap-2">
              {verification.data?.latest_request?.status === "pending" ? (
                <>
                  <Hourglass className="w-10 h-10 text-[var(--mod)]" />
                  <p className="t-small">{t.community.verifyPendingCard}</p>
                </>
              ) : (
                <>
                  <span className="w-12 h-12 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)] grid place-items-center">
                    <BadgeCheck className="w-6 h-6" />
                  </span>
                  <div className="t-h4 mt-1">{t.community.verifyCardTitle}</div>
                  <p className="t-small sec2">{t.community.verifyCardDesc}</p>
                  <Link href="/dashboard/community/verify" className="btn-chunky btn-chunky--primary btn-chunky--block mt-2">
                    <BadgeCheck /> {t.community.verifyCardCta}
                  </Link>
                </>
              )}
            </div>
          )}
          {popular.length > 0 && (
            <div className="card card-pad">
              <div className="t-h4 mb-2">{t.community.popularUnis}</div>
              <ul className="grid gap-1">
                {popular.map((u) => (
                  <li key={u.id} className="min-w-0">
                    <button
                      type="button"
                      title={u.name}
                      className={cn("side-nav__item !h-11 w-full min-w-0", university === String(u.id) && "is-active")}
                      onClick={() => setParams({ university: university === String(u.id) ? "" : String(u.id), tab: "" })}
                    >
                      <Building2 className="!w-5 !h-5" />
                      <span className="flex-1 min-w-0 truncate">{u.name}</span>
                      <span className="t-caption shrink-0">
                        {u.n} {plural(u.n, t.community.postsCount)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {feed.count > 0 && (
            <p className="t-caption px-1">{f("{n}", { n: feed.count })} {plural(feed.count, t.community.postsCount)}</p>
          )}
        </aside>
      </div>
    </>
  );
}

export default function CommunityPage() {
  return (
    <Suspense fallback={<SkeletonList rows={3} height={180} />}>
      <CommunityFeed />
    </Suspense>
  );
}

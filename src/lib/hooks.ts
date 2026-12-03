"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError, universitiesApi } from "@/lib/api";

/* ---------------------------------------------------------------------
   useApi — keyed fetch with loading / error / reload and stale data.
   `key` identifies the request: whenever it changes the fetcher re-runs.
   Loading is derived (no synchronous setState inside effects).
   --------------------------------------------------------------------- */
interface ApiState<T> {
  key: string | null;
  data: T | undefined;
  error: unknown;
}

export interface UseApiResult<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  reload: () => void;
  mutate: (updater: (prev: T | undefined) => T | undefined) => void;
}

export function useApi<T>(fetcher: () => Promise<T>, key: string, enabled = true): UseApiResult<T> {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<ApiState<T>>({ key: null, data: undefined, error: undefined });
  const fullKey = `${key}#${nonce}`;

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    fetcher().then(
      (data) => {
        if (active) setState({ key: fullKey, data, error: undefined });
      },
      (error: unknown) => {
        if (active) setState((s) => ({ key: fullKey, data: s.data, error }));
      }
    );
    return () => {
      active = false;
    };
    // The key fully describes the request; the fetcher closure is intentionally not a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullKey, enabled]);

  const loading = enabled && state.key !== fullKey;
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const mutate = useCallback(
    (updater: (prev: T | undefined) => T | undefined) => setState((s) => ({ ...s, data: updater(s.data) })),
    []
  );

  return { data: state.data, error: loading ? undefined : state.error, loading, reload, mutate };
}

/* ---------------------------------------------------------------------
   useNow — shared ticking clock (ms), safe for render (no Date.now() in render).
   --------------------------------------------------------------------- */
let nowValue = 0;
const nowListeners = new Set<() => void>();
let nowTimer: ReturnType<typeof setInterval> | null = null;

function subscribeNow(fn: () => void) {
  nowListeners.add(fn);
  if (!nowTimer) {
    nowValue = Date.now();
    nowTimer = setInterval(() => {
      nowValue = Date.now();
      nowListeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    nowListeners.delete(fn);
    if (nowListeners.size === 0 && nowTimer) {
      clearInterval(nowTimer);
      nowTimer = null;
    }
  };
}

function getNow() {
  if (!nowTimer) nowValue = Date.now();
  return nowValue;
}

/** Current time in ms, updated every second. Returns 0 during SSR/hydration. */
export function useNow(): number {
  return useSyncExternalStore(subscribeNow, getNow, () => 0);
}

/** Splits a duration into d/h/m/s. */
export function splitDuration(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    d: Math.floor(total / 86400),
    h: Math.floor((total % 86400) / 3600),
    m: Math.floor((total % 3600) / 60),
    s: total % 60,
  };
}

/* ---------------------------------------------------------------------
   Motion preference: OS prefers-reduced-motion OR user toggle (html[data-motion=off]).
   --------------------------------------------------------------------- */
const MOTION_KEY = "globed_motion";
const motionListeners = new Set<() => void>();

function subscribeMotion(fn: () => void) {
  motionListeners.add(fn);
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", fn);
  return () => {
    motionListeners.delete(fn);
    mq.removeEventListener("change", fn);
  };
}

function getMotionOff(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.localStorage.getItem(MOTION_KEY) === "off" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function getUserMotionOff(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(MOTION_KEY) === "off";
}

export function setUserMotion(enabled: boolean) {
  window.localStorage.setItem(MOTION_KEY, enabled ? "on" : "off");
  document.documentElement.dataset.motion = enabled ? "on" : "off";
  motionListeners.forEach((l) => l());
}

/** True when animations should be skipped. */
export function useReducedMotionPref(): boolean {
  return useSyncExternalStore(subscribeMotion, getMotionOff, () => false);
}

/** True when the user switched "Sounds & animations" off in settings. */
export function useUserMotionOff(): boolean {
  return useSyncExternalStore(subscribeMotion, getUserMotionOff, () => false);
}

/** Apply the stored motion preference to <html> once on the client. */
export function useApplyMotionAttr() {
  useEffect(() => {
    document.documentElement.dataset.motion = getUserMotionOff() ? "off" : "on";
  }, []);
}

/* ---------------------------------------------------------------------
   Error helpers
   --------------------------------------------------------------------- */
export function errorCode(err: unknown): string | undefined {
  return err instanceof ApiError ? err.code : undefined;
}

/** Human message: maps known business `code`s via `codes`, falls back to the server `detail`. */
export function errorText(
  err: unknown,
  fallback: string,
  codes?: Record<string, string>,
  network?: string
): string {
  if (err instanceof ApiError) {
    if (err.code && codes && codes[err.code]) return codes[err.code];
    if (err.status === 0 && network) return network;
    return err.message || fallback;
  }
  return fallback;
}

/** "2 d 14 h" / "6 h 41 min" / "12 min" using localized unit suffixes. */
export function formatDuration(ms: number, units: { d: string; h: string; m: string }): string {
  const { d, h, m } = splitDuration(ms);
  if (d > 0) return `${d} ${units.d} ${h} ${units.h}`;
  if (h > 0) return `${h} ${units.h} ${m} ${units.m}`;
  return `${Math.max(1, m)} ${units.m}`;
}

/* ---------------------------------------------------------------------
   usePaginated — DRF page-number pagination with "load more".
   --------------------------------------------------------------------- */
interface PageState<T> {
  key: string | null;
  items: T[];
  page: number;
  count: number;
  hasMore: boolean;
  error: unknown;
}

export interface UsePaginatedResult<T> {
  items: T[];
  count: number;
  loading: boolean;
  loadingMore: boolean;
  error: unknown;
  hasMore: boolean;
  loadMore: () => void;
  reload: () => void;
  update: (fn: (items: T[]) => T[]) => void;
}

export function usePaginated<T>(
  fetchPage: (page: number) => Promise<{ results: T[]; next: string | null; count: number }>,
  key: string,
  enabled = true
): UsePaginatedResult<T> {
  const [nonce, setNonce] = useState(0);
  const fullKey = `${key}#${nonce}`;
  const [state, setState] = useState<PageState<T>>({ key: null, items: [], page: 0, count: 0, hasMore: false, error: undefined });
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    fetchPage(1).then(
      (res) => {
        if (active)
          setState({ key: fullKey, items: res.results, page: 1, count: res.count, hasMore: Boolean(res.next), error: undefined });
      },
      (error: unknown) => {
        if (active) setState({ key: fullKey, items: [], page: 0, count: 0, hasMore: false, error });
      }
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullKey, enabled]);

  const loading = enabled && state.key !== fullKey;

  const loadMore = () => {
    if (loading || loadingMore || !state.hasMore) return;
    const pageKey = state.key;
    setLoadingMore(true);
    fetchPage(state.page + 1)
      .then((res) => {
        setState((s) =>
          s.key !== pageKey
            ? s
            : { ...s, items: [...s.items, ...res.results], page: s.page + 1, count: res.count, hasMore: Boolean(res.next) }
        );
      })
      .catch(() => {})
      .finally(() => setLoadingMore(false));
  };

  return {
    items: loading ? [] : state.items,
    count: state.count,
    loading,
    loadingMore,
    error: loading ? undefined : state.error,
    hasMore: state.hasMore,
    loadMore,
    reload: () => setNonce((n) => n + 1),
    update: (fn) => setState((s) => ({ ...s, items: fn(s.items) })),
  };
}

/* ---------------------------------------------------------------------
   Universities list (first pages) for selects / filters.
   --------------------------------------------------------------------- */
export function useUniversityOptions() {
  return useApi(async () => {
    const first = await universitiesApi.list({ ordering: "name" });
    let all = first.results;
    let page = 2;
    let next = first.next;
    while (next && page <= 5) {
      const res = await universitiesApi.list({ ordering: "name", page });
      all = [...all, ...res.results];
      next = res.next;
      page++;
    }
    return all;
  }, "universities-options");
}

/* ---------------------------------------------------------------------
   useRedirectIfAuthenticated — for public pages (/, /login, /register).
   Once the initial session check finishes, a signed-in user is sent to
   /dashboard (or /onboarding if it is not finished). Only the *initial*
   state is considered, so a fresh login/registration on the page keeps
   its own navigation (e.g. register → /verify-email).
   --------------------------------------------------------------------- */
const noopSubscribe = () => () => {};
/** True on the client when a session token is stored (false during SSR / hydration). */
export function useHasStoredToken(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => Boolean(window.localStorage.getItem("globed_access_token")),
    () => false
  );
}

/** Same-origin relative path from `?next=` (prevents open redirects). */
export function safeNext(raw: string | null | undefined, fallback = "/dashboard"): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  return raw;
}

/** Returns `true` while the page must not be shown: the session is still being checked
 *  (only when a token exists) or a signed-in user is being redirected away. Render a loader then. */
export function useRedirectIfAuthenticated(): boolean {
  const { profile, isLoading } = useAuth();
  const router = useRouter();
  const hasToken = useHasStoredToken();
  const [decided, setDecided] = useState(false);
  const redirecting = !decided && !isLoading && Boolean(profile);

  useEffect(() => {
    if (decided || isLoading) return;
    if (profile) {
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(profile.onboarding_completed ? safeNext(next) : "/onboarding");
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot latch after the initial auth check
    else setDecided(true);
  }, [decided, isLoading, profile, router]);

  return redirecting || (!decided && isLoading && hasToken);
}

/* ---------------------------------------------------------------------
   Library meta labels in the UI language (backend labels are English).
   --------------------------------------------------------------------- */
type MetaOpt = { value: string; label: string };
export function localizeLibraryMeta<
  M extends { subjects: MetaOpt[]; levels: MetaOpt[]; languages: MetaOpt[]; resource_types: MetaOpt[] },
>(
  meta: M | undefined,
  libx: { subjects: Record<string, string>; levels: Record<string, string>; languages: Record<string, string>; types: Record<string, string> }
): M | undefined {
  if (!meta) return meta;
  const tr = (list: MetaOpt[], map: Record<string, string>) => list.map((o) => ({ ...o, label: map[o.value] ?? o.label }));
  return {
    ...meta,
    subjects: tr(meta.subjects, libx.subjects),
    levels: tr(meta.levels, libx.levels),
    languages: tr(meta.languages, libx.languages),
    resource_types: tr(meta.resource_types, libx.types),
  };
}

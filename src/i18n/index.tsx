"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useAuth } from "@/context/AuthContext";
import { authApi } from "@/lib/api";
import type { Locale } from "@/types/api";
import { en, type Dict } from "./en";
import { ru } from "./ru";
import { tg } from "./tg";

export type { Dict };
export const LOCALES: Locale[] = ["ru", "tg", "en"];
export const DICTS: Record<Locale, Dict> = { en, ru, tg };
const STORAGE_KEY = "globed_locale";
const DEFAULT_LOCALE: Locale = "ru";

function isLocale(v: unknown): v is Locale {
  return v === "en" || v === "ru" || v === "tg";
}

/* ---------- tiny external store over localStorage ---------- */
const listeners = new Set<() => void>();
function readLocale(): Locale {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  const v = window.localStorage.getItem(STORAGE_KEY);
  return isLocale(v) ? v : DEFAULT_LOCALE;
}
function writeLocale(l: Locale) {
  window.localStorage.setItem(STORAGE_KEY, l);
  listeners.forEach((fn) => fn());
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) fn();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

/** Replace {name} placeholders. */
export function format(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Pick a plural form. ru: [one, few, many]; en: [one, other]; tg: [single form]. */
export function pluralize(locale: Locale, n: number, forms: readonly string[]): string {
  if (forms.length === 0) return "";
  const abs = Math.abs(n);
  if (locale === "ru" && forms.length >= 3) {
    const m10 = abs % 10;
    const m100 = abs % 100;
    if (m10 === 1 && m100 !== 11) return forms[0];
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return forms[1];
    return forms[2];
  }
  if (locale === "en" && forms.length >= 2) return abs === 1 ? forms[0] : forms[1];
  return forms[0];
}

/** BCP-47 tag used for Intl date/number formatting. Tajik falls back to Russian formats where ICU lacks data. */
export function intlLocale(locale: Locale): string {
  return locale === "en" ? "en-GB" : locale === "tg" ? "tg-TJ" : "ru-RU";
}

interface I18nValue {
  locale: Locale;
  t: Dict;
  setLocale: (l: Locale) => void;
  f: (template: string, vars?: Record<string, string | number>) => string;
  plural: (n: number, forms: readonly string[]) => string;
  formatDate: (iso: string | null | undefined, opts?: Intl.DateTimeFormatOptions) => string;
  formatNumber: (n: number) => string;
  timeAgo: (iso: string, now?: number) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const locale = useSyncExternalStore(subscribe, readLocale, () => DEFAULT_LOCALE);
  const { profile, setProfile } = useAuth();
  const syncedProfileId = useRef<number | null>(null);

  // Adopt the language saved in the profile once per login (server is the source of truth across devices).
  useEffect(() => {
    if (!profile) {
      syncedProfileId.current = null;
      return;
    }
    if (syncedProfileId.current === profile.id) return;
    syncedProfileId.current = profile.id;
    if (isLocale(profile.preferred_language) && profile.preferred_language !== readLocale()) {
      writeLocale(profile.preferred_language);
    }
  }, [profile]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback(
    (l: Locale) => {
      writeLocale(l);
      if (profile && profile.preferred_language !== l) {
        authApi
          .updateProfile({ preferred_language: l })
          .then((p) => setProfile(p))
          .catch(() => {});
      }
    },
    [profile, setProfile]
  );

  const value = useMemo<I18nValue>(() => {
    const t = DICTS[locale];
    const tag = intlLocale(locale);
    const safeDate = (d: Date, opts: Intl.DateTimeFormatOptions) => {
      try {
        return new Intl.DateTimeFormat(tag, opts).format(d);
      } catch {
        return new Intl.DateTimeFormat("ru-RU", opts).format(d);
      }
    };
    return {
      locale,
      t,
      setLocale,
      f: format,
      plural: (n, forms) => pluralize(locale, n, forms),
      formatDate: (iso, opts = { day: "numeric", month: "short", year: "numeric" }) => {
        if (!iso) return "";
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return "";
        return safeDate(d, opts);
      },
      formatNumber: (n) => {
        try {
          return new Intl.NumberFormat(tag).format(n);
        } catch {
          return String(n);
        }
      },
      timeAgo: (iso, now) => {
        const ts = new Date(iso).getTime();
        const base = now ?? ts;
        const diff = Math.max(0, Math.round((base - ts) / 1000));
        if (diff < 60) return t.time.justNow;
        if (diff < 3600) return format(t.time.minutesAgo, { n: Math.floor(diff / 60) });
        if (diff < 86400) return format(t.time.hoursAgo, { n: Math.floor(diff / 3600) });
        if (diff < 86400 * 7) return format(t.time.daysAgo, { n: Math.floor(diff / 86400) });
        return safeDate(new Date(ts), { day: "numeric", month: "short" });
      },
    };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useT(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useT must be used within I18nProvider");
  return ctx;
}

/** Current locale without the provider (e.g. for non-React code). */
export function getStoredLocale(): Locale {
  return readLocale();
}

type GameEntry = { title: string; desc: string };
/** Localised quest title/description by template code (falls back to the server text for custom quests). */
export function questText(t: Dict, q: { code: string; title: string; description: string }): GameEntry {
  return (t.gameText.quests as Record<string, GameEntry>)[q.code] ?? { title: q.title, desc: q.description };
}
/** Localised achievement title/description by code (falls back to the server text). */
export function achievementText(t: Dict, a: { code: string; title: string; description: string }): GameEntry {
  return (t.gameText.achievements as Record<string, GameEntry>)[a.code] ?? { title: a.title, desc: a.description };
}

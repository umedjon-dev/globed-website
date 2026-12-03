"use client";

import { Check, Crown, Settings, Trash2, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useState, useSyncExternalStore } from "react";
import { ErrorState, Modal, PageHeader, Segmented, Skeleton, Spinner, Switch } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useGamification } from "@/context/GamificationContext";
import { DICTS, LOCALES, useT } from "@/i18n";
import { ApiError, authApi, gamificationApi, profileApi } from "@/lib/api";
import { errorText, setUserMotion, useApi, useUserMotionOff } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { Purchase } from "@/types/api";
import { TARGET_MAX, TARGET_MIN, TargetUniversityPicker } from "@/components/targets/TargetUniversityPicker";

const emptySubscribe = () => () => {};
const intlWithZones = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
const TIMEZONES: string[] =
  typeof intlWithZones.supportedValuesOf === "function"
    ? intlWithZones.supportedValuesOf("timeZone")
    : ["Asia/Dushanbe", "Asia/Tashkent", "Asia/Almaty", "Europe/Moscow", "Asia/Shanghai", "America/New_York", "Europe/London", "UTC"];

function GeneralSection() {
  const { t, locale, setLocale } = useT();
  const { profile, setProfile } = useAuth();
  const { summary, refreshSummary, toast } = useGamification();
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const motionOff = useUserMotionOff();
  const [tz, setTz] = useState(profile?.timezone ?? "Asia/Dushanbe");
  const [tzError, setTzError] = useState<string | null>(null);
  const [savingTz, setSavingTz] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);

  const saveTz = async () => {
    setSavingTz(true);
    setTzError(null);
    try {
      const p = await authApi.updateProfile({ timezone: tz.trim() });
      setProfile(p);
      toast("success", t.settings.saved);
      void refreshSummary();
    } catch (err) {
      setTzError(err instanceof ApiError && err.fieldError("timezone") ? t.settings.timezoneInvalid : errorText(err, t.common.errorGeneric));
    } finally {
      setSavingTz(false);
    }
  };

  const setGoal = async (g: number) => {
    setSavingGoal(true);
    try {
      await gamificationApi.setDailyGoal(g);
      await refreshSummary();
      toast("success", t.streak.goalSaved);
    } catch (err) {
      toast("error", errorText(err, t.common.errorGeneric));
    } finally {
      setSavingGoal(false);
    }
  };

  return (
    <section className="card card-pad grid gap-6">
      <h2 className="t-h3">{t.settings.general}</h2>
      <div className="grid gap-2">
        <span className="field-label !mb-0">{t.settings.language}</span>
        <Segmented
          value={locale}
          onChange={setLocale}
          label={t.settings.language}
          options={LOCALES.map((l) => ({ value: l, label: <span lang={l}>{DICTS[l].langName}</span> }))}
        />
        <span className="field-hint !mt-0">{t.settings.languageHint}</span>
      </div>
      <div className="grid gap-2">
        <span className="field-label !mb-0">{t.settings.theme}</span>
        <Segmented
          value={mounted ? theme ?? "system" : "system"}
          onChange={(v) => setTheme(v)}
          label={t.settings.theme}
          options={[
            { value: "light", label: t.settings.themeLight },
            { value: "dark", label: t.settings.themeDark },
            { value: "system", label: t.settings.themeSystem },
          ]}
        />
      </div>
      <div className="grid gap-2">
        <span className="field-label !mb-0">{t.settings.dailyGoal}</span>
        {summary ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" role="radiogroup" aria-label={t.settings.dailyGoal}>
            {summary.daily_goal.options.map((g, i) => (
              <button
                key={g}
                type="button"
                role="radio"
                aria-checked={summary.daily_goal.goal === g}
                disabled={savingGoal}
                className={cn("option !flex-col !items-start !gap-0", summary.daily_goal.goal === g && "is-selected")}
                onClick={() => summary.daily_goal.goal !== g && void setGoal(g)}
              >
                <b className="font-heading">{g} XP</b>
                <span className="t-caption">{t.streak.goalLabels[i]}</span>
              </button>
            ))}
          </div>
        ) : (
          <Skeleton className="h-[64px]" />
        )}
      </div>
      <div className="grid gap-2">
        <label htmlFor="tz" className="field-label !mb-0">
          {t.settings.timezone}
        </label>
        <div className="flex gap-2">
          <input id="tz" className={cn("input", tzError && "is-error")} list="tz-list" value={tz} onChange={(e) => setTz(e.target.value)} />
          {mounted && (
            <datalist id="tz-list">
              {TIMEZONES.map((z) => (
                <option key={z} value={z} />
              ))}
            </datalist>
          )}
          <button type="button" className="btn-chunky btn-chunky--secondary" onClick={() => void saveTz()} disabled={savingTz || tz === profile?.timezone}>
            {savingTz ? <Spinner /> : t.common.save}
          </button>
        </div>
        {tzError ? <span className="field-error !mt-0">{tzError}</span> : <span className="field-hint !mt-0">{t.settings.timezoneHint}</span>}
      </div>
      <div className="between">
        <div>
          <div className="field-label !mb-0">{t.settings.motion}</div>
          <div className="field-hint !mt-1">{t.settings.motionHint}</div>
        </div>
        <Switch checked={!motionOff} onChange={(v) => setUserMotion(v)} label={t.settings.motion} />
      </div>
    </section>
  );
}

function SubscriptionSection() {
  const { t, f, plural, formatDate } = useT();
  const { profile, refreshProfile } = useAuth();
  const { toast } = useGamification();
  const plans = useApi(() => authApi.getPlans(), "plans");
  const purchases = useApi(() => authApi.listPurchases(), "purchases");
  const [selected, setSelected] = useState("pro-6m");
  const [creating, setCreating] = useState(false);
  const [cancelling, setCancelling] = useState<number | null>(null);

  const plan = plans.data?.find((p) => p.code === selected) ?? plans.data?.[0];
  const pending = purchases.data?.filter((p) => p.status === "pending_payment") ?? [];

  const create = async () => {
    if (!plan) return;
    setCreating(true);
    try {
      const p = await authApi.createPurchase(plan.code);
      purchases.mutate((list) => [p, ...(list ?? [])]);
      toast("success", t.settings.orderCreated);
    } catch (err) {
      toast("error", errorText(err, t.common.errorGeneric));
    } finally {
      setCreating(false);
    }
  };

  const cancel = async (p: Purchase) => {
    setCancelling(p.id);
    try {
      const res = await authApi.cancelPurchase(p.id);
      purchases.mutate((list) => list?.map((x) => (x.id === res.id ? res : x)));
      toast("success", t.settings.orderCancelled);
      void refreshProfile();
    } catch (err) {
      toast("error", errorText(err, t.common.errorGeneric));
    } finally {
      setCancelling(null);
    }
  };

  const statusPill = (s: Purchase["status"]) =>
    s === "active" ? "pill--accent" : s === "pending_payment" ? "pill--xp" : s === "cancelled" ? "pill--danger" : "";

  return (
    <section id="subscription" className="card card-pad grid gap-5 scroll-mt-24">
      <div className="between">
        <h2 className="t-h3">{t.settings.subscription}</h2>
        {profile?.is_subscribed && (
          <span className="pro-badge">
            <Crown className="w-3.5 h-3.5" fill="currentColor" /> PRO
          </span>
        )}
      </div>
      {profile?.is_subscribed && (
        <div className="banner banner--info t-small">
          <Crown className="w-5 h-5" />
          {profile.subscription_expires_at
            ? f(t.settings.proActiveUntil, { date: formatDate(profile.subscription_expires_at, { day: "numeric", month: "long", year: "numeric" }) })
            : t.settings.proActive}
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        {[
          { title: t.settings.freeTitle, items: t.settings.freeFeatures, pro: false },
          { title: t.settings.proTitle, items: t.settings.proFeatures, pro: true },
        ].map((col) => (
          <div key={col.title} className={cn("card card--flat card-pad", col.pro && "card--inverse")}>
            <div className="t-h4 mb-2 flex items-center gap-2">
              {col.pro && <Crown className="w-5 h-5 text-[var(--xp)]" fill="currentColor" />}
              {col.title}
            </div>
            <ul className="grid gap-2 t-small">
              {col.items.map((it) => (
                <li key={it} className="flex gap-2">
                  <Check className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent)]" strokeWidth={3} />
                  {it}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <p className="t-caption">{t.settings.prepaid}</p>
      {plans.error && !plans.data ? (
        <ErrorState message={errorText(plans.error, t.common.errorGeneric)} onRetry={plans.reload} />
      ) : !plans.data ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[130px] !rounded-[16px]" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2" role="radiogroup" aria-label={t.settings.subscription}>
            {plans.data.map((p) => (
              <button
                key={p.code}
                type="button"
                role="radio"
                aria-checked={plan?.code === p.code}
                className={cn("option plan", plan?.code === p.code && "is-selected")}
                onClick={() => setSelected(p.code)}
              >
                {p.discount_percent > 0 && (
                  <span className={cn("pill pill--sm save", p.code === "pro-6m" ? "pill--ink" : "pill--accent")}>
                    {p.code === "pro-6m" ? `${t.settings.popular} · ` : ""}
                    {f(t.settings.saveP, { n: p.discount_percent })}
                  </span>
                )}
                <b className="font-heading text-[17px]">
                  {p.months} {plural(p.months, t.settings.months)}
                </b>
                <span className="t-h3 num">${p.price_usd}</span>
                <span className="t-caption">{f(t.settings.perMonth, { p: p.price_per_month_usd })}</span>
              </button>
            ))}
          </div>
          <button type="button" className="btn-chunky btn-chunky--gold btn-chunky--lg w-full sm:w-fit" onClick={() => void create()} disabled={creating || !plan}>
            {creating ? <Spinner /> : <Crown fill="currentColor" />}
            {creating ? t.settings.creating : plan ? (profile?.is_subscribed ? t.settings.extend : f(t.settings.pay, { p: plan.price_usd })) : ""}
          </button>
        </>
      )}

      <div className="grid gap-3">
        <h3 className="t-h4">{t.settings.purchases}</h3>
        {purchases.error && !purchases.data ? (
          <ErrorState onRetry={purchases.reload} />
        ) : !purchases.data ? (
          <Skeleton className="h-[64px]" />
        ) : purchases.data.length === 0 ? (
          <p className="t-small sec2">{t.settings.noPurchases}</p>
        ) : (
          <div className="grid gap-3">
            {pending.length > 0 && <div className="banner banner--pending t-small">{t.settings.payInstructions}</div>}
            {purchases.data.map((p) => (
              <div key={p.id} className="card card--flat card-pad !py-4 between flex-wrap">
                <div className="grid gap-1">
                  <div className="row !gap-2">
                    <b className="font-heading">
                      {p.months} {plural(p.months, t.settings.months)} · ${p.price_usd}
                    </b>
                    <span className={cn("pill pill--sm", statusPill(p.status))}>{t.settings.status[p.status] ?? p.status}</span>
                  </div>
                  <span className="t-caption">
                    {t.settings.paymentRef}: <code className="font-[family-name:var(--font-code)] select-all">{p.payment_reference}</code>
                    {p.expires_at ? ` · ${f(t.settings.expires, { date: formatDate(p.expires_at) })}` : ` · ${formatDate(p.created_at)}`}
                  </span>
                </div>
                {p.status === "pending_payment" && (
                  <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--sm" onClick={() => void cancel(p)} disabled={cancelling === p.id}>
                    {cancelling === p.id ? <Spinner /> : null} {t.settings.cancelOrder}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function DangerZone() {
  const { t, f } = useT();
  const { logout } = useAuth();
  const { summary } = useGamification();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [googleOnly, setGoogleOnly] = useState(false);
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirmWord = t.settings.confirmWord;
  const ready = word.trim() === confirmWord && (googleOnly || password.length > 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      await authApi.deleteAccount(googleOnly ? { confirm: "DELETE" } : { password });
      logout();
      router.replace("/");
    } catch (err) {
      setError(errorText(err, t.common.errorGeneric));
      setBusy(false);
    }
  };

  return (
    <section className="card card-pad grid gap-3 !border-[var(--danger)]">
      <h2 className="t-h3 !text-[var(--danger-text)]">{t.settings.danger}</h2>
      <p className="t-small sec2 max-w-[620px]">{t.settings.dangerDesc}</p>
      <button type="button" className="btn-chunky btn-chunky--danger w-fit" onClick={() => setOpen(true)}>
        <Trash2 /> {t.settings.deleteAccount}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} label={t.settings.deleteTitle} alert dismissible={!busy}>
        <form onSubmit={submit} className="grid gap-4 text-left">
          <span className="error-state__icon mx-auto">
            <TriangleAlert className="w-7 h-7" />
          </span>
          <h2 className="t-h2 text-center">{t.settings.deleteTitle}</h2>
          <p className="t-small sec2 text-center">
            {f(t.settings.deleteLoses, {
              streak: summary?.streak.current ?? 0,
              gems: summary?.gems ?? 0,
              xp: summary?.xp.total ?? 0,
            })}
          </p>
          {!googleOnly && (
            <label className="grid">
              <span className="field-label">{t.settings.passwordLabel}</span>
              <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
          )}
          <label className="flex items-center gap-2 t-small">
            <input type="checkbox" checked={googleOnly} onChange={(e) => setGoogleOnly(e.target.checked)} />
            {t.settings.googleOnly}
          </label>
          <label className="grid">
            <span className="field-label">{f(t.settings.typeToConfirm, { word: confirmWord })}</span>
            <input className="input" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" />
          </label>
          {error && <div className="field-error !mt-0">{error}</div>}
          <div className="row justify-end">
            <button type="button" className="btn-chunky btn-chunky--ghost" onClick={() => setOpen(false)} disabled={busy}>
              {t.common.cancel}
            </button>
            <button type="submit" className="btn-chunky btn-chunky--danger" disabled={!ready || busy} aria-busy={busy}>
              {busy ? <Spinner /> : <Trash2 />} {busy ? t.settings.deleting : t.settings.deleteAccount}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}

function TargetsSection() {
  const { t } = useT();
  const { profile, setProfile } = useAuth();
  const { toast } = useGamification();
  const initial = (profile?.target_universities ?? []).map((u) => u.id);
  const [ids, setIds] = useState<number[]>(initial);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const valid = ids.length >= TARGET_MIN && ids.length <= TARGET_MAX;
  const dirty = ids.join(",") !== initial.join(",");
  const save = async () => {
    setTried(true);
    if (!valid) return;
    setBusy(true);
    try {
      const updated = await profileApi.update({ target_university_ids: ids });
      setProfile(updated);
      toast("success", t.targets.saved);
      setTried(false);
    } catch (err) {
      toast("error", errorText(err, t.common.errorGeneric));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section id="targets" className="card card-pad grid gap-4 scroll-mt-24">
      <div className="grid gap-1">
        <h2 className="t-h3">{t.targets.label}</h2>
        <p className="t-small sec2">{t.targets.sub}</p>
      </div>
      <TargetUniversityPicker id="st-targets" value={ids} onChange={setIds} country={profile?.target_country} forceError={tried && !valid} />
      <div className="row justify-end">
        <button type="button" className="btn-chunky btn-chunky--primary" onClick={() => void save()} disabled={busy || !dirty} aria-busy={busy}>
          {busy && <Spinner />}
          {t.targets.save}
        </button>
      </div>
    </section>
  );
}

export default function SettingsPage() {
  const { t } = useT();
  return (
    <>
      <PageHeader title={t.settings.title} icon={Settings} />
      <div className="grid gap-6 max-w-[880px]">
        <GeneralSection />
        <TargetsSection />
        <SubscriptionSection />
        <DangerZone />
      </div>
    </>
  );
}

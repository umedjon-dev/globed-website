"use client";

import { Crown, Gem, Image as ImageIcon, ShoppingBag, Snowflake, Zap } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar, ErrorState, PageHeader, Skeleton, Spinner } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useGamification } from "@/context/GamificationContext";
import { useT } from "@/i18n";
import { gamificationApi } from "@/lib/api";
import { errorText, useApi } from "@/lib/hooks";
import type { ShopItem } from "@/types/api";

export default function ShopPage() {
  const { t, f, formatNumber, formatDate } = useT();
  const { profile } = useAuth();
  const { patchSummary, toast, refreshSummary } = useGamification();
  const shop = useApi(() => gamificationApi.shop(), "shop");
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [doubleUntil, setDoubleUntil] = useState<string | null>(null);

  useEffect(() => {
    if (!confirming) return;
    const id = window.setTimeout(() => setConfirming(null), 3000);
    return () => window.clearTimeout(id);
  }, [confirming]);

  const data = shop.data;
  const itemText = (item: ShopItem) => t.shop.items[item.code] ?? { name: item.name, desc: item.description };

  const buy = async (item: ShopItem) => {
    if (confirming !== item.code) {
      setConfirming(item.code);
      return;
    }
    setConfirming(null);
    setBusy(item.code);
    setError(null);
    try {
      const res = await gamificationApi.purchase(item.code);
      shop.mutate((d) =>
        d
          ? {
              ...d,
              gems: res.gems,
              streak_freezes: res.streak_freezes,
              items: d.items.map((i) => ({
                ...i,
                owned: i.code === item.code && i.item_type === "profile_frame" ? true : i.owned,
                can_afford: res.gems >= i.price_gems,
              })),
            }
          : d
      );
      patchSummary((s) => ({
        ...s,
        gems: res.gems,
        streak: { ...s.streak, freezes: res.streak_freezes },
        xp: res.double_xp_until ? { ...s.xp, double_xp_active: true, double_xp_until: res.double_xp_until } : s.xp,
      }));
      toast("success", `${t.shop.bought} ${itemText(item).name}`);
      if (res.double_xp_until) setDoubleUntil(res.double_xp_until);
    } catch (err) {
      setError(errorText(err, t.shop.purchaseFailed, t.shop.errors));
    } finally {
      setBusy(null);
    }
  };

  const equip = async (item: ShopItem | null) => {
    setBusy(item?.code ?? "unequip");
    setError(null);
    try {
      const res = await gamificationApi.equipFrame(item?.code ?? null);
      shop.mutate((d) => (d ? { ...d, items: d.items.map((i) => ({ ...i, equipped: i.code === res.equipped_frame })) } : d));
      toast("success", item ? t.shop.frameEquipped : t.shop.frameRemoved);
      void refreshSummary();
    } catch (err) {
      setError(errorText(err, t.common.errorGeneric, t.shop.errors));
    } finally {
      setBusy(null);
    }
  };

  const renderAction = (item: ShopItem) => {
    if (!data) return null;
    if (item.item_type === "profile_frame") {
      if (item.equipped)
        return (
          <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--sm" onClick={() => void equip(null)} disabled={busy !== null}>
            {t.shop.unequip}
          </button>
        );
      if (item.owned)
        return (
          <button type="button" className="btn-chunky btn-chunky--outline btn-chunky--sm" onClick={() => void equip(item)} disabled={busy !== null}>
            {busy === item.code ? <Spinner /> : t.shop.equip}
          </button>
        );
    }
    if (item.item_type === "streak_freeze" && data.streak_freezes >= data.max_freezes) {
      return (
        <button type="button" className="btn-chunky btn-chunky--sm" disabled>
          {t.shop.max}
        </button>
      );
    }
    if (data.gems < item.price_gems) {
      return (
        <button type="button" className="btn-chunky btn-chunky--sm" disabled>
          {f(t.shop.notEnough, { n: item.price_gems - data.gems })}
        </button>
      );
    }
    return (
      <button
        type="button"
        className="btn-chunky btn-chunky--gem btn-chunky--sm"
        onClick={() => void buy(item)}
        disabled={busy !== null}
        aria-busy={busy === item.code}
      >
        {busy === item.code ? (
          <Spinner />
        ) : confirming === item.code ? (
          f(t.shop.buyFor, { n: item.price_gems })
        ) : (
          <>
            <Gem /> {item.price_gems}
          </>
        )}
      </button>
    );
  };

  const art = (item: ShopItem) => {
    if (item.item_type === "streak_freeze")
      return (
        <span className="shop-item__art bg-[var(--gem-soft)] text-[var(--gem-text)]">
          <Snowflake />
        </span>
      );
    if (item.item_type === "double_xp")
      return (
        <span className="shop-item__art bg-[var(--xp-soft)]">
          <Zap fill="var(--xp)" color="var(--xp-press)" />
        </span>
      );
    return (
      <span className="shop-item__art bg-[var(--bg-surface-elevated)]">
        {profile ? <Avatar name={profile.first_name || profile.email} frame={{ code: item.code }} /> : <ImageIcon />}
      </span>
    );
  };

  const renderList = (items: ShopItem[]) => (
    <div className="card overflow-hidden">
      {items.map((item, i) => (
        <div key={item.code} className={i > 0 ? "shop-item border-t border-[var(--border-muted)]" : "shop-item"}>
          {art(item)}
          <div className="min-w-0">
            <div className="t-h4">{itemText(item).name}</div>
            <p className="t-small sec2">{itemText(item).desc}</p>
            {item.item_type === "streak_freeze" && data && (
              <span className="t-caption">{f(t.shop.owned, { n: data.streak_freezes, max: data.max_freezes })}</span>
            )}
            {item.item_type === "profile_frame" && item.equipped && <span className="pill pill--sm pill--accent mt-1">{t.shop.equipped}</span>}
          </div>
          {renderAction(item)}
        </div>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader
        title={t.shop.title}
        icon={ShoppingBag}
        actions={
          data && (
            <div className="card-hud">
              <Gem className="w-7 h-7 gem-icon" />
              <div>
                <div className="t-stat">{formatNumber(data.gems)}</div>
                <div className="t-caption">{t.shop.balance}</div>
              </div>
            </div>
          )
        }
      />

      {error && (
        <div className="banner banner--error" role="alert">
          {error}
        </div>
      )}
      {doubleUntil && (
        <div className="banner banner--info" role="status">
          <Zap className="w-5 h-5" /> {f(t.shop.doubleXpActive, { time: formatDate(doubleUntil, { hour: "2-digit", minute: "2-digit" }) })}
        </div>
      )}

      {shop.error && !data ? (
        <div className="card">
          <ErrorState message={errorText(shop.error, t.common.errorGeneric)} onRetry={shop.reload} />
        </div>
      ) : !data ? (
        <div className="grid lg:grid-cols-2 gap-6" aria-busy="true">
          <Skeleton className="h-[260px] !rounded-[20px]" />
          <Skeleton className="h-[260px] !rounded-[20px]" />
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6 items-start">
          <section className="grid gap-3">
            <h2 className="t-h3">{t.shop.boosts}</h2>
            {renderList(data.items.filter((i) => i.item_type !== "profile_frame"))}
            {!profile?.is_subscribed && (
              <div className="card card--inverse card-pad grid gap-2 mt-3">
                <span className="pro-badge w-fit !bg-[var(--bg-surface)] ">
                  <Crown className="w-3.5 h-3.5" fill="currentColor" /> PRO
                </span>
                <h3 className="t-h3">{t.shop.proTitle}</h3>
                <p className="t-small opacity-80">{t.shop.proDesc}</p>
                <Link href="/dashboard/settings#subscription" className="btn-chunky btn-chunky--gold w-fit mt-1">
                  {t.shop.proCta}
                </Link>
              </div>
            )}
          </section>
          <section className="grid gap-3">
            <h2 className="t-h3">{t.shop.frames}</h2>
            {renderList(data.items.filter((i) => i.item_type === "profile_frame"))}
          </section>
        </div>
      )}
    </>
  );
}

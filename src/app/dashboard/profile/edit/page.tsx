"use client";

import { ArrowLeft, Briefcase, Camera, Code2, ImageIcon, Link2, Lock, Send, Trash2, Upload, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { TARGET_MAX, TARGET_MIN, TargetUniversityPicker } from "@/components/targets/TargetUniversityPicker";
import { Avatar, Spinner, Switch } from "@/components/ui";
import { ImagePicker } from "@/components/ui/ImageUpload";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/context/AuthContext";
import { useGamification } from "@/context/GamificationContext";
import { useT } from "@/i18n";
import { ApiError, gamificationApi, profileApi } from "@/lib/api";
import { errorText, useApi } from "@/lib/hooks";
import { displayNameOf } from "@/lib/roles";
import { cn } from "@/lib/utils";
import type { ApplicantProfile, ProfileGrade, ProfileLinks, ProfileUpdatePayload } from "@/types/api";

const HANDLE_RE = /^[a-z0-9_]{3,30}$/;
const BIO_MAX = 300;
const INTERESTS_MAX = 10;
const COUNTRIES = ["Tajikistan", "Uzbekistan", "Kyrgyzstan", "Kazakhstan", "Turkmenistan", "Afghanistan", "Russia", "Other"] as const;
const FLAGS: Record<string, string> = {
  Tajikistan: "🇹🇯",
  Uzbekistan: "🇺🇿",
  Kyrgyzstan: "🇰🇬",
  Kazakhstan: "🇰🇿",
  Turkmenistan: "🇹🇲",
  Afghanistan: "🇦🇫",
  Russia: "🇷🇺",
  Other: "🌍",
};
const FRAME_CLASS: Record<string, string> = {
  "frame-gold": "avatar-frame--gold",
  "frame-galaxy": "avatar-frame--galaxy",
  "frame-diamond": "avatar-frame--gem",
  "frame-flame": "avatar-frame--flame",
};
const LINK_FIELDS: { key: keyof ProfileLinks; icon: typeof Code2; prefix: string }[] = [
  { key: "github", icon: Code2, prefix: "github.com/" },
  { key: "portfolio", icon: Link2, prefix: "" },
  { key: "instagram", icon: Camera, prefix: "@" },
  { key: "telegram", icon: Send, prefix: "t.me/" },
  { key: "linkedin", icon: Briefcase, prefix: "linkedin.com/in/" },
];

type Form = {
  display_name: string;
  handle: string;
  bio: string;
  school: string;
  grade: ProfileGrade;
  city: string;
  country: string;
  interests: string[];
  links: ProfileLinks;
  is_profile_public: boolean;
  equipped_frame: string | null;
  targets: number[];
};

/** Shows the stored link without the host prefix the input already displays. */
function stripLink(key: keyof ProfileLinks, url: string): string {
  if (!url) return "";
  const u = url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  switch (key) {
    case "github":
      return u.replace(/^github\.com\//, "");
    case "instagram":
      return u.replace(/^instagram\.com\//, "");
    case "telegram":
      return u.replace(/^t\.me\//, "");
    case "linkedin":
      return u.replace(/^linkedin\.com\/in\//, "");
    default:
      return u;
  }
}

function toForm(p: ApplicantProfile): Form {
  const links = p.links ?? { github: "", portfolio: "", instagram: "", telegram: "", linkedin: "" };
  return {
    display_name: p.display_name ?? "",
    handle: p.handle ?? "",
    bio: p.bio ?? "",
    school: p.school ?? "",
    grade: p.grade ?? "",
    city: p.city ?? "",
    country: p.country ?? "",
    interests: p.interests ?? [],
    links: {
      github: stripLink("github", links.github),
      portfolio: stripLink("portfolio", links.portfolio),
      instagram: stripLink("instagram", links.instagram),
      telegram: stripLink("telegram", links.telegram),
      linkedin: stripLink("linkedin", links.linkedin),
    },
    is_profile_public: p.is_profile_public ?? true,
    equipped_frame: p.equipped_frame?.code ?? null,
    targets: (p.target_universities ?? []).map((u) => u.id),
  };
}

function TagInput({ value, onChange, max, placeholder, label }: { value: string[]; onChange: (v: string[]) => void; max: number; placeholder: string; label: string }) {
  const { t, f } = useT();
  const [text, setText] = useState("");
  const add = () => {
    const v = text.trim().replace(/^#/, "").slice(0, 30);
    if (!v || value.length >= max || value.some((x) => x.toLowerCase() === v.toLowerCase())) {
      setText("");
      return;
    }
    onChange([...value, v]);
    setText("");
  };
  return (
    <div className={cn("multiselect", value.length >= max && "is-full")}>
      {value.map((v) => (
        <span key={v} className="chip !h-[30px]">
          {v}
          <button type="button" className="chip__x" aria-label={f(t.ui.multi.remove, { name: v })} onClick={() => onChange(value.filter((x) => x !== v))}>
            <X aria-hidden="true" />
          </button>
        </span>
      ))}
      <input
        className="combobox__input"
        value={text}
        aria-label={label}
        placeholder={value.length >= max ? "" : placeholder}
        maxLength={30}
        disabled={value.length >= max}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add();
          } else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={add}
      />
    </div>
  );
}

export default function ProfileEditPage() {
  const { t } = useT();
  const p = t.prof;
  const router = useRouter();
  const { profile, setProfile } = useAuth();
  const { toast, refreshSummary } = useGamification();
  const [form, setForm] = useState<Form | null>(() => (profile ? toForm(profile) : null));
  const [initial, setInitial] = useState<Form | null>(form);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [triedSave, setTriedSave] = useState(false);
  const [media, setMedia] = useState<"" | "avatar" | "banner">("");
  const shop = useApi(() => gamificationApi.shop(), "edit-shop");

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(initial), [form, initial]);
  useEffect(() => {
    if (!dirty) return;
    const onBefore = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBefore);
    return () => window.removeEventListener("beforeunload", onBefore);
  }, [dirty]);

  useEffect(() => {
    // scroll to #targets / #media when linked from banners
    const id = window.location.hash.slice(1);
    if (id) requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, []);

  if (!profile || !form) return null;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((x) => (x ? { ...x, [k]: v } : x));
  const name = form.display_name || displayNameOf(profile);
  const frames = (shop.data?.items ?? []).filter((i) => i.item_type === "profile_frame");
  const handleError = form.handle && !HANDLE_RE.test(form.handle) ? p.handleInvalid : errors.handle;
  const targetsTouched = JSON.stringify(form.targets) !== JSON.stringify(initial?.targets);
  const targetsInvalid = targetsTouched && (form.targets.length < TARGET_MIN || form.targets.length > TARGET_MAX);

  const leave = () => {
    if (dirty && !window.confirm(p.unsaved)) return;
    router.push("/dashboard/profile");
  };

  const save = async () => {
    setTriedSave(true);
    if (handleError || targetsInvalid) {
      if (targetsInvalid) document.getElementById("targets")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setBusy(true);
    setErrors({});
    const links: Partial<ProfileLinks> = {};
    (Object.keys(form.links) as (keyof ProfileLinks)[]).forEach((k) => {
      if (form.links[k] !== initial?.links[k]) links[k] = form.links[k].trim();
    });
    const payload: ProfileUpdatePayload = {
      display_name: form.display_name.trim(),
      handle: form.handle.trim().replace(/^@/, "").toLowerCase(),
      bio: form.bio.trim(),
      school: form.school.trim(),
      grade: form.grade,
      city: form.city.trim(),
      country: form.country,
      interests: form.interests,
      is_profile_public: form.is_profile_public,
      ...(Object.keys(links).length ? { links } : {}),
      ...(form.equipped_frame !== initial?.equipped_frame ? { equipped_frame: form.equipped_frame } : {}),
      ...(targetsTouched ? { target_university_ids: form.targets } : {}),
    };
    try {
      const updated = await profileApi.update(payload);
      setProfile(updated);
      const next = toForm(updated);
      setForm(next);
      setInitial(next);
      setTriedSave(false);
      toast("success", p.saved);
      if (payload.equipped_frame !== undefined) void refreshSummary();
    } catch (err) {
      const out: Record<string, string> = {};
      if (err instanceof ApiError && err.data && typeof err.data === "object") {
        for (const [k, v] of Object.entries(err.data as Record<string, unknown>)) {
          if (k === "links" && v && typeof v === "object" && !Array.isArray(v)) {
            for (const [lk, lv] of Object.entries(v as Record<string, unknown>)) out[`links.${lk}`] = Array.isArray(lv) ? String(lv[0]) : String(lv);
          } else out[k] = Array.isArray(v) ? String(v[0]) : String(v);
        }
      }
      setErrors(out);
      toast("error", Object.keys(out).length ? p.saveError : errorText(err, t.common.errorGeneric));
    } finally {
      setBusy(false);
    }
  };

  const uploadMedia = (kind: "avatar" | "banner") => async (blob: Blob, filename: string) => {
    setMedia(kind);
    try {
      const res = kind === "avatar" ? await profileApi.uploadAvatar(blob, filename) : await profileApi.uploadBanner(blob, filename);
      setProfile(res.profile);
      toast("success", kind === "avatar" ? p.avatarSaved : p.bannerSaved);
    } catch (err) {
      toast("error", errorText(err, t.common.errorGeneric));
      throw err;
    } finally {
      setMedia("");
    }
  };
  const removeMedia = async (kind: "avatar" | "banner") => {
    setMedia(kind);
    try {
      const res = kind === "avatar" ? await profileApi.deleteAvatar() : await profileApi.deleteBanner();
      setProfile(res.profile);
      toast("success", kind === "avatar" ? p.avatarRemoved : p.bannerRemoved);
    } catch (err) {
      toast("error", errorText(err, t.common.errorGeneric));
    } finally {
      setMedia("");
    }
  };

  const input = (k: "display_name" | "school" | "city", label: string, placeholder?: string, max = 80) => (
    <label className="field min-w-0">
      <span className="field-label">{label}</span>
      <input
        className={cn("input", errors[k] && "is-error")}
        value={form[k]}
        maxLength={max}
        placeholder={placeholder}
        onChange={(e) => set(k, e.target.value)}
      />
      {errors[k] && <span className="field-error">{errors[k]}</span>}
    </label>
  );

  return (
    <div className="grid gap-5 min-w-0 pb-20 lg:pb-0">
      <div className="between flex-wrap">
        <button type="button" className="btn-chunky btn-chunky--ghost btn-chunky--sm" onClick={leave}>
          <ArrowLeft /> {t.nav.profile}
        </button>
      </div>
      <section className="card min-w-0">
        <div className="card__head sticky top-[var(--hud-height)] z-20 bg-[var(--bg-surface)] rounded-t-[var(--radius-lg)] flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-[var(--border-muted)]">
          <h1 className="t-h3 min-w-0">{p.editTitle}</h1>
          <div className="row !flex-nowrap ml-auto">
            <button type="button" className="btn-chunky btn-chunky--ghost btn-chunky--sm" onClick={leave} disabled={busy}>
              {t.common.cancel}
            </button>
            <button type="button" className="btn-chunky btn-chunky--primary btn-chunky--sm" onClick={() => void save()} disabled={busy || (!dirty && !triedSave)} aria-busy={busy}>
              {busy && <Spinner />}
              {busy ? t.common.saving : t.common.save}
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 grid gap-8">
          {/* Media */}
          <div id="media" className="grid gap-5 scroll-mt-28">
            <h2 className="t-eyebrow">{p.sections.media}</h2>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <div className="field min-w-0">
                <span className="field-label">
                  {p.cover} <span className="field-label__opt">3:1 · ≥900×300</span>
                </span>
                <div className="profile-cover !rounded-[12px] !h-auto aspect-[3/1]">
                  {profile.banner_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={profile.banner_url} alt="" />
                  )}
                </div>
                <ImagePicker kind="banner" onUpload={uploadMedia("banner")}>
                  {(open) => (
                    <div className="row mt-1">
                      <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--sm" onClick={open} disabled={media === "banner"}>
                        {media === "banner" ? <Spinner /> : <ImageIcon />} {profile.banner_url ? t.ui.upload.replace : p.upload}
                      </button>
                      {profile.banner_url && (
                        <button type="button" className="btn-chunky btn-chunky--ghost btn-chunky--sm" onClick={() => void removeMedia("banner")} disabled={media === "banner"}>
                          <Trash2 /> {p.remove}
                        </button>
                      )}
                    </div>
                  )}
                </ImagePicker>
                <span className="field-hint">{t.ui.upload.formats}</span>
              </div>

              <div className="field min-w-0">
                <span className="field-label">{p.avatar}</span>
                <div className="flex items-center gap-4 flex-wrap">
                  <Avatar name={name} size="lg" src={profile.avatar_url} frame={form.equipped_frame ? { code: form.equipped_frame } : null} />
                  <ImagePicker kind="avatar" onUpload={uploadMedia("avatar")}>
                    {(open) => (
                      <div className="row">
                        <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--sm" onClick={open} disabled={media === "avatar"}>
                          {media === "avatar" ? <Spinner /> : <Upload />} {p.upload}
                        </button>
                        {profile.avatar_url && (
                          <button type="button" className="btn-chunky btn-chunky--ghost btn-chunky--sm" onClick={() => void removeMedia("avatar")} disabled={media === "avatar"}>
                            {p.remove}
                          </button>
                        )}
                      </div>
                    )}
                  </ImagePicker>
                </div>
                <span className="field-label mt-3">{p.frame}</span>
                <div className="flex gap-2.5 flex-wrap items-center" role="radiogroup" aria-label={p.frame}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!form.equipped_frame}
                    aria-label={p.frameNone}
                    title={p.frameNone}
                    className={cn("rounded-full", !form.equipped_frame && "ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg-surface)]")}
                    onClick={() => set("equipped_frame", null)}
                  >
                    <Avatar name={name} size="sm" src={profile.avatar_url} />
                  </button>
                  {frames.map((fr) => {
                    const selected = form.equipped_frame === fr.code;
                    return fr.owned ? (
                      <button
                        key={fr.code}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={fr.name}
                        title={fr.name}
                        className={cn("rounded-full", selected && "ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg-surface)]")}
                        onClick={() => set("equipped_frame", fr.code)}
                      >
                        <span className={cn("avatar-frame", FRAME_CLASS[fr.code] ?? "avatar-frame--ink")}>
                          <Avatar name={name} size="sm" src={profile.avatar_url} />
                        </span>
                      </button>
                    ) : (
                      <Link key={fr.code} href="/dashboard/shop" className="relative rounded-full opacity-60" title={`${fr.name} · ${p.frameLocked}`} aria-label={`${fr.name} · ${p.frameLocked}`}>
                        <span className={cn("avatar-frame", FRAME_CLASS[fr.code] ?? "avatar-frame--ink")}>
                          <Avatar name={name} size="sm" />
                        </span>
                        <Lock className="absolute -right-1 -bottom-1 w-4 h-4 p-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)]" aria-hidden="true" />
                      </Link>
                    );
                  })}
                </div>
                {errors.equipped_frame && <span className="field-error">{errors.equipped_frame}</span>}
              </div>
            </div>
          </div>

          {/* Main */}
          <div className="grid gap-4">
            <h2 className="t-eyebrow">{p.sections.main}</h2>
            <div className="form-grid">
              {input("display_name", p.displayName, p.displayNamePh, 60)}
              <label className="field min-w-0">
                <span className="field-label">{p.handle}</span>
                <div className={cn("input-group", handleError && "is-error")}>
                  <span className="input-addon input-addon--start">@</span>
                  <input
                    className="input"
                    value={form.handle}
                    maxLength={30}
                    autoCapitalize="none"
                    spellCheck={false}
                    onChange={(e) => set("handle", e.target.value.toLowerCase().replace(/^@/, ""))}
                    aria-invalid={Boolean(handleError) || undefined}
                  />
                </div>
                {handleError ? <span className="field-error">{handleError}</span> : <span className="field-hint">{p.handleHint}</span>}
              </label>
              <div className="field min-w-0">
                <span className="field-label" id="pf-grade">
                  {p.grade}
                </span>
                <Select<string>
                  aria-labelledby="pf-grade"
                  value={form.grade || "none"}
                  onChange={(v) => set("grade", (v === "none" ? "" : v) as ProfileGrade)}
                  options={(["none", "9", "10", "11", "college"] as const).map((g) => ({ value: g, label: p.grades[g] }))}
                />
              </div>
              {input("school", p.school, p.schoolPh, 150)}
              <div className="field min-w-0">
                <span className="field-label" id="pf-country">
                  {p.country}
                </span>
                <Select<string>
                  aria-labelledby="pf-country"
                  value={form.country || null}
                  onChange={(v) => set("country", v)}
                  options={COUNTRIES.map((c) => ({ value: c, label: p.countries[c], icon: <span className="flag">{FLAGS[c]}</span> }))}
                />
              </div>
              {input("city", p.city, p.cityPh, 80)}
            </div>
          </div>

          {/* About */}
          <div className="grid gap-4">
            <h2 className="t-eyebrow">{p.sections.about}</h2>
            <label className="field">
              <span className="field-label">
                {p.bio}
                <span className="field-label__opt mono">
                  {form.bio.length} / {BIO_MAX}
                </span>
              </span>
              <textarea
                className={cn("textarea", errors.bio && "is-error")}
                rows={3}
                maxLength={BIO_MAX}
                value={form.bio}
                placeholder={p.bioPh}
                onChange={(e) => set("bio", e.target.value)}
              />
              {errors.bio && <span className="field-error">{errors.bio}</span>}
            </label>
            <div className="field">
              <span className="field-label">
                {p.interests}
                <span className="field-label__opt mono">
                  {form.interests.length} / {INTERESTS_MAX}
                </span>
              </span>
              <TagInput value={form.interests} onChange={(v) => set("interests", v)} max={INTERESTS_MAX} placeholder={p.interestsPh} label={p.interests} />
              {errors.interests ? <span className="field-error">{errors.interests}</span> : <span className="field-hint">{p.interestsHint}</span>}
            </div>
          </div>

          {/* Links */}
          <div className="grid gap-4">
            <h2 className="t-eyebrow">{p.links}</h2>
            <div className="form-grid">
              {LINK_FIELDS.map(({ key, icon: Icon, prefix }) => {
                const err = errors[`links.${key}`];
                return (
                  <label key={key} className="field min-w-0">
                    <span className="field-label capitalize">{key}</span>
                    <div className={cn("input-group", err && "is-error")}>
                      <span className="input-addon input-addon--start">
                        <Icon aria-hidden="true" />
                        <span className="max-sm:hidden">{prefix}</span>
                      </span>
                      <input
                        className="input"
                        value={form.links[key]}
                        placeholder={key === "portfolio" ? "https://" : ""}
                        autoCapitalize="none"
                        spellCheck={false}
                        onChange={(e) => set("links", { ...form.links, [key]: e.target.value })}
                      />
                    </div>
                    {err ? <span className="field-error">{err}</span> : <span className="field-hint">{p.linkHint}</span>}
                  </label>
                );
              })}
            </div>
          </div>

          {/* Targets */}
          <div id="targets" className="grid gap-3 scroll-mt-28">
            <h2 className="t-eyebrow">{t.targets.label}</h2>
            <p className="t-small sec2 -mt-1">{t.targets.sub}</p>
            <TargetUniversityPicker
              id="pf-targets"
              value={form.targets}
              onChange={(v) => set("targets", v)}
              country={profile.target_country}
              forceError={triedSave && targetsInvalid}
            />
            {errors.target_university_ids && <span className="field-error">{errors.target_university_ids}</span>}
          </div>

          {/* Privacy */}
          <div className="grid gap-3">
            <h2 className="t-eyebrow">{p.sections.privacy}</h2>
            <div className="flex items-center justify-between gap-4 card card--flat !p-4">
              <div className="min-w-0">
                <div className="font-semibold">{p.public}</div>
                <div className="t-caption">{form.is_profile_public ? p.publicHint : p.privateHint}</div>
              </div>
              <Switch checked={form.is_profile_public} onChange={(v) => set("is_profile_public", v)} label={p.public} />
            </div>
            {form.handle && HANDLE_RE.test(form.handle) && (
              <p className="t-caption">
                {p.viewPublic}:{" "}
                <Link className="mono text-[var(--accent-text)] underline" href={`/u/${initial?.handle ?? form.handle}`}>
                  /u/{initial?.handle ?? form.handle}
                </Link>
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

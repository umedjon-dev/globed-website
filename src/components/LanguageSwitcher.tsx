"use client";

import { Check, Languages } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DICTS, LOCALES, useT } from "@/i18n";
import { cn } from "@/lib/utils";

/** Compact language menu (EN / RU / TJ) used in the navbar and dashboard HUD. */
export function LanguageSwitcher({ className, compact }: { className?: string; compact?: boolean }) {
  const { locale, setLocale, t } = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        className="hud-stat"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${t.hud.language}: ${t.langName}`}
        onClick={() => setOpen((v) => !v)}
      >
        <Languages strokeWidth={1.9} />
        {!compact && <span className="text-[13px]">{t.langCode}</span>}
      </button>
      {open && (
        <div className="dropdown hud-pop !w-[200px] p-1.5" role="menu">
          {LOCALES.map((l) => (
            <button
              key={l}
              type="button"
              role="menuitemradio"
              aria-checked={l === locale}
              lang={l}
              className="side-nav__item !h-11 justify-between"
              onClick={() => {
                setLocale(l);
                setOpen(false);
              }}
            >
              <span className="flex items-center gap-3">
                <span className="pill pill--sm">{DICTS[l].langCode}</span>
                {DICTS[l].langName}
              </span>
              {l === locale && <Check className="!w-4 !h-4" strokeWidth={3} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

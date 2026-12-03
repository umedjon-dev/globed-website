"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GoogleG } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useT } from "@/i18n";
import { authApi } from "@/lib/api";
import { errorText } from "@/lib/hooks";

interface GoogleId {
  initialize: (cfg: { client_id: string; callback: (res: { credential?: string }) => void; ux_mode?: string }) => void;
  renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
}
declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } };
  }
}

const STATIC_CLIENT_ID = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "").trim();
const SCRIPT_SRC = "https://accounts.google.com/gsi/client";

function loadScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
    const s = existing ?? document.createElement("script");
    s.addEventListener("load", () => resolve());
    s.addEventListener("error", () => reject(new Error("gsi")));
    if (!existing) {
      s.src = SCRIPT_SRC;
      s.async = true;
      s.defer = true;
      document.head.appendChild(s);
    }
  });
}

/**
 * "Continue with Google" via Google Identity Services.
 * Uses NEXT_PUBLIC_GOOGLE_CLIENT_ID or backend runtime /api/auth/google/config/.
 */
export function GoogleSignInButton({ onError }: { onError?: (msg: string) => void }) {
  const { t, locale } = useT();
  const { loginWithGoogle } = useAuth();
  const router = useRouter();
  const ref = useRef<HTMLDivElement | null>(null);
  const [clientId, setClientId] = useState(STATIC_CLIENT_ID);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (STATIC_CLIENT_ID) return;
    let active = true;
    authApi
      .googleConfig()
      .then((cfg) => {
        if (active && cfg.enabled && cfg.client_id) {
          setClientId(cfg.client_id);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    loadScript()
      .then(() => {
        const id = window.google?.accounts?.id;
        if (cancelled || !id || !ref.current) return;
        id.initialize({
          client_id: clientId,
          callback: async (res) => {
            if (!res.credential) return;
            setBusy(true);
            try {
              const { profile, created } = await loginWithGoogle(res.credential);
              router.push(created || !profile.onboarding_completed ? "/onboarding" : "/dashboard");
            } catch (err) {
              onError?.(errorText(err, t.auth.googleFailed));
              setBusy(false);
            }
          },
        });
        ref.current.innerHTML = "";
        id.renderButton(ref.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          logo_alignment: "center",
          width: Math.min(380, ref.current.offsetWidth || 356),
          locale: locale === "tg" ? "ru" : locale,
        });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [clientId, locale, loginWithGoogle, onError, router, t.auth.googleFailed]);

  if (!clientId || failed) {
    return (
      <button
        type="button"
        onClick={() => onError?.(t.auth.googleUnavailable)}
        className="btn-chunky btn-google btn-chunky--block"
      >
        <GoogleG />
        {t.auth.google}
      </button>
    );
  }
  return (
    <div className="grid justify-items-center min-h-[44px]" aria-busy={busy}>
      <div ref={ref} className="w-full flex justify-center" />
    </div>
  );
}

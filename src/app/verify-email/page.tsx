"use client";

import { Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AuthLayout } from "@/components/AuthCard";
import { OtpInput } from "@/components/OtpInput";
import { Spinner, FullScreenLoader } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useT } from "@/i18n";
import { ApiError, authApi } from "@/lib/api";
import { useNow } from "@/lib/hooks";

export default function VerifyEmailPage() {
  const router = useRouter();
  const { t, f } = useT();
  const { profile, isLoading, isAuthenticated, setProfile, logout } = useAuth();
  const now = useNow();
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<"error" | "success" | undefined>();
  const [message, setMessage] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [sending, setSending] = useState(false);
  const [resendAt, setResendAt] = useState<number>(0);
  const sentOnce = useRef(false);

  const next = profile?.onboarding_completed ? "/dashboard" : "/onboarding";

  const sendCode = async () => {
    setSending(true);
    setMessage(null);
    try {
      const res = await authApi.sendEmailCode();
      if (res.email_verified) {
        setInfo(t.auth.alreadyVerified);
        setStatus("success");
        window.setTimeout(() => router.replace(next), 600);
        return;
      }
      setInfo(t.auth.codeSent);
      setResendAt(Date.now() + (res.resend_available_in_seconds ?? 60) * 1000);
    } catch (err) {
      if (err instanceof ApiError && err.code === "rate_limited") {
        const secs = Number((err.data as { retry_after_seconds?: number })?.retry_after_seconds ?? 60);
        setResendAt(Date.now() + secs * 1000);
        setMessage(f(t.auth.errors.rate_limited, { n: secs }));
      } else setMessage(err instanceof ApiError ? err.message : t.common.errorGeneric);
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.replace("/login?next=/verify-email");
      return;
    }
    if (profile?.email_verified) {
      router.replace(next);
      return;
    }
    if (!sentOnce.current) {
      sentOnce.current = true;
      // send the first code automatically
      authApi
        .sendEmailCode()
        .then((res) => {
          if (res.email_verified) router.replace(next);
          else setResendAt(Date.now() + (res.resend_available_in_seconds ?? 60) * 1000);
        })
        .catch((err: unknown) => {
          if (err instanceof ApiError && err.code === "rate_limited") {
            const secs = Number((err.data as { retry_after_seconds?: number })?.retry_after_seconds ?? 60);
            setResendAt(Date.now() + secs * 1000);
          } else {
            setMessage(err instanceof ApiError ? err.message : t.common.errorGeneric);
          }
        });
    }
  }, [isLoading, isAuthenticated, profile, router, next, t.common.errorGeneric]);

  const verify = async (value = code) => {
    if (!/^\d{6}$/.test(value)) return;
    setVerifying(true);
    setMessage(null);
    setStatus(undefined);
    try {
      await authApi.verifyEmail(value);
      setStatus("success");
      setInfo(t.auth.verified);
      if (profile) setProfile({ ...profile, email_verified: true });
      window.setTimeout(() => router.replace(next), 450);
    } catch (err) {
      setStatus("error");
      const c = err instanceof ApiError ? err.code : undefined;
      const map = t.auth.errors as Record<string, string>;
      setMessage(c && map[c] ? map[c] : err instanceof ApiError ? (err.fieldError("code") ?? err.message) : t.common.errorGeneric);
      if (c === "too_many_attempts" || c === "expired") setCode("");
    } finally {
      setVerifying(false);
    }
  };

  const remaining = Math.max(0, Math.ceil((resendAt - now) / 1000));
  if (isLoading || !isAuthenticated || (profile?.email_verified && status !== "success")) return <FullScreenLoader />;
  const mmss = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;

  return (
    <AuthLayout>
      <div className="grid justify-items-center text-center gap-3">
        <span className="w-16 h-16 rounded-[18px] grid place-items-center bg-[var(--gem-soft)] text-[var(--gem-text)]">
          <Mail className="w-8 h-8" />
        </span>
        <h1 className="t-h2">{t.auth.verifyTitle}</h1>
        <p className="t-small sec2">{f(t.auth.verifySub, { email: profile?.email ?? "…" })}</p>
      </div>

      <form
        className="grid gap-4 mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          void verify();
        }}
      >
        <OtpInput
          value={code}
          onChange={(v) => {
            setCode(v);
            if (status === "error") setStatus(undefined);
          }}
          onComplete={(v) => void verify(v)}
          status={status}
          disabled={verifying || status === "success"}
        />
        {message && (
          <p className="field-error text-center !mt-0" role="alert">
            {message}
          </p>
        )}
        {info && !message && (
          <p className="t-small text-center text-[var(--accent-text)] font-semibold" role="status">
            {info}
          </p>
        )}
        <button
          type="submit"
          className="btn-chunky btn-chunky--primary btn-chunky--block btn-chunky--lg"
          disabled={!/^\d{6}$/.test(code) || verifying || status === "success"}
          aria-busy={verifying}
        >
          {verifying && <Spinner />}
          {verifying ? t.auth.verifying : t.auth.verifyBtn}
        </button>
      </form>

      <div className="grid justify-items-center gap-2 mt-5 text-center">
        {now > 0 && remaining > 0 ? (
          <span className="t-small sec2">{f(t.auth.resendIn, { time: mmss })}</span>
        ) : (
          <button type="button" className="btn-chunky btn-chunky--ghost btn-chunky--sm" onClick={() => void sendCode()} disabled={sending}>
            {sending && <Spinner />}
            {sending ? t.auth.sending : t.auth.resend}
          </button>
        )}
        <button
          type="button"
          className="t-small font-bold underline sec2"
          onClick={() => {
            logout();
            router.push("/register");
          }}
        >
          {t.auth.changeEmail}
        </button>
      </div>
    </AuthLayout>
  );
}

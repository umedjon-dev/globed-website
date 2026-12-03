"use client";

import { safeNext, useRedirectIfAuthenticated } from "@/lib/hooks";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GraduationCap } from "lucide-react";
import { AuthLayout } from "@/components/AuthCard";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { Spinner, FullScreenLoader } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useT } from "@/i18n";
import { ApiError } from "@/lib/api";

export default function LoginPage() {
  const authPending = useRedirectIfAuthenticated();
  const router = useRouter();
  const { login } = useAuth();
  const { t } = useT();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const profile = await login(email, password);
      if (profile.email_verified === false) {
        router.push("/verify-email");
      } else {
        router.push(profile.onboarding_completed ? safeNext(new URLSearchParams(window.location.search).get("next")) : "/onboarding");
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) setError(t.common.networkError);
      else if (err instanceof ApiError && (err.status === 401 || err.status === 400)) setError(t.auth.loginFailed);
      else setError(err instanceof ApiError ? err.message : t.auth.loginFailed);
    } finally {
      setSubmitting(false);
    }
  };

  if (authPending) return <FullScreenLoader />;
  return (
    <AuthLayout>
      <div className="grid justify-items-center text-center gap-2 mb-6">
        <span className="w-12 h-12 rounded-xl bg-[var(--accent)] text-white grid place-items-center shadow-sm mb-1">
          <GraduationCap className="w-6 h-6" />
        </span>
        <h1 className="t-h2">{t.auth.loginTitle}</h1>
        <p className="t-small sec2">{t.auth.loginSub}</p>
      </div>

      <GoogleSignInButton onError={setError} />
      <div className="flex items-center gap-3 my-5 t-caption" aria-hidden="true">
        <span className="h-0.5 flex-1 bg-[var(--border-subtle)]" />
        {t.auth.or}
        <span className="h-0.5 flex-1 bg-[var(--border-subtle)]" />
      </div>

      {error && (
        <div className="banner banner--error t-small mb-4" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-4">
        <label className="grid">
          <span className="field-label">{t.auth.email}</span>
          <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="student@example.com" />
        </label>
        <label className="grid">
          <span className="field-label">{t.auth.password}</span>
          <input className="input" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        </label>
        <button type="submit" disabled={submitting} className="btn-chunky btn-chunky--primary btn-chunky--block btn-chunky--lg mt-1" aria-busy={submitting}>
          {submitting && <Spinner />}
          {submitting ? t.auth.loggingIn : t.auth.loginBtn}
        </button>
      </form>

      <p className="mt-6 pt-5 border-t border-[var(--border-muted)] text-center t-small sec2">
        {t.auth.noAccount}{" "}
        <Link href="/register" className="font-semibold text-[var(--accent-text)] hover:underline">
          {t.auth.createFree}
        </Link>
      </p>
    </AuthLayout>
  );
}

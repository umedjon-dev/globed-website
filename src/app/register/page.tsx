"use client";

import { useRedirectIfAuthenticated } from "@/lib/hooks";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GraduationCap } from "lucide-react";
import { AuthLayout } from "@/components/AuthCard";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { Spinner, FullScreenLoader } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useT } from "@/i18n";
import { ApiError, authApi } from "@/lib/api";

export default function RegisterPage() {
  const authPending = useRedirectIfAuthenticated();
  const router = useRouter();
  const { register, setProfile } = useAuth();
  const { t, locale } = useT();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError(t.auth.passwordMin);
      return;
    }
    setSubmitting(true);
    try {
      await register({
        email: email.trim().toLowerCase(),
        password,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
      });
      // Persist the interface language chosen before sign-up (AI replies use it).
      try {
        const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const p = await authApi.updateProfile({ preferred_language: locale, ...(browserTz ? { timezone: browserTz } : {}) });
        setProfile(p);
      } catch {
        /* non-blocking */
      }
      router.push("/verify-email");
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) setError(t.common.networkError);
      else setError(err instanceof ApiError ? err.message : t.auth.registerFailed);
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
        <h1 className="t-h2">{t.auth.registerTitle}</h1>
        <p className="t-small sec2">{t.auth.registerSub}</p>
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="grid">
            <span className="field-label">{t.auth.firstName}</span>
            <input className="input" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </label>
          <label className="grid">
            <span className="field-label">{t.auth.lastName}</span>
            <input className="input" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </label>
        </div>
        <label className="grid">
          <span className="field-label">{t.auth.email}</span>
          <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="student@example.com" />
        </label>
        <label className="grid">
          <span className="field-label">{t.auth.password}</span>
          <input
            className="input"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
          <span className="field-hint">{t.auth.passwordHint}</span>
        </label>
        <button type="submit" disabled={submitting} className="btn-chunky btn-chunky--primary btn-chunky--block btn-chunky--lg mt-1" aria-busy={submitting}>
          {submitting && <Spinner />}
          {submitting ? t.auth.registering : t.auth.registerBtn}
        </button>
      </form>

      <p className="mt-6 pt-5 border-t border-[var(--border-muted)] text-center t-small sec2">
        {t.auth.haveAccount}{" "}
        <Link href="/login" className="font-semibold text-[var(--accent-text)] hover:underline">
          {t.auth.signIn}
        </Link>
      </p>
    </AuthLayout>
  );
}

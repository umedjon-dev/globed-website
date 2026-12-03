"use client";

import { ArrowLeft, BadgeCheck, Hourglass, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ErrorState, Skeleton, Spinner } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useGamification } from "@/context/GamificationContext";
import { useT } from "@/i18n";
import { ApiError, communityApi } from "@/lib/api";
import { errorText, useApi, useUniversityOptions } from "@/lib/hooks";
import { Select } from "@/components/ui/select";

export default function VerifyStudentPage() {
  const { t, f } = useT();
  const { refreshProfile } = useAuth();
  const { toast } = useGamification();
  const state = useApi(() => communityApi.verification(), "verification-page");
  const unis = useUniversityOptions();
  const [university, setUniversity] = useState("");
  const [custom, setCustom] = useState(false);
  const [universityName, setUniversityName] = useState("");
  const [email, setEmail] = useState("");
  const [proof, setProof] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [resubmit, setResubmit] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrors({});
    try {
      const req = await communityApi.requestVerification({
        university: custom || !university ? null : Number(university),
        ...(custom || !university ? { university_name: universityName.trim() } : {}),
        student_email: email.trim(),
        proof_text: proof.trim(),
      });
      state.mutate((s) => (s ? { ...s, latest_request: req } : s));
      setResubmit(false);
      toast("success", t.verify.sent);
    } catch (err) {
      if (err instanceof ApiError) {
        const fieldErrs: Record<string, string> = {};
        for (const k of ["university", "university_name", "student_email", "proof_text"]) {
          const m = err.fieldError(k);
          if (m) fieldErrs[k] = m;
        }
        fieldErrs.form = Object.keys(fieldErrs).length ? "" : errorText(err, t.common.errorGeneric, t.verify.errors);
        setErrors(fieldErrs);
        if (err.code === "already_verified") void refreshProfile();
      } else setErrors({ form: t.common.errorGeneric });
    } finally {
      setSubmitting(false);
    }
  };

  const data = state.data;
  const latest = data?.latest_request;
  const showForm = data && !data.is_verified_student && (!latest || (latest.status === "rejected" && resubmit));

  return (
    <div className="grid gap-5 max-w-[640px] w-full">
      <Link href="/dashboard/community" className="btn-chunky btn-chunky--ghost btn-chunky--sm w-fit">
        <ArrowLeft /> {t.community.backToFeed}
      </Link>
      <header className="flex items-start gap-4">
        <span className="w-14 h-14 rounded-[16px] grid place-items-center bg-[var(--gem-soft)] text-[var(--gem-text)] shrink-0">
          <BadgeCheck className="w-8 h-8" />
        </span>
        <div>
          <h1 className="t-h1">{t.verify.title}</h1>
          <p className="sec2 t-small mt-1">{t.verify.subtitle}</p>
        </div>
      </header>

      {state.error && !data ? (
        <div className="card">
          <ErrorState message={errorText(state.error, t.common.errorGeneric)} onRetry={state.reload} />
        </div>
      ) : !data ? (
        <Skeleton className="h-[360px] !rounded-[20px]" />
      ) : data.is_verified_student ? (
        <div className="card card-pad grid justify-items-center gap-3 text-center">
          <BadgeCheck className="w-14 h-14 text-[var(--gem)]" />
          <h2 className="t-h3">{t.verify.approved}</h2>
          <Link href="/dashboard/community/new" className="btn-chunky btn-chunky--ink">
            {t.community.write}
          </Link>
        </div>
      ) : (
        <>
          {latest?.status === "pending" && (
            <div className="banner banner--pending" role="status">
              <Hourglass className="w-5 h-5 text-[var(--mod)] shrink-0" />
              <div className="t-small">
                <b>{t.verify.pending}</b>
                <div className="sec2">
                  {latest.university_name} · {latest.student_email}
                </div>
              </div>
            </div>
          )}
          {latest?.status === "rejected" && !resubmit && (
            <div className="banner banner--error" role="status">
              <TriangleAlert className="w-5 h-5 shrink-0" />
              <span className="flex-1 t-small">{f(t.verify.rejected, { reason: latest.review_note || "—" })}</span>
              <button type="button" className="btn-chunky btn-chunky--secondary btn-chunky--sm" onClick={() => setResubmit(true)}>
                {t.verify.resubmit}
              </button>
            </div>
          )}
          {showForm && (
            <form onSubmit={submit} className="card card-pad grid gap-4">
              {errors.form && <div className="banner banner--error t-small">{errors.form}</div>}
              <label className="grid">
                <span className="field-label">{t.verify.universityLabel}</span>
                <Select<string>
                  value={custom ? "__custom" : university}
                  onChange={(v) => {
                    if (v === "__custom") {
                      setCustom(true);
                      setUniversity("");
                    } else {
                      setCustom(false);
                      setUniversity(v);
                    }
                  }}
                  error={Boolean(errors.university)}
                  loading={!unis.data}
                  searchable
                  options={[...(unis.data ?? []).map((u) => ({ value: String(u.id), label: u.name, sub: u.city })), { value: "__custom", label: t.verify.notInList }]}
                />
                {errors.university && <span className="field-error">{errors.university}</span>}
              </label>
              {custom && (
                <label className="grid">
                  <span className="field-label">{t.verify.universityName}</span>
                  <input className="input" value={universityName} onChange={(e) => setUniversityName(e.target.value)} required maxLength={200} />
                  {errors.university_name && <span className="field-error">{errors.university_name}</span>}
                </label>
              )}
              <label className="grid">
                <span className="field-label">{t.verify.studentEmail}</span>
                <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="name@university.edu" />
                <span className="field-hint">{t.verify.studentEmailHint}</span>
                {errors.student_email && <span className="field-error">{errors.student_email}</span>}
              </label>
              <label className="grid">
                <span className="field-label">{t.verify.proof}</span>
                <textarea className="textarea" rows={4} value={proof} onChange={(e) => setProof(e.target.value)} placeholder={t.verify.proofPh} maxLength={2000} />
                {errors.proof_text && <span className="field-error">{errors.proof_text}</span>}
              </label>
              <button type="submit" className="btn-chunky btn-chunky--primary btn-chunky--lg" disabled={submitting} aria-busy={submitting}>
                {submitting ? <Spinner /> : <BadgeCheck />}
                {submitting ? t.verify.submitting : t.verify.submit}
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}

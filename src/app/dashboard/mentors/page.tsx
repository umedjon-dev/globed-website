"use client";

import { CalendarClock, Eye, ShieldAlert, Star, Trash2, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { Modal, PageHeader, Segmented, Switch } from "@/components/ui";
import { Select } from "@/components/ui/select";
import { useT } from "@/i18n";
import { ApiError, mentorshipApi } from "@/lib/api";
import type { GuardianLinkItem, HumanMentorItem, MentorBookingItem } from "@/types/api";

export default function MentorsAndFamilyPage() {
  const { t } = useT();
  const mp = t.mentorsPage;

  const [tab, setTab] = useState<"mentors" | "bookings" | "family">("mentors");
  const [mentors, setMentors] = useState<HumanMentorItem[]>([]);
  const [bookings, setBookings] = useState<MentorBookingItem[]>([]);
  const [links, setLinks] = useState<GuardianLinkItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [bookMentor, setBookMentor] = useState<HumanMentorItem | null>(null);
  const [bookTopic, setBookTopic] = useState("Essay & Target Strategy Review");
  const [bookSlot, setBookSlot] = useState("");

  const [reportMentor, setReportMentor] = useState<HumanMentorItem | null>(null);
  const [reportReason, setReportReason] = useState("Inappropriate behavior");
  const [reportDetails, setReportDetails] = useState("");

  const [guardEmail, setGuardEmail] = useState("");
  const [guardName, setGuardName] = useState("");
  const [previewData, setPreviewData] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    Promise.all([mentorshipApi.mentors(), mentorshipApi.bookings(), mentorshipApi.guardianLinks()])
      .then(([m, b, g]) => {
        setMentors(m);
        setBookings(b);
        setLinks(g);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : t.common.errorGeneric));
  }, [t.common.errorGeneric]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookMentor) return;
    try {
      const res = await mentorshipApi.book({
        mentor: bookMentor.id,
        topic: bookTopic.trim(),
        scheduled_slot: bookSlot || bookMentor.available_slots[0] || "Sat 16:00",
      });
      setBookings((prev) => [res, ...prev]);
      setBookMentor(null);
      setNotice("Session booked cleanly!");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportMentor) return;
    try {
      await mentorshipApi.reportSafety({
        mentor: reportMentor.id,
        reason: reportReason,
        details: reportDetails.trim() || "Safety check request",
      });
      setReportMentor(null);
      setReportDetails("");
      setNotice("Safety report submitted to moderation team.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
    }
  };

  const handleInviteParent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guardEmail.trim()) return;
    try {
      const link = await mentorshipApi.addGuardianLink({
        guardian_email: guardEmail.trim(),
        guardian_name: guardName.trim(),
      });
      setLinks((prev) => [link, ...prev.filter((x) => x.id !== link.id)]);
      setGuardEmail("");
      setGuardName("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.common.errorGeneric);
    }
  };

  return (
    <DashboardShell>
      <PageHeader
        icon={UsersRound}
        title={mp.title}
        subtitle={mp.subtitle}
        actions={
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: "mentors", label: mp.tabMentors },
              { value: "bookings", label: `${mp.tabBookings} (${bookings.length})` },
              { value: "family", label: mp.tabFamily },
            ]}
          />
        }
      />

      {error && <div className="banner banner--error t-small">{error}</div>}
      {notice && <div className="banner banner--success t-small">{notice}</div>}

      {tab === "mentors" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {mentors.map((m) => (
            <div key={m.id} className="card card-pad flex flex-col justify-between gap-4">
              <div className="grid gap-2">
                <div className="between gap-2">
                  <div>
                    <h2 className="t-h4">{m.name}</h2>
                    <div className="text-[12.5px] sec2">
                      {m.university_name} · {m.major}
                    </div>
                  </div>
                  <span className="pill pill--sm pill--xp font-mono-num">
                    <Star className="w-3 h-3" /> {m.rating}
                  </span>
                </div>
                <p className="text-[13px] text-[var(--text-secondary)]">{m.bio}</p>
                <div className="flex flex-wrap gap-1.5">
                  {m.languages.map((l) => (
                    <span key={l} className="pill pill--sm">{l}</span>
                  ))}
                  {m.specialties.slice(0, 2).map((s) => (
                    <span key={s} className="pill pill--sm pill--accent">{s}</span>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)] flex-wrap">
                <span className="font-mono-num text-[13px] font-bold">
                  {m.hourly_rate_usd === 0 ? mp.freeOffice : `$${m.hourly_rate_usd}/hr`}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setReportMentor(m)}
                    className="btn-chunky btn-chunky--ghost btn-chunky--sm text-[var(--danger)]"
                    title={mp.reportBtn}
                  >
                    <ShieldAlert className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBookMentor(m);
                      setBookSlot(m.available_slots[0] || "");
                    }}
                    className="btn-chunky btn-chunky--primary btn-chunky--sm"
                  >
                    <CalendarClock className="w-3.5 h-3.5" /> {mp.bookBtn}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "bookings" && (
        <div className="grid gap-3">
          {bookings.length === 0 ? (
            <div className="card p-10 text-center sec2">No booked sessions yet. Pick a verified mentor from the Marketplace tab!</div>
          ) : (
            bookings.map((b) => (
              <div key={b.id} className="card card-pad flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <div className="font-semibold text-[15px]">
                    {b.mentor_detail?.name} · {b.mentor_detail?.university_name}
                  </div>
                  <div className="text-[13px] sec2">
                    {b.topic} · {b.scheduled_slot}
                  </div>
                </div>
                <span className="pill pill--accent">{b.status}</span>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "family" && (
        <div className="grid gap-5">
          <div className="banner banner--info t-small">{mp.privacyBanner}</div>

          <form onSubmit={handleInviteParent} className="card card-pad grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-end">
            <input
              type="text"
              value={guardName}
              onChange={(e) => setGuardName(e.target.value)}
              placeholder="Parent / Counselor Name"
              className="input"
            />
            <input
              type="email"
              required
              value={guardEmail}
              onChange={(e) => setGuardEmail(e.target.value)}
              placeholder="parent@example.com"
              className="input"
            />
            <button type="submit" className="btn-chunky btn-chunky--primary">
              {mp.inviteTitle}
            </button>
          </form>

          <div className="grid gap-3">
            {links.map((lk) => (
              <div key={lk.id} className="card card-pad grid gap-3">
                <div className="between flex-wrap gap-2">
                  <div>
                    <div className="font-semibold text-[15px]">{lk.guardian_name || lk.guardian_email}</div>
                    <div className="text-[12px] font-mono-num text-[var(--text-muted)]">
                      {lk.guardian_email} · Code: {lk.invite_code}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => mentorshipApi.parentSnapshot(lk.invite_code).then(setPreviewData)}
                      className="btn-chunky btn-chunky--secondary btn-chunky--sm"
                    >
                      <Eye className="w-3.5 h-3.5" /> {mp.previewParent}
                    </button>
                    <button
                      type="button"
                      onClick={() => mentorshipApi.deleteGuardianLink(lk.id).then(() => setLinks((p) => p.filter((x) => x.id !== lk.id)))}
                      className="btn-chunky btn-chunky--ghost btn-chunky--sm text-[var(--danger)]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[var(--border-muted)] text-[12.5px]">
                  {(["share_roadmap", "share_exams", "share_documents", "share_financial"] as const).map((k) => (
                    <div key={k} className="between gap-2">
                      <span>{k.replace("share_", "").toUpperCase()}</span>
                      <Switch
                        checked={lk[k]}
                        onChange={(val) =>
                          mentorshipApi.updateGuardianLink(lk.id, { [k]: val }).then((upd) =>
                            setLinks((p) => p.map((x) => (x.id === upd.id ? upd : x)))
                          )
                        }
                        label={k}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal open={Boolean(bookMentor)} onClose={() => setBookMentor(null)} label={mp.bookBtn}>
        {bookMentor && (
          <form onSubmit={handleBook} className="grid gap-4">
            <h2 className="t-h3">{bookMentor.name}</h2>
            <input type="text" required value={bookTopic} onChange={(e) => setBookTopic(e.target.value)} className="input" />
            <Select<string>
              value={bookSlot}
              onChange={setBookSlot}
              options={(bookMentor.available_slots.length ? bookMentor.available_slots : ["Sat 16:00"]).map((s) => ({ value: s, label: s }))}
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setBookMentor(null)} className="btn-chunky btn-chunky--secondary">{t.common.cancel}</button>
              <button type="submit" className="btn-chunky btn-chunky--primary">{mp.bookBtn}</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(reportMentor)} onClose={() => setReportMentor(null)} label={mp.reportBtn}>
        {reportMentor && (
          <form onSubmit={handleReport} className="grid gap-4">
            <h2 className="t-h3">{mp.reportBtn} · {reportMentor.name}</h2>
            <input type="text" required value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="input" />
            <textarea rows={3} value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} className="textarea" placeholder="Describe incident..." />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReportMentor(null)} className="btn-chunky btn-chunky--secondary">{t.common.cancel}</button>
              <button type="submit" className="btn-chunky btn-chunky--danger">{mp.reportBtn}</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(previewData)} onClose={() => setPreviewData(null)} label={mp.previewParent}>
        <div className="grid gap-3">
          <h2 className="t-h3">{mp.previewParent}</h2>
          <pre className="p-3 rounded-[10px] bg-[var(--bg-surface-elevated)] text-[12px] overflow-auto max-h-[60vh]">
            {JSON.stringify(previewData, null, 2)}
          </pre>
        </div>
      </Modal>
    </DashboardShell>
  );
}

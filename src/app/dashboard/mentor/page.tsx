"use client";

import { Bot, Check, CheckCircle2, Copy, Crown, FileText, HeartHandshake, Languages, RefreshCw, Send, Sparkles, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { PageHeader, Progress, Segmented } from "@/components/ui";
import { DICTS, getStoredLocale, useT } from "@/i18n";
import { ApiError, authApi, copilotApi, preparationApi, universitiesApi } from "@/lib/api";
import type { AIQuota, CopilotResponse, EssayReview, EssayType, MentorChatMessage, University } from "@/types/api";
import { Select } from "@/components/ui/select";

type TabType = "chat" | "copilot" | "essay";

/** Current-locale strings for async handlers. */
const msg = () => DICTS[getStoredLocale()].mentorPage;

export default function MentorAndEssayPage() {
  const { t, f, formatDate } = useT();
  const mp = t.mentorPage;
  const ESSAY_TYPES: { value: EssayType; label: string }[] = [
    { value: "COMMON_APP", label: mp.tCommon },
    { value: "SUPPLEMENTAL", label: mp.tSupp },
    { value: "CSC_STUDY_PLAN", label: mp.tCsc },
    { value: "MOTIVATION_LETTER", label: mp.tMot },
  ];
  const QUICK_PROMPTS = [mp.q1, mp.q2, mp.q3];
  const [quota, setQuota] = useState<AIQuota | null>(null);
  const [tab, setTab] = useState<TabType>("chat");

  const [universities, setUniversities] = useState<University[]>([]);
  const [messages, setMessages] = useState<MentorChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatUniId, setChatUniId] = useState<string>("");
  const [sendingMsg, setSendingMsg] = useState(false);

  const [essays, setEssays] = useState<EssayReview[]>([]);
  const [selectedEssay, setSelectedEssay] = useState<EssayReview | null>(null);
  const [essayType, setEssayType] = useState<EssayType>("COMMON_APP");
  const [essayUniId, setEssayUniId] = useState<string>("");
  const [essayTitle, setEssayTitle] = useState("");
  const [essayContent, setEssayContent] = useState("");
  const [submittingEssay, setSubmittingEssay] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [limitReached, setLimitReached] = useState(false);
  const [copiedId, setCopiedId] = useState<number | "chat" | null>(null);

  const [copilotMode, setCopilotMode] = useState<"copilot" | "support">("copilot");
  const [copilotInput, setCopilotInput] = useState("");
  const [copilotBusy, setCopilotBusy] = useState(false);
  const [copilotRes, setCopilotRes] = useState<CopilotResponse | null>(null);
  const [execNotice, setExecNotice] = useState<string | null>(null);

  const [revisingId, setRevisingId] = useState<number | null>(null);
  const [translateTarget, setTranslateTarget] = useState("English");
  const [translatedText, setTranslatedText] = useState<string | null>(null);
  const [translating, setTranslating] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const copyText = async (text: string, id: number | "chat") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const essayWordCount = essayContent.trim() ? essayContent.trim().split(/\s+/).length : 0;
  const wordTarget =
    essayType === "CSC_STUDY_PLAN"
      ? { min: 600, max: 1000, label: "600–900+" }
      : essayType === "COMMON_APP"
        ? { min: 450, max: 650, label: "450–650" }
        : { min: 250, max: 500, label: "250–500" };

  useEffect(() => {
    let active = true;
    Promise.all([
      preparationApi.getMentorMessages(),
      preparationApi.listEssays(),
      universitiesApi.list({ page: 1 }),
    ])
      .then(([msgRes, essayRes, uniRes]) => {
        if (!active) return;
        setMessages(msgRes);
        setEssays(essayRes);
        if (essayRes.length > 0) {
          setSelectedEssay((prev) => prev ?? essayRes[0]);
        }
        setUniversities(uniRes.results);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : msg().errLoad);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    authApi
      .getAiQuota()
      .then((q) => {
        if (!active) return;
        setQuota(q);
        if (!q.is_pro && q.remaining === 0) setLimitReached(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? chatInput).trim();
    if (text.length < 2) return;
    setError(null);
    setSendingMsg(true);
    try {
      const res = await preparationApi.sendMentorMessage(
        text,
        chatUniId ? Number(chatUniId) : null
      );
      setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
      if (res.ai_quota) {
        setQuota(res.ai_quota);
        if (!res.ai_quota.is_pro && res.ai_quota.remaining === 0) setLimitReached(true);
      }
      if (!textOverride) setChatInput("");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 403 && err.code === "ai_daily_limit_reached") {
          setLimitReached(true);
          const q = (err.data as { ai_quota?: AIQuota } | undefined)?.ai_quota;
          if (q) setQuota(q);
        } else {
          setError(err.message);
        }
      } else {
        setError(msg().errSend);
      }
    } finally {
      setSendingMsg(false);
    }
  };

  const handleSubmitEssay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!essayTitle.trim() || !essayContent.trim()) return;
    setError(null);
    setSubmittingEssay(true);
    try {
      const saved = revisingId
        ? await preparationApi.reviseEssay(revisingId, essayContent.trim(), essayTitle.trim())
        : await preparationApi.submitEssay({
            university: essayUniId ? Number(essayUniId) : null,
            essay_type: essayType,
            title: essayTitle.trim(),
            content: essayContent.trim(),
          });
      setEssays((prev) =>
        revisingId ? prev.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...prev]
      );
      setSelectedEssay(saved);
      setRevisingId(null);
      setEssayTitle("");
      setEssayContent("");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 403 && err.code === "ai_daily_limit_reached") {
          setLimitReached(true);
          const q = (err.data as { ai_quota?: AIQuota } | undefined)?.ai_quota;
          if (q) setQuota(q);
        } else {
          setError(err.message);
        }
      } else {
        setError(msg().errEssay);
      }
    } finally {
      setSubmittingEssay(false);
    }
  };

  const handleDeleteEssay = async (id: number) => {
    try {
      await preparationApi.deleteEssay(id);
      setEssays((prev) => prev.filter((item) => item.id !== id));
      if (selectedEssay?.id === id) {
        setSelectedEssay(null);
      }
      if (revisingId === id) {
        setRevisingId(null);
      }
    } catch (err) {
      if (err instanceof ApiError) setError(err.message);
    }
  };

  const handleAskCopilot = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = copilotInput.trim();
    if (!q) return;
    setCopilotBusy(true);
    setError(null);
    setExecNotice(null);
    try {
      const res = await copilotApi.ask(q, chatUniId ? Number(chatUniId) : null, copilotMode);
      setCopilotRes(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errSend);
    } finally {
      setCopilotBusy(false);
    }
  };

  const handleExecuteAction = async (action_type: string, payload: Record<string, unknown>) => {
    setExecNotice(null);
    try {
      const res = await copilotApi.execute(action_type, payload);
      setExecNotice(typeof res?.message === "string" ? res.message : "Executed!");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errSend);
    }
  };

  const handleTranslateDraft = async () => {
    const src = essayContent.trim() || selectedEssay?.content || "";
    if (!src) return;
    setTranslating(true);
    setError(null);
    try {
      const res = await copilotApi.translateDraft(src, translateTarget);
      setTranslatedText(res.translated_text || "");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : msg().errSend);
    } finally {
      setTranslating(false);
    }
  };

  return (
    <DashboardShell>
      <PageHeader
        icon={Bot}
        title={mp.title}
        subtitle={mp.subtitle}
        actions={
          <Segmented
            value={tab}
            onChange={setTab}
            label={mp.title}
            options={[
              {
                value: "chat",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <Bot className="w-3.5 h-3.5" />
                    {mp.tabChat}
                  </span>
                ),
              },
              {
                value: "copilot",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Copilot RAG
                  </span>
                ),
              },
              {
                value: "essay",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    {f(mp.tabEssays, { n: essays.length })}
                  </span>
                ),
              },
            ]}
          />
        }
      />

      {quota && (
        <div className="card card-pad !py-4 grid gap-2">
          <div className="between flex-wrap">
            <span className="t-small font-semibold flex items-center gap-2">
              <Bot className="w-4 h-4 text-[var(--accent-text)]" />
              {quota.is_pro
                ? t.mentor.quotaPro
                : f(t.mentor.quotaLeft, { n: quota.remaining ?? 0, total: quota.daily_limit ?? 0 })}
            </span>
            {!quota.is_pro && (
              <Link href="/dashboard/settings#subscription" className="btn-chunky btn-chunky--gold btn-chunky--sm">
                <Crown className="w-4 h-4" fill="currentColor" /> {t.mentor.upgrade}
              </Link>
            )}
          </div>
          {!quota.is_pro && quota.daily_limit ? (
            <Progress
              value={((quota.remaining ?? 0) / quota.daily_limit) * 100}
              small
              tone={(quota.remaining ?? 0) <= 3 ? "streak" : "accent"}
              label={f(t.mentor.quotaLeft, { n: quota.remaining ?? 0, total: quota.daily_limit ?? 0 })}
            />
          ) : null}
        </div>
      )}

      {limitReached && tab === "chat" && (
        <div className="card card--inverse card-pad grid gap-2" role="alert">
          <h2 className="t-h3 flex items-center gap-2">
            <Crown className="w-6 h-6 text-[var(--xp)]" fill="currentColor" />
            {t.mentor.limitTitle}
          </h2>
          <p className="t-small opacity-80">
            {f(t.mentor.limitDesc, {
              n: quota?.daily_limit ?? 15,
              time: quota ? formatDate(quota.resets_at, { hour: "2-digit", minute: "2-digit" }) : "00:00",
            })}
          </p>
          <Link href="/dashboard/settings#subscription" className="btn-chunky btn-chunky--gold w-fit mt-1">
            <Crown className="w-4 h-4" fill="currentColor" /> {t.mentor.upgrade}
          </Link>
        </div>
      )}

      {error && (
        <div className="banner banner--error t-small" role="alert">
          <span>{error}</span>
        </div>
      )}

      {tab === "chat" ? (
        <section className="card card-pad flex flex-col gap-4">
          {/* Context University Selector */}
          <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-[var(--border-subtle)]">
            <div className="t-eyebrow">
              {mp.uniContext}
            </div>
            <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      messages.map((m) => `${m.role === "USER" ? "You" : "Mentor"}: ${m.message}`).join("\n\n"),
                      "chat"
                    )
                  }
                  className="btn-chunky btn-chunky--secondary btn-chunky--sm"
                >
                  {copiedId === "chat" ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === "chat" ? mp.copiedReply : mp.exportChat}
                </button>
              )}
              <div className="relative min-w-0 max-w-full flex-1 sm:flex-none">
                <Select<string>
                  aria-label={mp.uniContext}
                  value={chatUniId}
                  onChange={setChatUniId}
                  size="sm"
                  popoverMinWidth={280}
                  options={[{ value: "", label: mp.generalProfile }, ...universities.map((u) => ({ value: String(u.id), label: u.name, sub: u.city, meta: u.country }))]}
                />
              </div>
            </div>
          </div>

          {/* Messages */}
          <div className="h-[400px] overflow-y-auto flex flex-col gap-3 pr-1">
            {loading ? (
              <div className="m-auto text-[14px] text-[var(--text-muted)] font-semibold">
                {mp.loadingChat}
              </div>
            ) : messages.length === 0 ? (
              <div className="m-auto text-center max-w-[420px]">
                <div className="w-12 h-12 rounded-[14px] bg-[var(--accent-soft)] border border-[var(--border-subtle)] grid place-items-center mx-auto mb-3">
                  <Bot className="w-6 h-6 text-[var(--accent-text)]" />
                </div>
                <div className="font-display font-bold text-[17px]">
                  {mp.online}
                </div>
                <p className="text-[13.5px] text-[var(--text-secondary)] mt-1">
                  {mp.emptyDesc}
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === "USER";
                return (
                  <div
                    key={msg.id}
                    className={`max-w-[82%] px-4 py-3 rounded-[14px] text-[13.5px] leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? "self-end bg-[var(--accent)] text-white font-semibold rounded-br-xs"
                        : "self-start bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] rounded-bl-xs"
                    }`}
                  >
                    {msg.university_name && (
                      <div
                        className={`text-[11px] font-bold mb-1 ${
                          isUser ? "text-white/80" : "text-[var(--accent-text)]"
                        }`}
                      >
                        🎓 {msg.university_name}
                      </div>
                    )}
                    {msg.message}
                    {!isUser && (
                      <div className="mt-2 pt-1.5 border-t border-[var(--border-muted)] flex justify-end">
                        <button
                          type="button"
                          onClick={() => copyText(msg.message, msg.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          {copiedId === msg.id ? <Check className="w-3 h-3 text-[var(--success)]" /> : <Copy className="w-3 h-3" />}
                          {copiedId === msg.id ? mp.copiedReply : mp.copyReply}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick Prompts */}
          <div className="flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sendingMsg || limitReached}
                onClick={() => handleSendMessage(q)}
                className="chip"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex gap-2.5 pt-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={mp.inputPh}
              className="input flex-1 min-w-0"
            />
            <button
              type="submit"
              disabled={sendingMsg || limitReached || chatInput.trim().length < 2}
              className="btn-chunky btn-chunky--primary shrink-0"
            >
              <Send className="w-4 h-4" />
              {sendingMsg ? "..." : mp.send}
            </button>
          </form>
        </section>
      ) : tab === "copilot" ? (
        <section className="card card-pad grid gap-4">
          <div className="flex items-center justify-between gap-3 flex-wrap pb-3 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCopilotMode("copilot")}
                className={`chip ${copilotMode === "copilot" ? "is-selected" : ""}`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                AI Copilot (RAG + Actions)
              </button>
              <button
                type="button"
                onClick={() => setCopilotMode("support")}
                className={`chip ${copilotMode === "support" ? "is-selected" : ""}`}
              >
                <HeartHandshake className="w-3.5 h-3.5" />
                Support & Anti-Stress
              </button>
            </div>
            <div className="min-w-[220px]">
              <Select<string>
                aria-label={mp.uniContext}
                value={chatUniId}
                onChange={setChatUniId}
                size="sm"
                options={[{ value: "", label: mp.generalProfile }, ...universities.map((u) => ({ value: String(u.id), label: u.name, sub: u.city }))]}
              />
            </div>
          </div>

          <form onSubmit={handleAskCopilot} className="flex gap-2.5 flex-wrap sm:flex-nowrap">
            <input
              type="text"
              value={copilotInput}
              onChange={(e) => setCopilotInput(e.target.value)}
              placeholder={
                copilotMode === "support"
                  ? "Feeling stressed about IELTS or deadlines? Ask for a calm step-by-step plan..."
                  : "Ask about CSC requirements, readiness gaps, or say 'Create a 6-month roadmap'..."
              }
              className="input flex-1 min-w-[200px]"
            />
            <button type="submit" disabled={copilotBusy || !copilotInput.trim()} className="btn-chunky btn-chunky--primary shrink-0">
              <Send className="w-4 h-4" />
              {copilotBusy ? "..." : mp.send}
            </button>
          </form>

          {execNotice && <div className="banner banner--info text-[13px]">{execNotice}</div>}

          {copilotRes && (
            <div className="grid gap-4">
              <div className="p-4 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[14px] whitespace-pre-wrap leading-relaxed">
                {copilotRes.reply}
              </div>

              {copilotRes.suggested_actions.length > 0 && (
                <div className="grid gap-2">
                  <div className="t-eyebrow text-[var(--accent-text)]">Suggested Actions (Confirm to run)</div>
                  <div className="flex flex-wrap gap-2">
                    {copilotRes.suggested_actions.map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => handleExecuteAction(act.action_type, act.payload)}
                        className="btn-chunky btn-chunky--primary btn-chunky--sm"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {act.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {copilotRes.citations.length > 0 && (
                <div className="grid gap-2">
                  <div className="t-eyebrow">Verified RAG Sources</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {copilotRes.citations.map((c, idx) => (
                      <div key={idx} className="p-3 rounded-[10px] border border-[var(--border-subtle)] text-[12.5px] grid gap-1">
                        <div className="font-semibold text-[var(--text-primary)]">{c.title}</div>
                        <div className="text-[var(--text-secondary)] line-clamp-2">{c.excerpt}</div>
                        {c.source_url && (
                          <a href={c.source_url} target="_blank" rel="noreferrer" className="text-[11.5px] text-[var(--accent-text)] underline truncate">
                            {c.source_url}
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-5 items-start">
          {/* Submit Essay Form */}
          <section className="card card-pad">
            <h2 className="t-h3 mb-4">
              {mp.submitTitle}
            </h2>
            <form onSubmit={handleSubmitEssay} className="flex flex-col gap-3.5">
              <div>
                <label className="field-label mb-1">
                  {mp.docType}
                </label>
                <div className="relative">
                  <Select<EssayType>
                    aria-label={mp.docType}
                    value={essayType}
                    onChange={setEssayType}
                    options={ESSAY_TYPES.map((x) => ({ value: x.value, label: x.label }))}
                  />
                </div>
              </div>

              <div>
                <label className="field-label mb-1">
                  {mp.targetUni}
                </label>
                <div className="relative">
                  <Select<string>
                    aria-label={mp.targetUni}
                    value={essayUniId}
                    onChange={setEssayUniId}
                    options={[{ value: "", label: mp.noUni }, ...universities.map((u) => ({ value: String(u.id), label: u.name, sub: u.city }))]}
                  />
                </div>
              </div>

              <div>
                <label className="field-label mb-1">
                  {mp.essayTitle}
                </label>
                <input
                  type="text"
                  required
                  value={essayTitle}
                  onChange={(e) => setEssayTitle(e.target.value)}
                  placeholder={mp.titlePh}
                  className="input"
                />
              </div>

              <div>
                <label className="field-label mb-1">
                  {mp.essayText}
                </label>
                <textarea
                  rows={8}
                  required
                  value={essayContent}
                  onChange={(e) => setEssayContent(e.target.value)}
                  placeholder={mp.textPh}
                  className="textarea"
                />
                <div className="mt-1.5 flex items-center justify-between gap-2 text-[11.5px] font-mono-num text-[var(--text-muted)]">
                  <span>{f(mp.wordMeter, { n: essayWordCount, target: wordTarget.label })}</span>
                  <span
                    className={
                      essayWordCount >= wordTarget.min
                        ? "text-[var(--success)] font-semibold"
                        : "text-[var(--text-muted)]"
                    }
                  >
                    {essayWordCount >= wordTarget.min ? mp.targetReady : mp.targetMore}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap mt-1">
                <button
                  type="submit"
                  disabled={submittingEssay}
                  className="btn-chunky btn-chunky--primary flex-1"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submittingEssay ? mp.analyzing : revisingId ? "Save Revision (v+1)" : mp.check}
                </button>
                {revisingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setRevisingId(null);
                      setEssayTitle("");
                      setEssayContent("");
                    }}
                    className="btn-chunky btn-chunky--secondary btn-chunky--sm"
                  >
                    New Essay
                  </button>
                )}
              </div>
            </form>

            <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] grid gap-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="t-eyebrow flex items-center gap-1.5">
                  <Languages className="w-3.5 h-3.5" />
                  AI Academic Draft Translator
                </span>
                <div className="flex items-center gap-2">
                  <select
                    value={translateTarget}
                    onChange={(e) => setTranslateTarget(e.target.value)}
                    className="input !h-8 !py-0 text-[12px]"
                  >
                    <option value="English">English</option>
                    <option value="Russian">Russian</option>
                    <option value="Chinese">Chinese</option>
                    <option value="German">German</option>
                  </select>
                  <button
                    type="button"
                    disabled={translating || (!essayContent.trim() && !selectedEssay?.content)}
                    onClick={handleTranslateDraft}
                    className="btn-chunky btn-chunky--secondary btn-chunky--sm"
                  >
                    {translating ? "..." : "Translate Draft"}
                  </button>
                </div>
              </div>
              {translatedText && (
                <div className="p-3 rounded-[10px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[13px] whitespace-pre-wrap">
                  {translatedText}
                </div>
              )}
            </div>
          </section>

          {/* Essay Review Results & History */}
          <section className="flex flex-col gap-4">
            {selectedEssay ? (
              <div className="card card-pad">
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="pill pill--sm pill--accent">
                        {f(mp.words, { type: selectedEssay.essay_type, n: selectedEssay.word_count })}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setRevisingId(selectedEssay.id);
                          setEssayTitle(selectedEssay.title);
                          setEssayContent(selectedEssay.content);
                          setEssayType(selectedEssay.essay_type);
                        }}
                        className="btn-chunky btn-chunky--secondary btn-chunky--sm"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Revise draft
                      </button>
                    </div>
                    <h3 className="t-h4 mt-1.5">
                      {selectedEssay.title}
                    </h3>
                  </div>
                  <div className="font-mono-num text-[20px] font-bold px-3 py-1 rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-text)] shrink-0">
                    {selectedEssay.overall_score}/100
                  </div>
                </div>

                {selectedEssay.versions && selectedEssay.versions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {selectedEssay.versions.map((v) => (
                      <span key={v.id} className="pill pill--sm">
                        v{v.version_number}: {v.overall_score}/100 ({v.word_count}w)
                      </span>
                    ))}
                  </div>
                )}

                <p className="text-[14px] text-[var(--text-secondary)] mt-4">
                  {selectedEssay.feedback_summary}
                </p>

                {selectedEssay.strengths.length > 0 && (
                  <div className="mt-4">
                    <div className="font-bold text-[13.5px] text-[var(--success)] mb-1.5">
                      {mp.strengths}
                    </div>
                    <ul className="text-[13px] text-[var(--text-secondary)] flex flex-col gap-1">
                      {selectedEssay.strengths.map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedEssay.improvements.length > 0 && (
                  <div className="mt-4">
                    <div className="font-bold text-[13.5px] text-[var(--gold)] mb-1.5">
                      {mp.improve}
                    </div>
                    <ul className="text-[13px] text-[var(--text-secondary)] flex flex-col gap-1">
                      {selectedEssay.improvements.map((imp, i) => (
                        <li key={i}>• {imp}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="card card-pad text-center text-[14px] text-[var(--text-secondary)]">
                {mp.pickHint}
              </div>
            )}

            {essays.length > 0 && (
              <div className="card card-pad">
                <h3 className="t-h4 mb-3">
                  {mp.history}
                </h3>
                <div className="flex flex-col gap-2">
                  {essays.map((item) => (
                    <div
                      key={item.id}
                      className={`p-3 rounded-[12px] border flex items-center justify-between gap-2 cursor-pointer transition-all ${
                        selectedEssay?.id === item.id
                          ? "bg-[var(--accent-soft)] border-[var(--accent)]"
                          : "bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)]"
                      }`}
                      onClick={() => setSelectedEssay(item)}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[13.5px] truncate">{item.title}</div>
                        <div className="text-[11.5px] text-[var(--text-muted)]">
                          {f(mp.words, { type: item.essay_type, n: item.word_count })}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="pill pill--sm pill--accent font-mono-num">
                          {item.overall_score}/100
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteEssay(item.id);
                          }}
                          className="p-1.5 rounded-lg hover:bg-[var(--danger-soft)] text-[var(--danger)]"
                          title={mp.remove}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </DashboardShell>
  );
}

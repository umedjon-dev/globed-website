"use client";

import { motion } from "framer-motion";
import {
  Captions,
  History,
  Languages,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  Volume2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Modal, PageHeader } from "@/components/ui";
import { Select } from "@/components/ui/select";
import { DICTS, format, getStoredLocale, useT } from "@/i18n";
import { ApiError, speakingApi } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import type { SpeakingSession } from "@/types/api";

const LANGUAGES = [
  { value: "English", bcp47: "en-US" },
  { value: "Chinese", bcp47: "zh-CN" },
  { value: "German", bcp47: "de-DE" },
  { value: "French", bcp47: "fr-FR" },
  { value: "Spanish", bcp47: "es-ES" },
];

const spMsg = () => DICTS[getStoredLocale()].speakPage;

function getLangCode(language: string): string {
  const found = LANGUAGES.find(
    (l) => l.value.toLowerCase() === language.toLowerCase()
  );
  return found?.bcp47 || "en-US";
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResultItem {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultItem>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

export default function SpeakingPage() {
  const { t, f, formatDate } = useT();
  const sp = t.speakPage;

  const { profile } = useAuth();
  const [sessions, setSessions] = useState<SpeakingSession[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [activeSession, setActiveSession] = useState<SpeakingSession | null>(null);
  const [language, setLanguage] = useState("English");
  const [scenario, setScenario] = useState("Admissions Interview");
  const [sessionMode, setSessionMode] = useState<"CONVERSATION" | "INTERVIEW">("CONVERSATION");
  const [interviewUniId, setInterviewUniId] = useState<string>("");

  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [inLiveCall, setInLiveCall] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const [interimTranscript, setInterimTranscript] = useState("");
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [fallbackText, setFallbackText] = useState("");
  const [showFallbackInput, setShowFallbackInput] = useState(false);
  const [noTtsVoiceLang, setNoTtsVoiceLang] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [speechSupported] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  });

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const finalTranscriptRef = useRef<string>("");
  const interimTranscriptRef = useRef<string>("");
  const activeSessionRef = useRef<SpeakingSession | null>(null);

  const inLiveCallRef = useRef(false);
  const isMutedRef = useRef(false);
  const aiSpeakingRef = useRef(false);
  const sendingRef = useRef(false);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ttsDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ttsWatchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ttsPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const ttsTokenRef = useRef(0);
  const sessionReqIdRef = useRef(0);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const flushingRef = useRef(false);

  const startRecognitionRef = useRef<() => void>(() => {});
  const sendSpokenTextRef = useRef<(txt: string) => Promise<void>>(async () => {});

  useEffect(() => {
    activeSessionRef.current = activeSession;
  }, [activeSession]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.getVoices();
    const handleVoicesChanged = () => {
      window.speechSynthesis.getVoices();
    };
    window.speechSynthesis.addEventListener?.("voiceschanged", handleVoicesChanged);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", handleVoicesChanged);
      window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    let active = true;
    speakingApi
      .listSessions()
      .then((list) => {
        if (!active) return;
        setSessions(list);
        if (list.length > 0) {
          setActiveSession(list[0]);
          setLanguage(list[0].language);
          setScenario(list[0].scenario);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : spMsg().errLoad);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const clearTimers = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const stopRecognitionNow = useCallback(() => {
    clearTimers();
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      try {
        rec.onend = null;
        rec.onresult = null;
        rec.onerror = null;
        rec.abort?.();
      } catch {
        // Ignore
      }
    }
    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    setInterimTranscript("");
    setListening(false);
  }, [clearTimers]);

  const clearTtsTimers = useCallback(() => {
    if (ttsDelayTimerRef.current) {
      clearTimeout(ttsDelayTimerRef.current);
      ttsDelayTimerRef.current = null;
    }
    if (ttsWatchdogRef.current) {
      clearTimeout(ttsWatchdogRef.current);
      ttsWatchdogRef.current = null;
    }
    if (ttsPollRef.current) {
      clearInterval(ttsPollRef.current);
      ttsPollRef.current = null;
    }
    activeUtteranceRef.current = null;
  }, []);

  const stopAiVoice = useCallback(() => {
    ttsTokenRef.current += 1;
    clearTtsTimers();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    aiSpeakingRef.current = false;
    setAiSpeaking(false);
  }, [clearTtsTimers]);

  const stopLiveCall = useCallback(() => {
    inLiveCallRef.current = false;
    setInLiveCall(false);
    stopRecognitionNow();
    stopAiVoice();
  }, [stopAiVoice, stopRecognitionNow]);

  useEffect(() => {
    return () => {
      stopLiveCall();
    };
  }, [stopLiveCall]);

  // Schedule microphone resume strictly AFTER AI stops speaking (prevents self-hearing!)
  const scheduleMicResumeAfterAi = useCallback(() => {
    if (!inLiveCallRef.current || isMutedRef.current || sendingRef.current) return;
    if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
    restartTimerRef.current = setTimeout(() => {
      if (inLiveCallRef.current && !isMutedRef.current && !aiSpeakingRef.current && !sendingRef.current) {
        startRecognitionRef.current();
      }
    }, 320);
  }, []);

  const speakText = useCallback(
    (text: string, langName: string) => {
      clearTtsTimers();
      const token = ++ttsTokenRef.current;
      if (typeof window === "undefined" || !("speechSynthesis" in window) || !text.trim()) {
        aiSpeakingRef.current = false;
        setAiSpeaking(false);
        scheduleMicResumeAfterAi();
        return;
      }

      // Always pause microphone while AI speaks so laptop speakers never trigger self-hearing
      stopRecognitionNow();
      window.speechSynthesis.cancel();
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const normTag = (tag: string) => tag.toLowerCase().replace(/_/g, "-");
      const targetCode = getLangCode(langName);
      const shortLang = normTag(targetCode).split("-")[0];
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice =
        voices.find((v) => normTag(v.lang) === normTag(targetCode)) ||
        voices.find((v) => normTag(v.lang).startsWith(`${shortLang}-`) || normTag(v.lang) === shortLang);

      // Avoid Chrome stalling if voices are loaded and this language has no voice on device
      if (voices.length > 0 && !preferredVoice) {
        setNoTtsVoiceLang(langName);
        aiSpeakingRef.current = false;
        setAiSpeaking(false);
        scheduleMicResumeAfterAi();
        return;
      }
      setNoTtsVoiceLang(null);

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = targetCode;
      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }
      utterance.rate = 0.96;
      activeUtteranceRef.current = utterance;

      let settled = false;
      const finishSpeech = () => {
        if (settled || ttsTokenRef.current !== token) return;
        settled = true;
        clearTtsTimers();
        aiSpeakingRef.current = false;
        setAiSpeaking(false);
        scheduleMicResumeAfterAi();
      };

      utterance.onstart = () => {
        if (ttsTokenRef.current !== token) return;
        aiSpeakingRef.current = true;
        setAiSpeaking(true);
      };
      utterance.onend = finishSpeech;
      utterance.onerror = finishSpeech;

      // Bulletproof Chrome/Windows TTS watchdog so missing onend events NEVER freeze the mic
      const maxDurationMs = Math.max(4500, Math.min(22000, text.length * 140 + 2500));
      const startedAt = Date.now();
      ttsWatchdogRef.current = setTimeout(finishSpeech, maxDurationMs);
      ttsPollRef.current = setInterval(() => {
        if (settled || ttsTokenRef.current !== token) return;
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        if (Date.now() - startedAt > 1200 && !window.speechSynthesis.speaking && !window.speechSynthesis.pending) {
          finishSpeech();
        }
      }, 350);

      aiSpeakingRef.current = true;
      setAiSpeaking(true);
      // Defer speak() slightly after cancel() to avoid Chrome WebSpeech immediate-drop bug
      ttsDelayTimerRef.current = setTimeout(() => {
        if (ttsTokenRef.current === token && !settled) {
          window.speechSynthesis.speak(utterance);
        }
      }, 50);
    },
    [clearTtsTimers, scheduleMicResumeAfterAi, stopRecognitionNow]
  );

  const flushAndSendTranscript = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    const captured = (
      finalTranscriptRef.current.trim() || interimTranscriptRef.current.trim()
    ).trim();
    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    setInterimTranscript("");

    if (!captured || sendingRef.current) return;

    flushingRef.current = true;
    stopRecognitionNow();
    void sendSpokenTextRef.current(captured);
  }, [stopRecognitionNow]);

  const startRecognitionLoop = useCallback(() => {
    if (
      typeof window === "undefined" ||
      !inLiveCallRef.current ||
      isMutedRef.current ||
      aiSpeakingRef.current ||
      sendingRef.current
    ) {
      return;
    }
    const currentSession = activeSessionRef.current;
    if (!currentSession) return;

    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      setError(spMsg().noSupport);
      setShowFallbackInput(true);
      return;
    }

    stopRecognitionNow();

    const recognition = new Ctor();
    recognition.lang = getLangCode(currentSession.language);
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      if (isMutedRef.current || aiSpeakingRef.current || sendingRef.current) return;

      let interim = "";
      let finalChunk = "";
      for (let i = 0; i < event.results.length; i += 1) {
        const item = event.results[i];
        const txt = item[0]?.transcript || "";
        if (item.isFinal) {
          finalChunk += `${txt} `;
        } else {
          interim += txt;
        }
      }
      const combined = (finalChunk + interim).trim();
      if (!combined) return;

      if (finalChunk.trim()) {
        finalTranscriptRef.current = finalChunk.trim();
      }
      interimTranscriptRef.current = combined;
      setInterimTranscript(combined);

      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
      }
      silenceTimerRef.current = setTimeout(() => {
        flushAndSendTranscript();
      }, 1150);
    };

    recognition.onerror = (ev) => {
      if (ev?.error === "not-allowed" || ev?.error === "service-not-allowed") {
        setError(format(spMsg().micError, { e: ev.error }));
        stopLiveCall();
        return;
      }
      if (ev?.error && ev.error !== "no-speech" && ev.error !== "aborted") {
        setError(format(spMsg().micError, { e: ev.error }));
      }
    };

    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;

      if (!flushingRef.current) {
        const remaining = (
          finalTranscriptRef.current.trim() || interimTranscriptRef.current.trim()
        ).trim();
        finalTranscriptRef.current = "";
        interimTranscriptRef.current = "";
        setInterimTranscript("");
        if (remaining && !sendingRef.current && !aiSpeakingRef.current) {
          void sendSpokenTextRef.current(remaining);
          return;
        }
      }
      flushingRef.current = false;

      if (inLiveCallRef.current && !isMutedRef.current && !aiSpeakingRef.current && !sendingRef.current) {
        restartTimerRef.current = setTimeout(() => {
          startRecognitionRef.current();
        }, 200);
      }
    };

    recognitionRef.current = recognition;
    try {
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      recognitionRef.current = null;
      if (inLiveCallRef.current && !isMutedRef.current && !aiSpeakingRef.current && !sendingRef.current) {
        restartTimerRef.current = setTimeout(() => {
          startRecognitionRef.current();
        }, 450);
      }
    }
  }, [flushAndSendTranscript, stopLiveCall, stopRecognitionNow]);

  useEffect(() => {
    startRecognitionRef.current = startRecognitionLoop;
  }, [startRecognitionLoop]);

  const sendSpokenText = useCallback(
    async (text: string) => {
      const currentSession = activeSessionRef.current;
      const trimmed = text.trim();
      if (!currentSession || !trimmed) return;

      setError(null);
      sendingRef.current = true;
      setSending(true);
      try {
        const res = await speakingApi.sendMessage(currentSession.id, trimmed);
        setActiveSession(res.session);
        setSessions((prev) => [res.session, ...prev.filter((s) => s.id !== res.session.id)]);
        sendingRef.current = false;
        setSending(false);
        flushingRef.current = false;
        speakText(res.assistant_message.text, res.session.language);
      } catch (err) {
        sendingRef.current = false;
        setSending(false);
        flushingRef.current = false;
        setError(err instanceof ApiError ? err.message : spMsg().errSend);
        scheduleMicResumeAfterAi();
      }
    },
    [scheduleMicResumeAfterAi, speakText]
  );

  useEffect(() => {
    sendSpokenTextRef.current = sendSpokenText;
  }, [sendSpokenText]);

  const startSessionWith = useCallback(
    async (targetLang: string, targetScenario: string, enterLiveCall = true) => {
      const reqId = ++sessionReqIdRef.current;
      setError(null);
      setStarting(true);
      stopAiVoice();
      stopRecognitionNow();
      try {
        const created = await speakingApi.startSession(
          targetLang,
          targetScenario,
          sessionMode,
          interviewUniId ? Number(interviewUniId) : null
        );
        if (sessionReqIdRef.current !== reqId) return;
        setActiveSession(created);
        setSessions((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
        activeSessionRef.current = created;

        if (enterLiveCall) {
          inLiveCallRef.current = true;
          setInLiveCall(true);
          setIsMuted(false);
          isMutedRef.current = false;
          if (!speechSupported) {
            setShowFallbackInput(true);
          }
        }

        const firstAi = created.messages.find((m) => m.role === "ASSISTANT");
        if (firstAi) {
          speakText(firstAi.text, created.language);
        } else if (enterLiveCall) {
          scheduleMicResumeAfterAi();
        }
      } catch (err) {
        if (sessionReqIdRef.current !== reqId) return;
        setError(err instanceof ApiError ? err.message : spMsg().errStart);
      } finally {
        if (sessionReqIdRef.current === reqId) {
          setStarting(false);
        }
      }
    },
    [interviewUniId, scheduleMicResumeAfterAi, sessionMode, speakText, speechSupported, stopAiVoice, stopRecognitionNow]
  );

  const handleStartCall = () => {
    // Warm up browser speech synthesis synchronously inside the user click gesture
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        const warmup = new SpeechSynthesisUtterance("");
        warmup.volume = 0;
        window.speechSynthesis.speak(warmup);
      } catch {
        // Ignore TTS unlock failure
      }
    }
    void startSessionWith(language, scenario, true);
  };

  const handleLanguageChange = (nextLang: string) => {
    setLanguage(nextLang);
    setNoTtsVoiceLang(null);
    if (inLiveCallRef.current) {
      void startSessionWith(nextLang, scenario, true);
    }
  };

  const handleScenarioChange = (nextScenario: string) => {
    setScenario(nextScenario);
    if (inLiveCallRef.current) {
      void startSessionWith(language, nextScenario, true);
    }
  };

  // Manual interrupt button if user wants to cut AI short and speak immediately
  const handleInterruptAndListen = () => {
    stopAiVoice();
    if (!inLiveCallRef.current) {
      inLiveCallRef.current = true;
      setInLiveCall(true);
    }
    setIsMuted(false);
    isMutedRef.current = false;
    startRecognitionLoop();
  };

  const toggleMute = () => {
    if (!inLiveCall) return;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    isMutedRef.current = nextMuted;
    if (nextMuted) {
      stopRecognitionNow();
    } else if (!aiSpeakingRef.current && !sendingRef.current) {
      startRecognitionLoop();
    }
  };

  const languageOptions = [
    { value: "English", label: "English" },
    { value: "Chinese", label: sp.langChinese },
    { value: "German", label: sp.langGerman },
    { value: "French", label: sp.langFrench },
    { value: "Spanish", label: sp.langSpanish },
  ];

  const scenarioOptions = [
    { value: "Admissions Interview", label: sp.scenInterview },
    { value: "Free Conversation", label: sp.scenFree },
    { value: "Academic Discussion", label: sp.scenAcademic },
    { value: "Campus Life", label: sp.scenCampus },
  ];

  const activeScenarioLabel =
    scenarioOptions.find((opt) => opt.value === activeSession?.scenario)?.label ?? activeSession?.scenario;

  return (
    <div className="flex flex-col gap-5 max-w-[820px] mx-auto w-full">
      <PageHeader
        icon={PhoneCall}
        title={sp.title}
        subtitle={activeScenarioLabel || sp.scenario}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="btn-chunky btn-chunky--secondary btn-chunky--sm"
            >
              <History className="w-4 h-4" />
              {f(sp.history, { n: sessions.length })}
            </button>
            <button
              type="button"
              onClick={() => setShowSubtitles((v) => !v)}
              className={`btn-chunky btn-chunky--sm ${
                showSubtitles ? "btn-chunky--primary" : "btn-chunky--secondary"
              }`}
            >
              <Captions className="w-4 h-4" />
              {sp.subtitles}
            </button>
          </div>
        }
      />

      {/* Clean Top Controls */}
      <div className="card card-pad grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSessionMode("CONVERSATION")}
              className={`chip ${sessionMode === "CONVERSATION" ? "is-selected" : ""}`}
            >
              Fluency Practice
            </button>
            <button
              type="button"
              onClick={() => {
                setSessionMode("INTERVIEW");
                setScenario("Admissions Interview");
              }}
              className={`chip ${sessionMode === "INTERVIEW" ? "is-selected" : ""}`}
            >
              Admission Interview Simulator
            </button>
          </div>
          {sessionMode === "INTERVIEW" && (profile?.target_universities?.length ?? 0) > 0 && (
            <div className="min-w-[210px]">
              <Select<string>
                aria-label="Target University"
                value={interviewUniId}
                onChange={setInterviewUniId}
                size="sm"
                options={[
                  { value: "", label: "General Admissions Panel" },
                  ...(profile?.target_universities ?? []).map((u) => ({
                    value: String(u.id),
                    label: u.name,
                    sub: u.country,
                  })),
                ]}
              />
            </div>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-end">
          <div>
            <label className="field-label mb-1">
              {sp.language}
            </label>
            <Select<string>
              aria-label={sp.language}
              value={language}
              onChange={handleLanguageChange}
              options={languageOptions.map((l) => ({
                value: l.value,
                label: l.label,
                icon: <Languages className="w-4 h-4 text-[var(--text-muted)]" />,
              }))}
            />
          </div>

          <div>
            <label className="field-label mb-1">
              {sp.scenario}
            </label>
            <Select<string>
              aria-label={sp.scenario}
              value={scenario}
              onChange={handleScenarioChange}
              options={scenarioOptions}
            />
          </div>

          {inLiveCall ? (
            <button
              type="button"
              onClick={stopLiveCall}
              className="btn-chunky btn-chunky--danger"
            >
              <PhoneOff className="w-4 h-4" />
              {sp.endCall}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStartCall}
              disabled={starting}
              className="btn-chunky btn-chunky--primary"
            >
              <PhoneCall className="w-4 h-4" />
              {starting ? sp.connecting : sp.startCall}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="card p-4 border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger-text)] font-medium text-[13.5px]">
          {error}
        </div>
      )}

      {noTtsVoiceLang && (
        <div className="card p-3.5 border-[var(--warning)]/40 bg-[var(--warning-soft)] text-[var(--text-primary)] text-[13px]">
          {f(sp.noTtsVoice, { lang: noTtsVoiceLang })}
        </div>
      )}

      {!speechSupported && (
        <div className="card p-4 border-[var(--warning)]/40 bg-[var(--warning-soft)] text-[var(--text-primary)] text-[13.5px] flex items-center justify-between flex-wrap gap-3">
          <span>{sp.noRecognition}</span>
          <button
            type="button"
            onClick={() => setShowFallbackInput(true)}
            className="btn-chunky btn-chunky--secondary btn-chunky--sm"
          >
            {sp.enableText}
          </button>
        </div>
      )}

      {/* Minimalist Call Stage */}
      <section className="card p-8 sm:p-12 flex flex-col items-center text-center">
        {activeSession ? (
          <>
            {/* Clean Animated Sphere */}
            <div className="relative w-[180px] h-[180px] grid place-items-center mb-4">
              {(aiSpeaking || (inLiveCall && listening)) && (
                <motion.div
                  animate={{ scale: [1, 1.24, 1], opacity: [0.35, 0.08, 0.35] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                  className="absolute inset-0 rounded-full border-2 border-[var(--accent)]"
                />
              )}

              <button
                type="button"
                onClick={aiSpeaking ? handleInterruptAndListen : inLiveCall ? stopLiveCall : handleStartCall}
                className={`w-[128px] h-[128px] rounded-full grid place-items-center border cursor-pointer transition-all ${
                  aiSpeaking
                    ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)]"
                    : inLiveCall && listening
                    ? "bg-[var(--accent)] border-transparent text-white shadow-[var(--shadow-2)]"
                    : "bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)]"
                }`}
                title={aiSpeaking ? sp.circleInterruptTitle : inLiveCall ? sp.circleEndTitle : sp.circleStartTitle}
              >
                {isMuted ? (
                  <MicOff className="w-10 h-10" />
                ) : aiSpeaking ? (
                  <Volume2 className="w-10 h-10" />
                ) : inLiveCall ? (
                  <Mic className="w-10 h-10" />
                ) : (
                  <PhoneCall className="w-10 h-10" />
                )}
              </button>
            </div>

            <div className="font-display text-[18px] font-semibold mb-1">
              {sending
                ? sp.processing
                : aiSpeaking
                ? sp.stageSpeaking
                : isMuted
                ? sp.stageMuted
                : inLiveCall && listening
                ? sp.stageListening
                : sp.stageReady}
            </div>
            <div className="text-[13px] text-[var(--text-muted)] mb-5">
              {activeSession.language} · {activeScenarioLabel}
            </div>

            {interimTranscript && (
              <p className="mb-5 px-4 py-2.5 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] max-w-[520px] mx-auto">
                «{interimTranscript}»
              </p>
            )}

            <div className="flex items-center justify-center flex-wrap gap-2.5">
              {inLiveCall ? (
                <>
                  {aiSpeaking && (
                    <button
                      type="button"
                      onClick={handleInterruptAndListen}
                      className="btn-chunky btn-chunky--primary btn-chunky--sm"
                    >
                      <Mic className="w-4 h-4" />
                      {sp.answerNow}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={toggleMute}
                    className="btn-chunky btn-chunky--secondary btn-chunky--sm"
                  >
                    {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    {isMuted ? sp.unmuteMic : sp.muteMic}
                  </button>
                  <button
                    type="button"
                    onClick={stopLiveCall}
                    className="btn-chunky btn-chunky--danger-soft btn-chunky--sm"
                  >
                    <PhoneOff className="w-4 h-4" />
                    {sp.endCall}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={starting}
                  onClick={handleStartCall}
                  className="btn-chunky btn-chunky--primary"
                >
                  <PhoneCall className="w-4 h-4" />
                  {sp.startTalk}
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowFallbackInput((v) => !v)}
                className="btn-chunky btn-chunky--secondary btn-chunky--sm"
              >
                {showFallbackInput ? sp.hideText : sp.typeText}
              </button>
            </div>

            {showFallbackInput && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const txt = fallbackText.trim();
                  if (!txt || sendingRef.current) return;
                  stopRecognitionNow();
                  setFallbackText("");
                  void sendSpokenText(txt);
                }}
                className="w-full max-w-[520px] flex gap-2 mt-6"
              >
                <input
                  type="text"
                  value={fallbackText}
                  onChange={(e) => setFallbackText(e.target.value)}
                  placeholder={f(sp.answerIn, { lang: activeSession.language })}
                  className="input flex-1 min-w-0"
                />
                <button
                  type="submit"
                  disabled={sending || !fallbackText.trim()}
                  className="btn-chunky btn-chunky--primary"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            )}

            {showSubtitles && (
              <div className="w-full mt-7 pt-6 border-t border-[var(--border-subtle)] text-left flex flex-col gap-3">
                {(activeSession.level_estimate || Number(activeSession.avg_fluency_score) > 0) && (
                  <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-[var(--border-muted)] text-[12px] text-[var(--text-secondary)]">
                    <span>
                      {sp.speechLevel}{" "}
                      <strong className="text-[var(--text-primary)]">{activeSession.level_estimate || sp.detecting}</strong>
                    </span>
                    {Number(activeSession.avg_fluency_score) > 0 && (
                      <span className="pill pill--sm pill--accent font-mono-num">
                        {f(sp.fluencyScore, { n: Math.round(Number(activeSession.avg_fluency_score)) })}
                      </span>
                    )}
                  </div>
                )}

                {activeSession.rubric_scores && Object.keys(activeSession.rubric_scores).length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-[12px] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
                    {Object.entries(activeSession.rubric_scores).map(([axis, val]) => (
                      <div key={axis} className="text-center p-1.5">
                        <div className="text-[11px] uppercase text-[var(--text-muted)]">{axis}</div>
                        <div className="font-mono-num font-bold text-[16px] text-[var(--accent-text)]">{val}%</div>
                      </div>
                    ))}
                  </div>
                )}

                {activeSession.pronunciation_tips && activeSession.pronunciation_tips.length > 0 && (
                  <div className="p-3 rounded-[12px] bg-[var(--accent-soft)]/50 border border-[var(--accent)]/30 text-[12.5px] text-[var(--text-primary)]">
                    <strong>Delivery & Interview Tips:</strong> {activeSession.pronunciation_tips.join(" • ")}
                  </div>
                )}

                {activeSession.messages.map((msg) => {
                  const isUser = msg.role === "USER";
                  return (
                    <div
                      key={msg.id}
                      className={`p-4 rounded-[12px] border text-[13.5px] ${
                        isUser
                          ? "bg-[var(--accent-soft)]/50 border-[var(--accent)]/30"
                          : "bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                          {isUser ? sp.youSaid : sp.aiPartner}
                        </span>
                        {!isUser && typeof msg.fluency_score === "number" && (
                          <span className="text-[11px] font-mono-num font-bold text-[var(--accent-text)]">
                            {f(sp.fluencyScore, { n: msg.fluency_score })}
                          </span>
                        )}
                      </div>
                      <p className="text-[var(--text-primary)]">{msg.text}</p>
                      {!isUser && msg.translation && (
                        <p className="text-[12.5px] text-[var(--text-secondary)] mt-1.5">
                          <strong>{sp.translation}</strong> {msg.translation}
                        </p>
                      )}
                      {!isUser && msg.corrections && (
                        <p className="text-[12px] text-[var(--accent-text)] mt-1">
                          <strong>{sp.tip}</strong> {msg.corrections}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <div className="py-10 text-center">
            <h2 className="font-display text-[19px] font-bold">
              {loading ? sp.loadingSessions : sp.pressStart}
            </h2>
            <p className="text-[13.5px] text-[var(--text-secondary)] mt-1 max-w-[420px] mx-auto">
              {sp.startDesc}
            </p>
            {!loading && (
              <button
                type="button"
                onClick={handleStartCall}
                disabled={starting}
                className="btn-chunky btn-chunky--primary mt-5"
              >
                <PhoneCall className="w-4 h-4" />
                {sp.startCall}
              </button>
            )}
          </div>
        )}
      </section>

      <Modal open={historyOpen} onClose={() => setHistoryOpen(false)} label={sp.historyTitle} className="!max-w-[560px]">
        <div className="flex flex-col gap-4">
          <div className="between">
            <h2 className="t-h3 flex items-center gap-2">
              <History className="w-4 h-4 text-[var(--accent-text)]" />
              {sp.historyTitle}
            </h2>
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              className="hud-stat !h-8 !px-2"
              aria-label={t.common.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {sessions.length === 0 ? (
            <p className="t-small sec2 py-4 text-center">{sp.historyEmpty}</p>
          ) : (
            <div className="flex flex-col gap-2.5 max-h-[60vh] overflow-y-auto pr-1">
              {sessions.map((s) => {
                const avg = Math.round(Number(s.avg_fluency_score || 0));
                const isSelected = activeSession?.id === s.id;
                return (
                  <div
                    key={s.id}
                    className={`p-3.5 rounded-[12px] border flex items-center justify-between gap-3 ${
                      isSelected
                        ? "border-[var(--accent)] bg-[var(--accent-soft)]/50"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[14px] truncate">
                        {s.language} · {scenarioOptions.find((o) => o.value === s.scenario)?.label ?? s.scenario}
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)] mt-0.5 flex flex-wrap gap-2">
                        <span>{formatDate(s.created_at, { day: "numeric", month: "short" })}</span>
                        <span>•</span>
                        <span>{f(sp.turnsCount, { n: s.messages.length })}</span>
                        {s.level_estimate && (
                          <>
                            <span>•</span>
                            <span>{s.level_estimate}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {avg > 0 && (
                        <span className="pill pill--sm pill--accent font-mono-num">{avg}/100</span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          stopLiveCall();
                          setActiveSession(s);
                          setLanguage(s.language);
                          setScenario(s.scenario);
                          setHistoryOpen(false);
                        }}
                        className="btn-chunky btn-chunky--secondary btn-chunky--sm"
                      >
                        {sp.openSession}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

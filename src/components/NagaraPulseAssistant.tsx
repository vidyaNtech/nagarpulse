"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles, X, Send, Mic, MicOff, Volume2, VolumeX, MessageSquare, Bot,
} from "lucide-react";
import { useIssues } from "@/lib/issueStore";
import { MapPin } from "@/lib/mockData";
import { answerCivicQuestion, ChatbotReply } from "@/lib/aiChatbot";
import { WORK_ORDER_LANGS, WorkOrderLang } from "@/lib/workOrderI18n";
import { useLanguage } from "@/lib/languageStore";

interface ChatMsg {
  id: string;
  role: "user" | "bot";
  text: string;
  reply?: ChatbotReply;
}

interface SpeechRecInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { results: SpeechRecognitionResultList }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

function defaultSuggestionsForLang(l: WorkOrderLang): string[] {
  if (l === "kn") return ["ಶಿವಮೊಗ್ಗ ವರದಿ ಸ್ಥಿತಿ", "ಕರ್ನಾಟಕ ಒಟ್ಟು ವರದಿಗಳು?", "NGR-SHV-4102"];
  if (l === "hi") return ["शिवमोग्गा रिपोर्ट स्थिति", "कर्नाटक में कुल रिपोर्ट्स?", "NGR-SHV-4102"];
  return [
    "How many reports in shimoga today?",
    "How many reports all over Karnataka?",
    "Which ward has most problems?",
    "Show flagged fund misuse bills",
  ];
}

export default function NagaraPulseAssistant() {
  const { issues } = useIssues();
  const { lang, setLang, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [activeIssueId, setActiveIssueId] = useState<string | null>(null);
  const [voiceReplyOn, setVoiceReplyOn] = useState(true);
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: "welcome",
      role: "bot",
      text: t.aiWelcomeText,
      reply: {
        text: "",
        suggestedFollowUps: defaultSuggestionsForLang(lang),
      },
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<SpeechRecInstance | null>(null);

  // Keep welcome message synchronized with global language switch
  useEffect(() => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === "welcome"
          ? {
              ...m,
              text: t.aiWelcomeText,
              reply: { text: "", suggestedFollowUps: defaultSuggestionsForLang(lang) },
            }
          : m,
      ),
    );
  }, [lang, t.aiWelcomeText]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const w = window as unknown as {
        SpeechRecognition?: new () => SpeechRecInstance;
        webkitSpeechRecognition?: new () => SpeechRecInstance;
      };
      setSpeechSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    }
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  const speakText = useCallback(
    (txt: string, targetLang: WorkOrderLang) => {
      if (typeof window === "undefined" || !window.speechSynthesis) return;
      window.speechSynthesis.cancel();
      const clean = txt.replace(/[🚨📍⏱📸📝🤖•🔥🏷]/g, "").slice(0, 420);
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = targetLang === "kn" ? "kn-IN" : targetLang === "hi" ? "hi-IN" : "en-IN";
      utter.rate = 0.96;
      window.speechSynthesis.speak(utter);
    },
    [],
  );

  const sendQuery = useCallback(
    (rawText: string) => {
      const q = rawText.trim();
      if (!q) return;

      const userMsg: ChatMsg = {
        id: `u_${Date.now()}`,
        role: "user",
        text: q,
      };

      const reply = answerCivicQuestion({
        query: q,
        issues,
        activeIssueId,
        lang,
      });

      if (reply.matchedIssue) {
        setActiveIssueId(reply.matchedIssue.id);
      }

      const botMsg: ChatMsg = {
        id: `b_${Date.now() + 1}`,
        role: "bot",
        text: reply.text,
        reply,
      };

      setMessages((prev) => [...prev, userMsg, botMsg]);
      setInput("");

      if (voiceReplyOn) {
        speakText(reply.text, lang);
      }
    },
    [issues, activeIssueId, lang, voiceReplyOn, speakText],
  );

  const toggleVoiceInput = () => {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) return;

    const rec = new SR();
    rec.lang = lang === "kn" ? "kn-IN" : lang === "hi" ? "hi-IN" : "en-IN";
    rec.continuous = false;
    rec.interimResults = false;

    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript ?? "";
      setListening(false);
      if (transcript.trim()) {
        sendQuery(transcript);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  const activeTicket: MapPin | undefined = activeIssueId
    ? issues.find((i) => i.id === activeIssueId)
    : undefined;

  return (
    <>
      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-24 lg:bottom-5 right-5 z-[8500] inline-flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-extrabold shadow-2xl hover:from-indigo-700 hover:to-violet-700 transition-all border border-white/20"
        aria-label={t.aiAssistantTitle}
      >
        <Bot size={16} />
        <span className="hidden sm:inline">{t.aiAssistantTitle}</span>
        <span className="sm:hidden">{t.aiHelpShort}</span>
      </button>

      {/* Floating Assistant Drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="fixed bottom-20 right-4 sm:right-5 z-[8600] w-[calc(100vw-2rem)] sm:w-[400px] h-[540px] max-h-[78vh] bg-white rounded-3xl shadow-2xl border border-indigo-200 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-violet-800 text-white px-4 py-3 flex-shrink-0 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
                    <Sparkles size={15} className="text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold truncate">{t.aiAssistantTitle}</p>
                    <p className="text-[10px] text-indigo-200 truncate">
                      {activeTicket
                        ? `${activeTicket.ticketId} (${activeTicket.wardName})`
                        : `${issues.length} ${t.liveAccessReports}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (voiceReplyOn && typeof window !== "undefined" && window.speechSynthesis) {
                        window.speechSynthesis.cancel();
                      }
                      setVoiceReplyOn((v) => !v);
                    }}
                    className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
                    title={voiceReplyOn ? "Mute Spoken Replies" : "Enable Spoken Replies"}
                  >
                    {voiceReplyOn ? <Volume2 size={13} /> : <VolumeX size={13} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
                    aria-label={t.close}
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              {/* Language pills — synced globally */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-indigo-200 font-semibold">{t.voiceChatLang}</span>
                <div className="flex gap-1">
                  {WORK_ORDER_LANGS.map((l) => (
                    <button
                      key={l.key}
                      type="button"
                      onClick={() => setLang(l.key)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                        lang === l.key
                          ? "bg-white text-indigo-900"
                          : "bg-white/10 text-indigo-100 hover:bg-white/20"
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"} space-y-1.5`}
                >
                  <div
                    className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line shadow-sm ${
                      m.role === "user"
                        ? "bg-indigo-600 text-white rounded-br-sm"
                        : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm"
                    }`}
                  >
                    {m.text}
                  </div>

                  {/* Highlight KPI pills for matched ticket */}
                  {m.role === "bot" && m.reply?.highlights && m.reply.highlights.length > 0 && (
                    <div className="flex flex-wrap gap-1 max-w-[92%]">
                      {m.reply.highlights.map((h, idx) => (
                        <span
                          key={idx}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            h.tone === "danger"
                              ? "bg-red-50 border-red-200 text-red-700"
                              : h.tone === "warn"
                              ? "bg-amber-50 border-amber-200 text-amber-800"
                              : h.tone === "good"
                              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                              : "bg-indigo-50 border-indigo-200 text-indigo-800"
                          }`}
                        >
                          {h.label}: {h.value}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Quick reply + replay voice row */}
                  {m.role === "bot" && (
                    <div className="flex flex-wrap items-center gap-1 max-w-[92%]">
                      <button
                        type="button"
                        onClick={() => speakText(m.text, lang)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-500 hover:text-indigo-700"
                      >
                        <Volume2 size={10} /> {t.speakBtn}
                      </button>
                      {m.reply?.suggestedFollowUps?.map((q, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => sendQuery(q)}
                          className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Input Footer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuery(input);
              }}
              className="p-3 border-t border-slate-200 bg-white flex items-center gap-2 flex-shrink-0"
            >
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${
                    listening
                      ? "bg-red-500 text-white animate-pulse"
                      : "bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                  }`}
                  title={listening ? "Stop listening" : "Speak Ticket ID or Question"}
                  aria-label="Voice input"
                >
                  {listening ? <MicOff size={15} /> : <Mic size={15} />}
                </button>
              )}
              <div className="relative flex-1 min-w-0">
                <MessageSquare size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t.aiInputPlaceholder}
                  className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={!input.trim()}
                className="w-9 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white flex items-center justify-center flex-shrink-0 transition-colors"
                aria-label="Send message"
              >
                <Send size={14} />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

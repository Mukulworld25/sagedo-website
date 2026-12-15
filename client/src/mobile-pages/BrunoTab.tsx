import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Mic,
  Phone,
  Send,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import type { BrunoChatMessage } from "../mobile-types";
import { CONTACT } from "@shared/contact";

const LazySageVoice = lazy(() =>
  import("../mobile-components/SageVoice").then((m) => ({ default: m.SageVoice }))
);

const QUICK_PROMPTS = [
  "What is in the Rs 499 SEO fix?",
  "How does the Rs 999 WhatsApp auto-reply work?",
  "What do I get in the Rs 1,500 SEO + AEO + GEO pack?",
  "How fast can you build a business website?",
] as const;

interface BrunoTabProps {
  onModalChange: (open: boolean) => void;
}

export const BrunoTab: React.FC<BrunoTabProps> = ({ onModalChange }) => {
  const [messages, setMessages] = useState<BrunoChatMessage[]>([
    {
      id: "bruno-welcome",
      role: "model",
      text: "Hi, I am Bruno. Tell me about your business or pick a question below and I will give you clear pricing and timeline.",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [ageGroup, setAgeGroup] = useState<"" | "under_40" | "40_to_55" | "55_plus">("");
  const [answerStyle, setAnswerStyle] = useState<"" | "quick" | "detailed">("");
  const [profileStepDone, setProfileStepDone] = useState<{ age: boolean; style: boolean }>({
    age: false,
    style: false,
  });

  // Lead capture form state (matches ChatWidget -> POST /api/free-demo)
  const [leadName, setLeadName] = useState("");
  const [leadBusiness, setLeadBusiness] = useState("");
  const [leadCity, setLeadCity] = useState("");
  const [leadWhatsapp, setLeadWhatsapp] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadWebsite, setLeadWebsite] = useState("");
  const [leadNote, setLeadNote] = useState("");
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [leadSubmitted, setLeadSubmitted] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    onModalChange(voiceOpen || leadModalOpen);
  }, [voiceOpen, leadModalOpen, onModalChange]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const sendMessage = async (textOverride?: string) => {
    const cleanText = (textOverride ?? input).trim();
    if (!cleanText || sending) return;

    const userMsg: BrunoChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: cleanText,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textOverride) setInput("");
    setSending(true);

    try {
      const apiHistory = nextHistory.slice(-10).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      const res = await fetch("/api/mobile/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          message: cleanText,
          history: apiHistory,
          mode: "standard",
          userPrefs: {
            ageGroup,
            style: answerStyle,
            businessType: leadBusiness.trim(),
            city: leadCity.trim(),
            website: leadWebsite.trim(),
          },
        }),
      });

      const data = await res.json().catch(() => ({}));
      const replyText =
        typeof data?.text === "string" && data.text.trim()
          ? data.text.trim()
          : "I could not load a reply just now. Please try again or tap Share details for a callback.";

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: "model",
          text: replyText,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "model",
          isError: true,
          text: "Could not reach Bruno right now. Check your connection and try again.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeadError(null);

    if (!leadName.trim() || !leadBusiness.trim() || !leadCity.trim() || leadWhatsapp.trim().length < 8) {
      setLeadError("Please enter your name, business name, city, and WhatsApp number.");
      return;
    }

    setLeadSubmitting(true);
    try {
      const res = await fetch("/api/free-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: leadName.trim(),
          business_name: leadBusiness.trim(),
          city: leadCity.trim(),
          whatsapp: leadWhatsapp.trim(),
          email: leadEmail.trim() || undefined,
          website: leadWebsite.trim() || undefined,
          note: leadNote.trim() || "Requested from Bruno in SAGEDO mobile app",
          interests: ["bruno_app"],
          consent: true,
          utm_source: "bruno_popup",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || data?.error || "Could not submit your request.");
      }

      setLeadSubmitted(true);
      setMessages((prev) => [
        ...prev,
        {
          id: `lead-ok-${Date.now()}`,
          role: "model",
          text: `Got it, ${leadName.trim()}. Our team will message you on WhatsApp (${leadWhatsapp.trim()}) soon.`,
        },
      ]);
      setTimeout(() => {
        setLeadModalOpen(false);
        onModalChange(false);
      }, 900);
    } catch (err: any) {
      setLeadError(err?.message || "Could not submit your details.");
    } finally {
      setLeadSubmitting(false);
    }
  };

  return (
    <div
      className="flex flex-col h-[calc(100dvh-7.5rem)] px-4 pt-3 pb-2"
      data-testid="mobile-bruno-tab"
    >
      {/* Top toolbar */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-red-400 shrink-0" />
            <h1 className="text-base font-extrabold text-white truncate">Bruno</h1>
          </div>
          <p className="text-[11px] text-neutral-400 truncate">
            Plain answers on pricing, websites & automation
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setLeadSubmitted(false);
              setLeadError(null);
              setLeadModalOpen(true);
            }}
            data-testid="bruno-lead-btn"
            className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-semibold text-neutral-200 inline-flex items-center gap-1.5"
          >
            <UserPlus className="w-3.5 h-3.5 text-amber-400" />
            Callback
          </button>
          <button
            type="button"
            onClick={() => setVoiceOpen(true)}
            data-testid="bruno-voice-btn"
            className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/35 text-xs font-semibold text-red-200 inline-flex items-center gap-1.5"
          >
            <Mic className="w-3.5 h-3.5" />
            Voice
          </button>
        </div>
      </div>

      {/* 4 quick-prompt chips */}
      <div className="flex gap-2 overflow-x-auto py-2.5 shrink-0 no-scrollbar" aria-label="Quick questions">
        {QUICK_PROMPTS.map((chip, idx) => (
          <button
            key={chip}
            type="button"
            disabled={sending}
            onClick={() => sendMessage(chip)}
            data-testid={`bruno-chip-${idx}`}
            className="shrink-0 px-3 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-medium text-neutral-200 whitespace-nowrap disabled:opacity-50"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Non-blocking gentle tone & style strip */}
      {(!profileStepDone.age || !profileStepDone.style) && (
        <div
          data-testid="mobile-bruno-profile-strip"
          className="mb-2 px-3 py-2 rounded-xl bg-[#0F1420] border border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0"
        >
          {!profileStepDone.age ? (
            <>
              <span className="text-[11px] text-neutral-300">Optional: Age group?</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "under_40", label: "Under 40" },
                    { id: "40_to_55", label: "40 to 55" },
                    { id: "55_plus", label: "55+" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setAgeGroup(opt.id);
                      setProfileStepDone((s) => ({ ...s, age: true }));
                    }}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-white/5 border border-white/15 text-neutral-100"
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setProfileStepDone((s) => ({ ...s, age: true }))}
                  className="text-[11px] text-neutral-400 underline px-1"
                >
                  Skip
                </button>
              </div>
            </>
          ) : (
            <>
              <span className="text-[11px] text-neutral-300">Optional: Reply style?</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setAnswerStyle("quick");
                    setProfileStepDone((s) => ({ ...s, style: true }));
                  }}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-white/5 border border-white/15 text-neutral-100"
                >
                  Quick answers
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAnswerStyle("detailed");
                    setProfileStepDone((s) => ({ ...s, style: true }));
                  }}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-white/5 border border-white/15 text-neutral-100"
                >
                  Detailed
                </button>
                <button
                  type="button"
                  onClick={() => setProfileStepDone((s) => ({ ...s, style: true }))}
                  className="text-[11px] text-neutral-400 underline px-1"
                >
                  Skip
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* 55+ Simple Call & WhatsApp first bar */}
      {ageGroup === "55_plus" && (
        <div
          data-testid="mobile-bruno-senior-bar"
          className="mb-2 flex items-center gap-2 shrink-0"
        >
          <a
            href={CONTACT.telHref}
            className="flex-1 min-h-[40px] rounded-xl bg-amber-500 text-black font-bold text-xs flex items-center justify-center gap-1.5"
          >
            <Phone className="w-3.5 h-3.5" />
            Call {CONTACT.phone}
          </a>
          <a
            href={CONTACT.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-h-[40px] rounded-xl bg-[#25D366] text-white font-bold text-xs flex items-center justify-center gap-1.5"
          >
            WhatsApp First
          </a>
        </div>
      )}

      {/* Messages area */}
      <div
        role="log"
        aria-live="polite"
        className="flex-1 overflow-y-auto space-y-3 py-2 pr-1"
      >
        {messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              data-testid={isUser ? "bruno-user-msg" : "bruno-reply-msg"}
              className={`flex ${isUser ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed whitespace-pre-wrap break-words ${
                  ageGroup === "55_plus" ? "text-base" : "text-sm"
                } ${
                  isUser
                    ? "bg-red-600 text-white rounded-br-sm"
                    : msg.isError
                    ? "bg-red-500/10 border border-red-500/30 text-red-200 rounded-bl-sm"
                    : "bg-[#111726] border border-white/10 text-neutral-100 rounded-bl-sm"
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex justify-start">
            <div className="rounded-2xl px-3.5 py-2.5 bg-[#111726] border border-white/10 text-neutral-400 text-xs flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-red-400" />
              Bruno is typing...
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input form safely above bottom nav */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="pt-2 pb-1 flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Bruno anything..."
          data-testid="bruno-input"
          className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0D121C] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-500"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          data-testid="bruno-send-btn"
          aria-label="Send message"
          className="min-w-[44px] min-h-[44px] rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-45 text-white flex items-center justify-center shrink-0 transition-colors"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>

      {/* Lazy Voice overlay */}
      {voiceOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[300] bg-black/90 flex items-center justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-red-400" />
            </div>
          }
        >
          <LazySageVoice onClose={() => setVoiceOpen(false)} />
        </Suspense>
      )}

      {/* Existing Lead Capture Modal (POST /api/free-demo) */}
      {leadModalOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          data-testid="bruno-lead-modal"
        >
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#0B0F17] border border-white/15 p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-white">Request a free callback</h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Share your business details and our team will reach out on WhatsApp.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLeadModalOpen(false)}
                aria-label="Close callback form"
                className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-neutral-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {leadSubmitted ? (
              <div className="py-6 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                <p className="text-base font-bold text-white">Request saved</p>
                <p className="text-xs text-neutral-400">We will message you on WhatsApp shortly.</p>
              </div>
            ) : (
              <form onSubmit={handleLeadSubmit} className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    value={leadName}
                    onChange={(e) => setLeadName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-500"
                  />
                  <input
                    type="text"
                    required
                    value={leadBusiness}
                    onChange={(e) => setLeadBusiness(e.target.value)}
                    placeholder="Business name"
                    className="w-full px-3 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    value={leadCity}
                    onChange={(e) => setLeadCity(e.target.value)}
                    placeholder="City (e.g. Pune)"
                    className="w-full px-3 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-500"
                  />
                  <input
                    type="tel"
                    required
                    value={leadWhatsapp}
                    onChange={(e) => setLeadWhatsapp(e.target.value)}
                    placeholder="WhatsApp number"
                    className="w-full px-3 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-500"
                  />
                </div>
                <input
                  type="email"
                  value={leadEmail}
                  onChange={(e) => setLeadEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="w-full px-3 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-500"
                />
                <input
                  type="text"
                  value={leadWebsite}
                  onChange={(e) => setLeadWebsite(e.target.value)}
                  placeholder="Website link (optional)"
                  className="w-full px-3 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-500"
                />
                <textarea
                  rows={2}
                  value={leadNote}
                  onChange={(e) => setLeadNote(e.target.value)}
                  placeholder="What do you want to improve?"
                  className="w-full px-3 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-500"
                />
                {leadError && (
                  <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">
                    {leadError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={leadSubmitting}
                  data-testid="bruno-lead-submit-btn"
                  className="w-full min-h-[48px] rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2"
                >
                  {leadSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Send my details"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default BrunoTab;

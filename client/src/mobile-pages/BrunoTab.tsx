import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import {
  CheckCircle2,
  Loader2,
  Mic,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";
import type { BrunoChatMessage } from "../mobile-types";
import { CONTACT } from "@shared/contact";
import {
  resolveVisitorTrack,
  type FunnelAgeBand,
  type FunnelWorkStyle,
} from "@shared/funnel";
import {
  postVisitorSignal,
  saveStoredVisitorContext,
} from "../lib/visitorSignals";

const LazySageVoice = lazy(() =>
  import("../mobile-components/SageVoice").then((m) => ({ default: m.SageVoice }))
);

const QUICK_PROMPTS = [
  "What is in the Rs 499 SEO fix?",
  "How does the Rs 999 WhatsApp auto-reply work?",
  "What do I get in the Rs 1,500 SEO + AEO + GEO pack?",
  "How fast can you build a business website?",
] as const;

const AGE_BAND_OPTIONS: ReadonlyArray<{ id: FunnelAgeBand; label: string }> = [
  { id: "under_30", label: "Under 30" },
  { id: "30_to_45", label: "30 to 45" },
  { id: "46_to_60", label: "46 to 60" },
  { id: "over_60", label: "Over 60" },
];

const WORK_STYLE_OPTIONS: ReadonlyArray<{ id: FunnelWorkStyle; label: string }> = [
  { id: "call", label: "Call" },
  { id: "chat", label: "Chat" },
  { id: "voice_note", label: "Voice note" },
  { id: "video", label: "Video" },
];

const NEEDS_TAG_OPTIONS = [
  "Google visibility",
  "New website",
  "WhatsApp replies",
  "Custom CRM",
] as const;

type MobileProfileStep = "ageBand" | "businessAndWebsite" | "city" | "workStyle";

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
  const [loopClosed, setLoopClosed] = useState(false);

  const [ageGroup, setAgeGroup] = useState<"" | FunnelAgeBand>("");
  const [workStyle, setWorkStyle] = useState<"" | FunnelWorkStyle>("");
  const [bizStepInput, setBizStepInput] = useState("");
  const [webStepInput, setWebStepInput] = useState("");
  const [cityStepInput, setCityStepInput] = useState("");
  const [skippedSteps, setSkippedSteps] = useState<Record<MobileProfileStep, boolean>>({
    ageBand: false,
    businessAndWebsite: false,
    city: false,
    workStyle: false,
  });

  // Lead capture form state (matches ChatWidget -> POST /api/free-demo)
  const [leadName, setLeadName] = useState("");
  const [leadBusiness, setLeadBusiness] = useState("");
  const [leadCity, setLeadCity] = useState("");
  const [leadWhatsapp, setLeadWhatsapp] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadWebsite, setLeadWebsite] = useState("");
  const [leadNote, setLeadNote] = useState("");
  const [leadConsent, setLeadConsent] = useState(false);
  const [needsTags, setNeedsTags] = useState<string[]>([]);
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [leadSubmitted, setLeadSubmitted] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);

  const activeTrack = resolveVisitorTrack({
    workStyle: workStyle || undefined,
    ageBand: ageGroup || undefined,
  });
  const isTrustTalk = activeTrack === "trust_talk";

  const activeProfileStep: MobileProfileStep | null = (() => {
    if (!ageGroup && !skippedSteps.ageBand) return "ageBand";
    if (!leadBusiness.trim() && !leadWebsite.trim() && !skippedSteps.businessAndWebsite) {
      return "businessAndWebsite";
    }
    if (!leadCity.trim() && !skippedSteps.city) return "city";
    if (!workStyle && !skippedSteps.workStyle) return "workStyle";
    return null;
  })();

  const syncVisitorSignals = (overrides?: {
    ageBand?: FunnelAgeBand | "";
    workStyle?: FunnelWorkStyle | "";
    businessType?: string;
    website?: string;
    city?: string;
    consent?: boolean;
    tags?: string[];
  }) => {
    const nextAge = overrides?.ageBand !== undefined ? overrides.ageBand : ageGroup;
    const nextStyle = overrides?.workStyle !== undefined ? overrides.workStyle : workStyle;
    const nextConsent = overrides?.consent !== undefined ? overrides.consent : leadConsent;
    const nextTags = overrides?.tags !== undefined ? overrides.tags : needsTags;
    saveStoredVisitorContext({
      ageBand: nextAge || null,
      workStyle: nextStyle || null,
    });
    void postVisitorSignal({
      ageBand: nextAge || null,
      workStyle: nextStyle || null,
      businessType: (overrides?.businessType ?? leadBusiness).trim() || undefined,
      website: (overrides?.website ?? leadWebsite).trim() || undefined,
      city: (overrides?.city ?? leadCity).trim() || undefined,
      needsTags: nextConsent ? nextTags : [],
      consent: nextConsent,
    });
  };

  const skipActiveProfileStep = () => {
    if (!activeProfileStep) return;
    setBizStepInput("");
    setWebStepInput("");
    setCityStepInput("");
    setSkippedSteps((prev) => ({ ...prev, [activeProfileStep]: true }));
  };

  const handleCloseLoop = () => {
    setLoopClosed(true);
    const channelLabel =
      WORK_STYLE_OPTIONS.find((w) => w.id === workStyle)?.label || "Chat or WhatsApp";
    setMessages((prev) => [
      ...prev,
      {
        id: `bye-${Date.now()}`,
        role: "model",
        text: `Thank you for checking with us. Reach our human team anytime via ${channelLabel} or ${CONTACT.phone}, or send another question whenever you need.`,
      },
    ]);
  };

  useEffect(() => {
    onModalChange(voiceOpen || leadModalOpen);
  }, [voiceOpen, leadModalOpen, onModalChange]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const sendMessage = async (textOverride?: string) => {
    const cleanText = (textOverride ?? input).trim();
    if (!cleanText || sending) return;

    setLoopClosed(false);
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
            workStyle,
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

    if (!leadConsent) {
      setLeadError("Please confirm consent before entering your phone or email.");
      return;
    }

    if (!leadName.trim() || !leadBusiness.trim() || !leadCity.trim() || leadWhatsapp.trim().length < 8) {
      setLeadError("Please enter your name, business name, city, and WhatsApp number.");
      return;
    }

    const ctx = saveStoredVisitorContext({
      ageBand: ageGroup || null,
      workStyle: workStyle || null,
    });
    const channelLabel =
      WORK_STYLE_OPTIONS.find((w) => w.id === workStyle)?.label || "WhatsApp";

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
          note:
            `${leadNote.trim() || "Requested from Bruno in SAGEDO mobile app"} | Channel: ${channelLabel} | Track: ${ctx.track}` +
            (needsTags.length > 0 ? ` | Needs: ${needsTags.join(", ")}` : ""),
          interests: needsTags.length > 0 ? needsTags : ["bruno_app"],
          consent: true,
          utm_source: "bruno_popup",
          track: ctx.track,
          ageBand: ctx.ageBand,
          workStyle: ctx.workStyle,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || data?.error || "Could not submit your request.");
      }

      syncVisitorSignals({ consent: true, tags: needsTags });
      setLeadSubmitted(true);
      setMessages((prev) => [
        ...prev,
        {
          id: `lead-ok-${Date.now()}`,
          role: "model",
          text: `Got it, ${leadName.trim()}. Our team will follow up via ${channelLabel} (${leadWhatsapp.trim()}) soon. Anything else you need?`,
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
      data-clarity-mask="true"
    >
      {/* Top toolbar */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-red-400 shrink-0" />
            <h1 className="text-base font-extrabold text-white truncate">Bruno</h1>
          </div>
          <p className="text-[11px] text-emerald-400 truncate">
            {isTrustTalk
              ? "Mukul & Mohali team on Call or WhatsApp"
              : "Fast answers & direct tools"}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <a
            href={CONTACT.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="mobile-bruno-talk-human"
            className="min-h-[34px] px-2 py-1 rounded-xl bg-[#25D366] text-white text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap"
          >
            <UserRound className="w-3 h-3 shrink-0" />
            Talk to a human
          </a>
          <button
            type="button"
            onClick={() => {
              setLeadSubmitted(false);
              setLeadError(null);
              setLeadModalOpen(true);
            }}
            data-testid="bruno-lead-btn"
            className="min-h-[34px] px-2.5 py-1 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-semibold text-neutral-200 inline-flex items-center gap-1"
          >
            <UserPlus className="w-3.5 h-3.5 text-amber-400" />
            Callback
          </button>
          <button
            type="button"
            onClick={() => setVoiceOpen(true)}
            data-testid="bruno-voice-btn"
            className="min-h-[34px] px-2.5 py-1 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/35 text-xs font-semibold text-red-200 inline-flex items-center gap-1"
          >
            <Mic className="w-3.5 h-3.5" />
            Voice
          </button>
        </div>
      </div>

      {/* Track Bar: Fast & visual direct links OR Trust & talk calm human reassurance */}
      <div className="pt-2 shrink-0 flex flex-wrap items-center gap-1.5">
        {isTrustTalk ? (
          <div data-testid="mobile-bruno-trust-bar" className="w-full flex items-center gap-2">
            <a
              href={CONTACT.telHref}
              className="flex-1 min-h-[38px] rounded-xl bg-amber-500 text-black font-bold text-xs flex items-center justify-center gap-1.5"
            >
              <Phone className="w-3.5 h-3.5" />
              Call {CONTACT.phone}
            </a>
            <a
              href={CONTACT.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-h-[38px] rounded-xl bg-[#25D366] text-white font-bold text-xs flex items-center justify-center gap-1.5"
            >
              WhatsApp Call
            </a>
          </div>
        ) : (
          <div data-testid="mobile-bruno-fast-bar" className="w-full flex items-center gap-2 overflow-x-auto no-scrollbar">
            <Link
              href="/build-my-site"
              className="shrink-0 px-3 py-1.5 rounded-full bg-red-600 text-white text-xs font-bold"
            >
              See a draft of my website
            </Link>
            <Link
              href="/app?tab=services"
              className="shrink-0 px-3 py-1.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-200 text-xs font-semibold"
            >
              View Rs 499 to Rs 1,500 packs
            </Link>
          </div>
        )}
      </div>

      {/* 4 quick-prompt chips */}
      <div className="flex gap-2 overflow-x-auto py-2 shrink-0 no-scrollbar" aria-label="Quick questions">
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

      {/* Sequential 1-question-at-a-time strip with 1-line reason + visible Skip */}
      {activeProfileStep && (
        <div
          data-testid="mobile-bruno-profile-strip"
          className="mb-2 px-3 py-2.5 rounded-xl bg-[#0F1420] border border-white/10 space-y-1.5 shrink-0"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-white leading-tight">
                {activeProfileStep === "ageBand" && "Which age group fits you best?"}
                {activeProfileStep === "businessAndWebsite" && "Business type and website (if any)?"}
                {activeProfileStep === "city" && "Which city are you in?"}
                {activeProfileStep === "workStyle" && "How do you like to work with us?"}
              </p>
              <p className="text-[11px] text-neutral-400 leading-snug">
                {activeProfileStep === "ageBand" && "So I can show the right examples."}
                {activeProfileStep === "businessAndWebsite" && "So I can suggest fixes that fit your business."}
                {activeProfileStep === "city" && "So I know where your customers search for you."}
                {activeProfileStep === "workStyle" && "So we reply in the way you prefer."}
              </p>
            </div>
            <button
              type="button"
              onClick={skipActiveProfileStep}
              data-testid="mobile-bruno-profile-skip"
              className="text-[11px] text-neutral-300 underline px-1 shrink-0"
            >
              Skip
            </button>
          </div>

          {activeProfileStep === "ageBand" && (
            <div className="flex flex-wrap items-center gap-1.5">
              {AGE_BAND_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setAgeGroup(opt.id);
                    syncVisitorSignals({ ageBand: opt.id });
                  }}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-white/5 border border-white/15 text-neutral-100"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {activeProfileStep === "businessAndWebsite" && (
            <div className="flex gap-1.5">
              <input
                type="text"
                value={bizStepInput}
                onChange={(e) => setBizStepInput(e.target.value)}
                placeholder="Business (e.g. clinic)"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#090D16] border border-white/15 text-xs text-white"
              />
              <input
                type="text"
                value={webStepInput}
                onChange={(e) => setWebStepInput(e.target.value)}
                placeholder="Website (optional)"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#090D16] border border-white/15 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  const biz = bizStepInput.trim();
                  const web = webStepInput.trim();
                  if (!biz && !web) {
                    skipActiveProfileStep();
                    return;
                  }
                  const nextBiz = biz || "General business";
                  setLeadBusiness(nextBiz);
                  if (web) setLeadWebsite(web);
                  syncVisitorSignals({ businessType: nextBiz, website: web });
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-500 text-black text-xs font-bold shrink-0"
              >
                Save
              </button>
            </div>
          )}

          {activeProfileStep === "city" && (
            <div className="flex gap-1.5">
              <input
                type="text"
                value={cityStepInput}
                onChange={(e) => setCityStepInput(e.target.value)}
                placeholder="Your city (e.g. Mohali, Pune)"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#090D16] border border-white/15 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  const cleanCity = cityStepInput.trim();
                  if (!cleanCity) {
                    skipActiveProfileStep();
                    return;
                  }
                  setLeadCity(cleanCity);
                  syncVisitorSignals({ city: cleanCity });
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-500 text-black text-xs font-bold shrink-0"
              >
                Save
              </button>
            </div>
          )}

          {activeProfileStep === "workStyle" && (
            <div className="flex flex-wrap items-center gap-1.5">
              {WORK_STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setWorkStyle(opt.id);
                    syncVisitorSignals({ workStyle: opt.id });
                  }}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-white/5 border border-white/15 text-neutral-100"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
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
                  isTrustTalk ? "text-base" : "text-sm"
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

        {messages.length > 1 && !loopClosed && !sending && (
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              data-testid="mobile-bruno-thats-all"
              onClick={handleCloseLoop}
              className="text-xs px-3 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-neutral-200 font-medium"
            >
              That&apos;s all for now
            </button>
          </div>
        )}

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
              <form onSubmit={handleLeadSubmit} data-clarity-mask="true" className="space-y-3 pb-4">
                <label className="flex items-start gap-2 cursor-pointer text-xs text-neutral-200 bg-white/[0.04] p-2.5 rounded-xl border border-white/10 leading-snug">
                  <input
                    type="checkbox"
                    checked={leadConsent}
                    onChange={(e) => setLeadConsent(e.target.checked)}
                    data-testid="mobile-bruno-lead-consent"
                    className="mt-0.5 rounded border-white/30 bg-black text-amber-500"
                  />
                  <span>
                    <ShieldCheck className="w-3.5 h-3.5 inline mr-1 text-emerald-400" />
                    I agree to share my contact details so SAGEDO can follow up only via my chosen channel.
                  </span>
                </label>

                <div className="flex flex-wrap gap-1.5">
                  {NEEDS_TAG_OPTIONS.map((tag) => {
                    const selected = needsTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setNeedsTags((prev) =>
                            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                          )
                        }
                        className={`text-[11px] px-2.5 py-1 rounded-full border ${
                          selected
                            ? "bg-amber-500/20 border-amber-400 text-amber-200 font-semibold"
                            : "bg-white/[0.04] border-white/15 text-neutral-300"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>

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
                    disabled={!leadConsent}
                    value={leadWhatsapp}
                    onChange={(e) => setLeadWhatsapp(e.target.value)}
                    placeholder={leadConsent ? "WhatsApp / Phone" : "Tick consent first"}
                    className="w-full px-3 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-500 disabled:opacity-50"
                  />
                </div>
                <input
                  type="email"
                  disabled={!leadConsent}
                  value={leadEmail}
                  onChange={(e) => setLeadEmail(e.target.value)}
                  placeholder={leadConsent ? "Email (optional)" : "Tick consent to enter email"}
                  className="w-full px-3 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-500 disabled:opacity-50"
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
                  disabled={leadSubmitting || !leadConsent}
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

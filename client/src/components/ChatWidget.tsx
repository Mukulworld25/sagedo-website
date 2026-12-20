import React, { useState, useRef, useEffect } from "react";
import { X, Send, CheckCircle2, ShieldCheck, Loader2, Phone, UserRound } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/PlatformIcons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { CONTACT } from "@shared/contact";
import {
  resolveVisitorTrack,
  type FunnelAgeBand,
  type FunnelWorkStyle,
} from "@shared/funnel";
import {
  postVisitorSignal,
  saveStoredVisitorContext,
} from "@/lib/visitorSignals";
import { Link } from "wouter";

const DISMISSED_KEY = "sagedo_bruno_popup_dismissed";
const SHOWN_KEY = "sagedo_bruno_popup_shown";

const INITIAL_QUICK_BUTTONS = [
  "Get found on Google",
  "Get more customers",
  "Automate my replies",
  "Something else",
];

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

interface ChatMessage {
  id: string;
  sender: "bot" | "user";
  text: string;
  options?: string[];
}

interface LeadDraft {
  name: string;
  businessType: string;
  city: string;
  contact: string;
  website: string;
  ageBand: FunnelAgeBand | "";
  workStyle: FunnelWorkStyle | "";
  style: "" | "quick" | "detailed";
  founderStage: "" | "First-time founder" | "Experienced founder";
  needsTags: string[];
}

type ProfileStepKey = "ageBand" | "businessAndWebsite" | "city" | "workStyle";

function BrunoAvatar({ className = "w-10 h-10" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="Bruno illustrated avatar"
      fill="none"
    >
      <circle cx="32" cy="32" r="31" fill="#0F172A" stroke="#F59E0B" strokeWidth="2" />
      <circle cx="32" cy="58" r="18" fill="#1E293B" />
      <path d="M18 55c2-8 8-12 14-12s12 4 14 12" fill="#EF4444" opacity="0.9" />
      <circle cx="32" cy="29" r="13" fill="#F4C7A1" />
      <path d="M19 27c0-9 6-14 13-14s13 5 13 14c-2-5-7-7-13-7s-11 2-13 7z" fill="#1F2937" />
      <rect x="22" y="25" width="8" height="6" rx="2.5" stroke="#0F172A" strokeWidth="1.8" fill="#FFF" fillOpacity="0.2" />
      <rect x="34" y="25" width="8" height="6" rx="2.5" stroke="#0F172A" strokeWidth="1.8" fill="#FFF" fillOpacity="0.2" />
      <line x1="30" y1="28" x2="34" y2="28" stroke="#0F172A" strokeWidth="1.8" />
      <circle cx="26" cy="28" r="1.4" fill="#0F172A" />
      <circle cx="38" cy="28" r="1.4" fill="#0F172A" />
      <path d="M27 35c2 2 8 2 10 0" stroke="#7C2D12" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M18 29v5a3 3 0 0 0 3 3h1" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
      <circle cx="52" cy="14" r="5" fill="#10B981" stroke="#0F172A" strokeWidth="2" />
    </svg>
  );
}

function extractLeadClues(text: string, prev: LeadDraft): LeadDraft {
  const next = { ...prev };
  const emailMatch = text.match(/[^\s@]+@[^\s@]+\.[^\s@]+/);
  const urlMatch = text.match(/(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+\.(?:in|com|co|org|io|net|ai)(?:\/\S*)?/i);
  const phoneMatch = text.match(/(?:\+?91[\s-]?)?[6-9]\d{9}\b/);

  if (!next.contact && (phoneMatch || emailMatch || urlMatch)) {
    next.contact = (phoneMatch?.[0] || emailMatch?.[0] || urlMatch?.[0] || "").trim();
  }
  if (!next.website && urlMatch?.[0]) {
    next.website = urlMatch[0].trim();
  }

  const nameMatch = text.match(/(?:my name is|call me)\s+([a-zA-Z][a-zA-Z\s]{1,35})/i);
  if (nameMatch && !next.name) {
    const candidate = nameMatch[1].trim().replace(/[.,!?]+$/, "");
    if (!/^(a |an |the |first|experienced|looking|running|interested)\b/i.test(candidate)) {
      next.name = candidate;
    }
  }

  const cityMatch = text.match(/(?:from|in|city is|based in)\s+([a-zA-Z][a-zA-Z\s]{1,28})/i);
  if (cityMatch && !next.city) {
    next.city = cityMatch[1].trim().replace(/[.,!?]+$/, "");
  }

  if (/first[\s-]*time|new founder|just starting/i.test(text)) {
    next.founderStage = "First-time founder";
  } else if (/experienced|years|already run|running/i.test(text)) {
    next.founderStage = "Experienced founder";
  }

  const bizMatch = text.match(/(?:i run a|we are a|our business is|clinic|shop|factory|restaurant|agency|store|institute|salon|studio|consultant|exporter|wholesaler)[a-z\s]{0,25}/i);
  if (bizMatch && !next.businessType) {
    next.businessType = bizMatch[0].trim();
  }

  return next;
}

export default function ChatWidget() {
  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DISMISSED_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [isOpen, setIsOpen] = useState(false);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [showLeadForm, setShowLeadForm] = useState(false);
  const [leadConsent, setLeadConsent] = useState(false);
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadSaved, setLeadSaved] = useState(false);
  const [leadError, setLeadError] = useState("");
  const [loopClosed, setLoopClosed] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState("General inquiry");
  const [leadDraft, setLeadDraft] = useState<LeadDraft>({
    name: "",
    businessType: "",
    city: "",
    contact: "",
    website: "",
    ageBand: "",
    workStyle: "",
    style: "",
    founderStage: "",
    needsTags: [],
  });
  const [skippedSteps, setSkippedSteps] = useState<Record<ProfileStepKey, boolean>>({
    ageBand: false,
    businessAndWebsite: false,
    city: false,
    workStyle: false,
  });
  const [bizStepInput, setBizStepInput] = useState("");
  const [webStepInput, setWebStepInput] = useState("");
  const [cityStepInput, setCityStepInput] = useState("");

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "bot",
      text: "Hi! I am Bruno from SAGEDO. Pick a quick question or type yours below, and I will give you clear steps.",
      options: INITIAL_QUICK_BUTTONS,
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const activeTrack = resolveVisitorTrack({
    workStyle: leadDraft.workStyle || undefined,
    ageBand: leadDraft.ageBand || undefined,
  });
  const isTrustTalk = activeTrack === "trust_talk";

  const activeProfileStep: ProfileStepKey | null = (() => {
    if (!leadDraft.ageBand && !skippedSteps.ageBand) return "ageBand";
    if (!leadDraft.businessType && !skippedSteps.businessAndWebsite) return "businessAndWebsite";
    if (!leadDraft.city && !skippedSteps.city) return "city";
    if (!leadDraft.workStyle && !skippedSteps.workStyle) return "workStyle";
    return null;
  })();

  const syncVisitorSignals = (
    draft: LeadDraft,
    consentOverride: boolean = leadConsent
  ) => {
    const resolved = saveStoredVisitorContext({
      ageBand: draft.ageBand || null,
      workStyle: draft.workStyle || null,
    });
    void postVisitorSignal({
      ageBand: resolved.ageBand,
      businessType: draft.businessType,
      website: draft.website,
      city: draft.city,
      workStyle: resolved.workStyle,
      needsTags: consentOverride ? draft.needsTags : [],
      consent: consentOverride,
    });
  };

  // Pop up smoothly once per session when visitor scrolls past hero
  useEffect(() => {
    const applyPendingOpen = (message?: string) => {
      setIsDismissed(false);
      setIsOpen(true);
      setShowLeadForm(false);
      if (typeof message === "string" && message.trim()) {
        setInputText(message.trim());
      }
    };

    const pending = (window as any).__sagedoPendingBrunoMessage;
    if (typeof pending === "string" && pending.trim()) {
      delete (window as any).__sagedoPendingBrunoMessage;
      applyPendingOpen(pending);
    }

    const onOpenBruno = (event: Event) => {
      const detail = (event as CustomEvent<{ message?: string }>).detail;
      delete (window as any).__sagedoPendingBrunoMessage;
      applyPendingOpen(detail?.message);
    };

    window.addEventListener("sagedo:open-bruno", onOpenBruno);
    return () => window.removeEventListener("sagedo:open-bruno", onOpenBruno);
  }, []);

  useEffect(() => {
    if (isDismissed) return;

    const triggerAfterHero = () => {
      try {
        if (sessionStorage.getItem(DISMISSED_KEY) === "1") {
          setIsDismissed(true);
          return;
        }
        if (sessionStorage.getItem(SHOWN_KEY) === "1") return;
      } catch {}

      const hero = document.querySelector("section");
      const heroBottom = hero ? hero.getBoundingClientRect().bottom : 9999;
      const scrolledPast =
        window.scrollY >= Math.max(420, Math.round(window.innerHeight * 0.6)) ||
        (window.scrollY > 150 && heroBottom <= 140);

      if (scrolledPast) {
        try {
          sessionStorage.setItem(SHOWN_KEY, "1");
        } catch {}
        setIsOpen(true);
      }
    };

    window.addEventListener("scroll", triggerAfterHero, { passive: true });
    triggerAfterHero();
    return () => window.removeEventListener("scroll", triggerAfterHero);
  }, [isDismissed]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, showLeadForm, leadSaved, loopClosed]);

  useEffect(() => {
    if (!isOpen) return;
    const ctx = saveStoredVisitorContext({
      ageBand: leadDraft.ageBand || null,
      workStyle: leadDraft.workStyle || null,
    });
    try {
      fetch("/api/funnel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventName: "bruno_opened",
          page: typeof window !== "undefined" ? window.location.pathname : "/",
          track: ctx.track,
          ageBand: ctx.ageBand,
          workStyle: ctx.workStyle,
        }),
        keepalive: true,
      }).catch(() => {});
    } catch {}
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && !showLeadForm) {
      inputRef.current?.focus();
    }
  }, [isOpen, showLeadForm]);

  const handleDismissNotNow = () => {
    try {
      sessionStorage.setItem(DISMISSED_KEY, "1");
    } catch {}
    setIsOpen(false);
    setIsDismissed(true);
  };

  const skipActiveProfileStep = () => {
    if (!activeProfileStep) return;
    setBizStepInput("");
    setWebStepInput("");
    setCityStepInput("");
    setSkippedSteps((prev) => ({ ...prev, [activeProfileStep]: true }));
  };

  const buildFollowUpChips = (draft: LeadDraft): string[] => {
    const tr = resolveVisitorTrack({
      workStyle: draft.workStyle || undefined,
      ageBand: draft.ageBand || undefined,
    });
    if (tr === "trust_talk") {
      return ["Share details with team", "See anonymised examples"];
    }
    return ["Rs 499 SEO Fix", "Share details with team"];
  };

  const handleCloseLoop = () => {
    setLoopClosed(true);
    const channelLabel =
      WORK_STYLE_OPTIONS.find((w) => w.id === leadDraft.workStyle)?.label || "Chat / WhatsApp";
    setMessages((prev) => [
      ...prev,
      {
        id: `${Date.now()}_bye`,
        sender: "bot",
        text: `Thank you for stopping by. You can reach a real person anytime via ${channelLabel} or on ${CONTACT.phone}, and you can start another question whenever you are ready.`,
      },
    ]);
  };

  const sendMessageToBruno = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isTyping) return;

    if (trimmed === "Share details with team" || trimmed === "Save details for human reply") {
      setShowLeadForm(true);
      return;
    }

    if (INITIAL_QUICK_BUTTONS.includes(trimmed)) {
      setSelectedTopic(trimmed);
    }

    setLoopClosed(false);
    const updatedDraft = extractLeadClues(trimmed, leadDraft);
    setLeadDraft(updatedDraft);

    const userMsg: ChatMessage = {
      id: `${Date.now()}_u`,
      sender: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInputText("");
    setIsTyping(true);

    try {
      const response = await fetch("/api/bruno", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          profile: {
            ageBand: updatedDraft.ageBand || undefined,
            businessType: updatedDraft.businessType,
            city: updatedDraft.city,
            website: updatedDraft.website,
            workStyle: updatedDraft.workStyle || undefined,
            style: updatedDraft.style,
            needsTags: leadConsent ? updatedDraft.needsTags : [],
            learningConsent: leadConsent,
          },
        }),
        credentials: "include",
      });
      const data = await response.json().catch(() => ({}));
      let replyText: string =
        typeof data?.text === "string" && data.text.trim()
          ? data.text.replace(/\u2014/g, "-").trim()
          : activeTrack === "trust_talk"
            ? `Hi, our team in Mohali can walk you through everything calmly on WhatsApp or Call at ${CONTACT.phone}. Anything else you need?`
            : `Start with our Rs 499 SEO Fix or preview your site free at /build-my-site. Anything else you need?`;

      if (!/anything else you need\??|what else do you need\??/i.test(replyText)) {
        replyText = `${replyText}\n\nAnything else you need?`;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}_b`,
          sender: "bot",
          text: replyText,
          options: buildFollowUpChips(updatedDraft),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}_b`,
          sender: "bot",
          text: isTrustTalk
            ? `Our human team led by Mukul in Mohali is ready to help calmly on Call or WhatsApp at ${CONTACT.phone} with zero pressure. Anything else you need?`
            : `Preview your site at /build-my-site or check Rs 499 SEO Fix at /orders?package=seo_fix. Anything else you need?`,
          options: buildFollowUpChips(updatedDraft),
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeadError("");

    if (!leadConsent) {
      setLeadError("Please read and tick the consent box before entering or sending contact details.");
      return;
    }

    const contactVal = leadDraft.contact.trim();
    if (!leadDraft.name.trim() || !leadDraft.businessType.trim() || !leadDraft.city.trim() || !contactVal) {
      setLeadError("Please fill in your name, business type, city, and phone or email.");
      return;
    }

    const chosenChannel =
      WORK_STYLE_OPTIONS.find((w) => w.id === leadDraft.workStyle)?.label || "WhatsApp / Chat";
    const transcript = messages
      .map((m) => `${m.sender === "user" ? "Visitor" : "Bruno"}: ${m.text}`)
      .join("\n");

    const isEmail = /\S+@\S+\.\S+/.test(contactVal);
    const isPhone = /^[+]?[0-9\s-]{10,15}$/.test(contactVal);
    const websiteVal =
      leadDraft.website.trim() && leadDraft.website.trim().toLowerCase() !== "none"
        ? leadDraft.website.trim()
        : !isEmail && !isPhone
          ? contactVal
          : undefined;

    setLeadSubmitting(true);
    try {
      syncVisitorSignals(leadDraft, true);

      const ageLabel =
        AGE_BAND_OPTIONS.find((a) => a.id === leadDraft.ageBand)?.label || "Skipped";
      const res = await fetch("/api/free-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: leadDraft.name.trim(),
          business_name: leadDraft.businessType.trim(),
          city: leadDraft.city.trim(),
          whatsapp: isPhone ? contactVal : "",
          email: isEmail ? contactVal : undefined,
          website: websiteVal,
          interests: [
            selectedTopic,
            ...(leadDraft.needsTags.length > 0 ? leadDraft.needsTags : []),
          ],
          note: `Bruno V3 Lead\nTrack: ${activeTrack}\nAge band: ${ageLabel}\nChosen follow-up channel: ${chosenChannel}\n\n${transcript}`,
          consent: true,
          utm_source: "bruno_popup",
          referrer: typeof window !== "undefined" ? window.location.pathname : "/",
        }),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.message || "Could not save your inquiry right now.");
      }

      setLeadSaved(true);
      setShowLeadForm(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}_saved`,
          sender: "bot",
          text: `Saved cleanly. Our team will follow up strictly via your chosen channel (${chosenChannel}) or at ${CONTACT.phone}. Anything else you need?`,
          options: INITIAL_QUICK_BUTTONS.slice(0, 2),
        },
      ]);
    } catch (err: any) {
      setLeadError(err?.message || "Failed to send details. Please try again.");
    } finally {
      setLeadSubmitting(false);
    }
  };

  if (isDismissed) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-3 left-3 sm:left-auto sm:bottom-5 sm:right-5 z-50 pointer-events-none flex justify-end">
      {!isOpen ? (
        <button
          type="button"
          data-testid="chat-widget-fab"
          onClick={() => setIsOpen(true)}
          aria-label="Chat with Bruno"
          className="pointer-events-auto flex items-center gap-2.5 pl-2 pr-4 py-2 min-h-[48px] rounded-full bg-neutral-950/95 border border-amber-500/50 hover:border-amber-400 text-white shadow-[0_10px_30px_rgba(0,0,0,0.75)] transition-transform duration-200 hover:scale-[1.03] cursor-pointer"
        >
          <BrunoAvatar className="w-8 h-8 shrink-0" />
          <span className="text-xs font-bold tracking-wide">Ask Bruno</span>
        </button>
      ) : (
        <Card
          data-testid="bruno-popup"
          data-clarity-mask="true"
          className="pointer-events-auto w-full sm:w-[400px] max-h-[84vh] flex flex-col bg-[#0B0F17] text-white border border-amber-500/35 shadow-2xl rounded-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-300"
        >
          {/* Header with always-visible Talk to a human context */}
          <div className="p-3.5 bg-neutral-950 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrunoAvatar className="w-10 h-10 shrink-0" />
              <div className="min-w-0">
                <p className="font-bold text-sm text-white">Bruno</p>
                <p className="text-[11px] text-emerald-400 font-medium leading-tight truncate">
                  {isTrustTalk
                    ? "Mukul & team ready by WhatsApp or Call"
                    : "Fast answers & direct tools"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <a
                href={CONTACT.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="bruno-talk-human"
                className="px-2.5 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#20ba5a] text-white text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <UserRound className="w-3 h-3 shrink-0" />
                <span>Talk to a human</span>
              </a>
              <button
                type="button"
                data-testid="bruno-dismiss-not-now"
                onClick={handleDismissNotNow}
                className="px-2 py-1.5 min-h-[34px] rounded-lg text-[11px] font-semibold text-neutral-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                Not now
              </button>
              <button
                type="button"
                aria-label="Minimize chat"
                onClick={() => setIsOpen(false)}
                className="p-1.5 min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Track Action Strip: Fast & visual buttons FIRST vs Trust & talk human reassurance */}
          <div className="px-3.5 py-2 bg-[#0E131E] border-b border-white/10 flex flex-wrap items-center gap-1.5 shrink-0">
            {isTrustTalk ? (
              <div data-testid="bruno-trust-talk-bar" className="w-full flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-neutral-200">
                  Prefer calm human help? Talk directly with Mukul&apos;s Mohali team.
                </span>
                <div className="flex items-center gap-1.5">
                  <a
                    href={CONTACT.telHref}
                    data-testid="bruno-call-first-btn"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs"
                  >
                    <Phone className="w-3 h-3" />
                    <span>Call {CONTACT.phone}</span>
                  </a>
                  <a
                    href={CONTACT.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="bruno-whatsapp-first-btn"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#25D366] text-white font-bold text-xs"
                  >
                    <WhatsAppIcon className="w-3 h-3" />
                    <span>WhatsApp Call</span>
                  </a>
                </div>
              </div>
            ) : (
              <div data-testid="bruno-fast-visual-bar" className="w-full flex flex-wrap items-center gap-1.5">
                <Link
                  href="/build-my-site"
                  data-testid="bruno-build-site-draft"
                  onClick={() => {
                    const ctx = saveStoredVisitorContext({
                      ageBand: leadDraft.ageBand || null,
                      workStyle: leadDraft.workStyle || null,
                    });
                    try {
                      fetch("/api/funnel", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          eventName: "bruno_quick_button",
                          page: typeof window !== "undefined" ? window.location.pathname : "/",
                          refId: "build-my-site",
                          track: ctx.track,
                          ageBand: ctx.ageBand,
                          workStyle: ctx.workStyle,
                        }),
                        keepalive: true,
                      }).catch(() => {});
                    } catch {}
                    setIsOpen(false);
                  }}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-red-600 hover:bg-red-500 text-white font-bold whitespace-nowrap"
                >
                  Build my site
                </Link>
                <Link
                  href="/orders?package=seo_fix"
                  data-testid="bruno-direct-checkout"
                  onClick={() => setIsOpen(false)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-bold whitespace-nowrap"
                >
                  SEO Fix Rs 499 Checkout
                </Link>
              </div>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#080B12] min-h-[200px]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl leading-relaxed whitespace-pre-line ${
                    isTrustTalk ? "text-base" : "text-xs sm:text-sm"
                  } ${
                    msg.sender === "user"
                      ? "bg-red-600 text-white rounded-br-sm"
                      : "bg-neutral-900 border border-white/10 text-neutral-100 rounded-bl-sm"
                  }`}
                >
                  {msg.text}
                </div>

                {msg.sender === "bot" && !loopClosed && msg.options && msg.options.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2 max-w-[95%]">
                    {msg.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          const ctx = saveStoredVisitorContext({
                            ageBand: leadDraft.ageBand || null,
                            workStyle: leadDraft.workStyle || null,
                          });
                          try {
                            fetch("/api/funnel", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                eventName: "bruno_quick_button",
                                page: typeof window !== "undefined" ? window.location.pathname : "/",
                                refId: opt.slice(0, 80),
                                track: ctx.track,
                                ageBand: ctx.ageBand,
                                workStyle: ctx.workStyle,
                              }),
                              keepalive: true,
                            }).catch(() => {});
                          } catch {}
                          void sendMessageToBruno(opt);
                        }}
                        className="text-xs px-3 py-1.5 min-h-[34px] rounded-full bg-white/5 hover:bg-amber-500/20 border border-white/15 hover:border-amber-400/50 text-neutral-100 transition-colors cursor-pointer"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {messages.length > 1 && !loopClosed && !isTyping && (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  data-testid="bruno-thats-all"
                  onClick={handleCloseLoop}
                  className="text-xs px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/15 text-neutral-200 font-medium cursor-pointer"
                >
                  That&apos;s all for now
                </button>
              </div>
            )}

            {isTyping && (
              <div className="flex items-start">
                <div className="px-3.5 py-2.5 rounded-2xl bg-neutral-900 border border-white/10 text-xs text-neutral-300">
                  Bruno is writing...
                </div>
              </div>
            )}

            {/* Consent-first Lead Capture Form: Phone/email strictly after plain consent line */}
            {showLeadForm && !leadSaved && (
              <form
                onSubmit={handleLeadSubmit}
                data-testid="bruno-lead-form"
                data-clarity-mask="true"
                className="p-3.5 rounded-xl bg-neutral-900/95 border border-amber-500/35 space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-amber-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Follow-up via {WORK_STYLE_OPTIONS.find((w) => w.id === leadDraft.workStyle)?.label || "your chosen channel"}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowLeadForm(false)}
                    className="text-neutral-400 hover:text-white text-[11px]"
                  >
                    Skip
                  </button>
                </div>

                {/* Plain consent line BEFORE phone/email inputs */}
                <label className="flex items-start gap-2 cursor-pointer text-[11px] text-neutral-200 bg-neutral-950/70 p-2 rounded-lg border border-white/10 leading-snug">
                  <input
                    type="checkbox"
                    checked={leadConsent}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setLeadConsent(next);
                      syncVisitorSignals(leadDraft, next);
                    }}
                    data-testid="bruno-lead-consent"
                    className="mt-0.5 w-4 h-4 accent-emerald-500 shrink-0"
                  />
                  <span>
                    I consent to saving my contact details and needs tags so SAGEDO can reply via my chosen channel.{" "}
                    <Link href="/privacy-policy" className="underline text-amber-300">
                      Privacy Policy
                    </Link>
                  </span>
                </label>

                <div className="space-y-1">
                  <p className="text-[11px] text-neutral-400">
                    Optional needs tags (saved only when consent above is ticked):
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {NEEDS_TAG_OPTIONS.map((tag) => {
                      const active = leadDraft.needsTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => {
                            const nextTags = active
                              ? leadDraft.needsTags.filter((t) => t !== tag)
                              : [...leadDraft.needsTags, tag];
                            const nextDraft = { ...leadDraft, needsTags: nextTags };
                            setLeadDraft(nextDraft);
                            if (leadConsent) syncVisitorSignals(nextDraft, true);
                          }}
                          className={`text-[11px] px-2 py-0.5 rounded-full border cursor-pointer ${
                            active
                              ? "bg-emerald-500/20 border-emerald-400 text-emerald-200"
                              : "bg-white/5 border-white/15 text-neutral-300"
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <Input
                  placeholder="Your name *"
                  value={leadDraft.name}
                  onChange={(e) => setLeadDraft((d) => ({ ...d, name: e.target.value }))}
                  required
                  data-testid="bruno-lead-name"
                  className="h-9 bg-neutral-950 border-white/15 text-xs text-white"
                />
                <Input
                  placeholder="Business type (e.g. dental clinic, shop) *"
                  value={leadDraft.businessType}
                  onChange={(e) => setLeadDraft((d) => ({ ...d, businessType: e.target.value }))}
                  required
                  data-testid="bruno-lead-business"
                  className="h-9 bg-neutral-950 border-white/15 text-xs text-white"
                />
                <Input
                  placeholder="City *"
                  value={leadDraft.city}
                  onChange={(e) => setLeadDraft((d) => ({ ...d, city: e.target.value }))}
                  required
                  data-testid="bruno-lead-city"
                  className="h-9 bg-neutral-950 border-white/15 text-xs text-white"
                />
                <Input
                  placeholder={leadConsent ? "Phone or Email *" : "Tick consent above before entering phone or email"}
                  value={leadDraft.contact}
                  disabled={!leadConsent}
                  onChange={(e) => setLeadDraft((d) => ({ ...d, contact: e.target.value }))}
                  required
                  data-testid="bruno-lead-contact"
                  className="h-9 bg-neutral-950 border-white/15 text-xs text-white disabled:opacity-50"
                />

                {leadError && <p className="text-[11px] text-red-400">{leadError}</p>}

                <Button
                  type="submit"
                  size="sm"
                  disabled={leadSubmitting || !leadConsent}
                  data-testid="bruno-lead-submit"
                  className="w-full h-9 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs disabled:opacity-50"
                >
                  {leadSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    "Confirm & Send to Team"
                  )}
                </Button>
              </form>
            )}

            {leadSaved && (
              <div
                data-testid="bruno-lead-saved"
                className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Saved cleanly! Our team will follow up via your chosen channel.</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* One question at a time with 1-line reason + visible Skip (never blocks chat) */}
          {activeProfileStep && (
            <div
              data-testid="bruno-profile-step"
              className="px-3.5 py-2.5 bg-[#0F1420] border-t border-white/10 space-y-1.5 shrink-0"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className={`${isTrustTalk ? "text-xs" : "text-[11px]"} text-white font-semibold leading-tight`}>
                    {activeProfileStep === "ageBand" && "Which age group fits you best?"}
                    {activeProfileStep === "businessAndWebsite" && "What is your business type and website (if any)?"}
                    {activeProfileStep === "city" && "Which city are you in?"}
                    {activeProfileStep === "workStyle" && "How do you like to work with us?"}
                  </p>
                  <p className="text-[11px] text-neutral-400 leading-snug" data-testid="bruno-profile-reason">
                    {activeProfileStep === "ageBand" && "So I can show the right examples."}
                    {activeProfileStep === "businessAndWebsite" && "So I can suggest fixes that fit your business."}
                    {activeProfileStep === "city" && "So I know where your customers search for you."}
                    {activeProfileStep === "workStyle" && "So we reply in the way you prefer."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={skipActiveProfileStep}
                  data-testid="bruno-profile-skip"
                  className="text-[11px] text-neutral-300 hover:text-white underline shrink-0 cursor-pointer"
                >
                  Skip
                </button>
              </div>

              {activeProfileStep === "ageBand" && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {AGE_BAND_OPTIONS.map((age) => (
                    <button
                      key={age.id}
                      type="button"
                      data-testid={`bruno-age-${age.id}`}
                      onClick={() => {
                        const nextDraft = { ...leadDraft, ageBand: age.id };
                        setLeadDraft(nextDraft);
                        syncVisitorSignals(nextDraft);
                      }}
                      className="text-xs px-2.5 py-1 rounded-full bg-white/5 hover:bg-amber-500/20 border border-white/15 text-neutral-100 cursor-pointer"
                    >
                      {age.label}
                    </button>
                  ))}
                </div>
              )}

              {activeProfileStep === "businessAndWebsite" && (
                <div className="flex gap-1.5 pt-0.5">
                  <Input
                    value={bizStepInput}
                    onChange={(e) => setBizStepInput(e.target.value)}
                    placeholder="Business type (e.g. clinic)"
                    data-testid="bruno-profile-input-businessType"
                    className="h-8 bg-neutral-950 border-white/15 text-xs text-white"
                  />
                  <Input
                    value={webStepInput}
                    onChange={(e) => setWebStepInput(e.target.value)}
                    placeholder="Website (optional)"
                    data-testid="bruno-profile-input-website"
                    className="h-8 bg-neutral-950 border-white/15 text-xs text-white"
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      const biz = bizStepInput.trim();
                      const web = webStepInput.trim();
                      if (!biz && !web) {
                        skipActiveProfileStep();
                        return;
                      }
                      const nextDraft = {
                        ...leadDraft,
                        businessType: biz || "General business",
                        website: web || leadDraft.website,
                      };
                      setLeadDraft(nextDraft);
                      syncVisitorSignals(nextDraft);
                      setBizStepInput("");
                      setWebStepInput("");
                    }}
                    data-testid="bruno-profile-save-step"
                    className="h-8 px-3 text-xs bg-white/15 hover:bg-white/25 text-white shrink-0"
                  >
                    Next
                  </Button>
                </div>
              )}

              {activeProfileStep === "city" && (
                <div className="flex gap-1.5 pt-0.5">
                  <Input
                    value={cityStepInput}
                    onChange={(e) => setCityStepInput(e.target.value)}
                    placeholder="City (e.g. Mohali, Pune)"
                    data-testid="bruno-profile-input-city"
                    className="h-8 bg-neutral-950 border-white/15 text-xs text-white"
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      const c = cityStepInput.trim();
                      if (!c) {
                        skipActiveProfileStep();
                        return;
                      }
                      const nextDraft = { ...leadDraft, city: c };
                      setLeadDraft(nextDraft);
                      syncVisitorSignals(nextDraft);
                      setCityStepInput("");
                    }}
                    data-testid="bruno-profile-save-step"
                    className="h-8 px-3 text-xs bg-white/15 hover:bg-white/25 text-white shrink-0"
                  >
                    Next
                  </Button>
                </div>
              )}

              {activeProfileStep === "workStyle" && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {WORK_STYLE_OPTIONS.map((ws) => (
                    <button
                      key={ws.id}
                      type="button"
                      data-testid={`bruno-style-${ws.id}`}
                      onClick={() => {
                        const nextDraft = { ...leadDraft, workStyle: ws.id };
                        setLeadDraft(nextDraft);
                        syncVisitorSignals(nextDraft);
                      }}
                      className="text-xs px-2.5 py-1 rounded-full bg-white/5 hover:bg-amber-500/20 border border-white/15 text-neutral-100 cursor-pointer"
                    >
                      {ws.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Composer + Always-visible Follow-up Triggers */}
          <div className="p-3 bg-neutral-950 border-t border-white/10 space-y-2 shrink-0">
            <div className="flex gap-2">
              <Input
                ref={inputRef}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void sendMessageToBruno(inputText)}
                placeholder="Ask Bruno anything..."
                data-testid="bruno-input"
                className={`h-10 bg-neutral-900 border-white/15 text-white placeholder:text-neutral-500 ${
                  isTrustTalk ? "text-base" : "text-sm"
                }`}
              />
              <Button
                type="button"
                size="icon"
                onClick={() => void sendMessageToBruno(inputText)}
                disabled={isTyping || !inputText.trim()}
                data-testid="bruno-send"
                aria-label="Send message"
                className="h-10 w-10 bg-red-600 hover:bg-red-500 text-white shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setShowLeadForm((prev) => !prev)}
                data-testid="bruno-open-lead-form"
                className="text-amber-300 hover:text-amber-200 underline font-medium cursor-pointer"
              >
                {showLeadForm ? "Hide form" : "Send to team (consent-first)"}
              </button>
              <a
                href={CONTACT.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-400 hover:text-emerald-300 underline font-medium whitespace-nowrap"
              >
                WhatsApp {CONTACT.phone}
              </a>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}

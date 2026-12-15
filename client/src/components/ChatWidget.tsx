import React, { useState, useRef, useEffect } from "react";
import { X, Send, CheckCircle2, ShieldCheck, Loader2, Phone } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/PlatformIcons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { CONTACT } from "@shared/contact";
import { Link } from "wouter";

const DISMISSED_KEY = "sagedo_bruno_popup_dismissed";
const SHOWN_KEY = "sagedo_bruno_popup_shown";

const INITIAL_QUICK_BUTTONS = [
  "Get found on Google",
  "Get more customers",
  "Automate my replies",
  "Something else",
];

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
  ageGroup: "" | "under_40" | "40_to_55" | "55_plus";
  style: "" | "quick" | "detailed";
  founderStage: "" | "First-time founder" | "Experienced founder";
}

type ProfileStepKey = "ageGroup" | "businessType" | "city" | "website" | "style";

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
  const [selectedTopic, setSelectedTopic] = useState("General inquiry");
  const [leadDraft, setLeadDraft] = useState<LeadDraft>({
    name: "",
    businessType: "",
    city: "",
    contact: "",
    website: "",
    ageGroup: "",
    style: "",
    founderStage: "",
  });
  const [skippedProfileSteps, setSkippedProfileSteps] = useState<Record<ProfileStepKey, boolean>>({
    ageGroup: false,
    businessType: false,
    city: false,
    website: false,
    style: false,
  });
  const [stepInput, setStepInput] = useState("");

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "bot",
      text: "Hi! I am Bruno from SAGEDO. Tell me what you want to work on first, and I will give you clear steps in plain English.",
      options: INITIAL_QUICK_BUTTONS,
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Pop up smoothly once per session when visitor scrolls past hero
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
  }, [messages, showLeadForm, leadSaved]);

  useEffect(() => {
    if (!isOpen) return;
    try {
      fetch("/api/funnel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventName: "bruno_opened",
          page: typeof window !== "undefined" ? window.location.pathname : "/",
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

  const activeProfileStep: ProfileStepKey | null = (() => {
    if (!leadDraft.ageGroup && !skippedProfileSteps.ageGroup) return "ageGroup";
    if (!leadDraft.businessType && !skippedProfileSteps.businessType) return "businessType";
    if (!leadDraft.city && !skippedProfileSteps.city) return "city";
    if (!leadDraft.website && !skippedProfileSteps.website) return "website";
    if (!leadDraft.style && !skippedProfileSteps.style) return "style";
    return null;
  })();

  const isSeniorTone = leadDraft.ageGroup === "55_plus";
  const isUnder40Tone = leadDraft.ageGroup === "under_40";

  const skipActiveProfileStep = () => {
    if (!activeProfileStep) return;
    setStepInput("");
    setSkippedProfileSteps((prev) => ({ ...prev, [activeProfileStep]: true }));
  };

  const buildFollowUpChips = (draft: LeadDraft): string[] => {
    const chips: string[] = [];
    if (draft.ageGroup === "55_plus") {
      chips.push(`Call ${CONTACT.phone}`, "Save details for human reply");
      return chips;
    }
    if (draft.ageGroup === "under_40") {
      chips.push("Check Rs 499 SEO Fix", "Save details for human reply");
      return chips;
    }
    if (!draft.founderStage) {
      chips.push("First-time founder", "Experienced founder");
    }
    chips.push("Save details for human reply");
    return chips;
  };

  const sendMessageToBruno = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isTyping) return;

    if (trimmed === "Save details for human reply") {
      setShowLeadForm(true);
      return;
    }

    if (INITIAL_QUICK_BUTTONS.includes(trimmed)) {
      setSelectedTopic(trimmed);
    }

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
            ageGroup: updatedDraft.ageGroup,
            businessType: updatedDraft.businessType,
            city: updatedDraft.city,
            website: updatedDraft.website,
            style: updatedDraft.style,
          },
        }),
        credentials: "include",
      });
      const data = await response.json().catch(() => ({}));
      let replyText: string =
        typeof data?.text === "string" && data.text.trim()
          ? data.text.replace(/\u2014/g, "-").trim()
          : "I can help with getting found on Google, capturing customers, or setting up quick replies.";

      if (!/what else do you need\??/i.test(replyText)) {
        const missingHint = !updatedDraft.businessType
          ? "What kind of business do you run, and what else do you need?"
          : !updatedDraft.city
            ? "Which city are you in, and what else do you need?"
            : !updatedDraft.contact
              ? "Feel free to share your website or email if you want tailored notes. What else do you need?"
              : !updatedDraft.founderStage
                ? "Are you a first-time founder or experienced business owner, and what else do you need?"
                : "What else do you need?";
        replyText = `${replyText}\n\n${missingHint}`;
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
          text: `We help with Google visibility (from Rs 499), WhatsApp auto-replies (Rs 999), and full visibility fixes (Rs 1,500). A real person is also ready on WhatsApp at ${CONTACT.phone}. What else do you need?`,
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
      setLeadError("Please tick the consent box before sending your details.");
      return;
    }

    const contactVal = leadDraft.contact.trim();
    if (!leadDraft.name.trim() || !leadDraft.businessType.trim() || !leadDraft.city.trim() || !contactVal) {
      setLeadError("Please fill in your name, business type, city, and email, website, or WhatsApp number.");
      return;
    }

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
      const ageLabel =
        leadDraft.ageGroup === "55_plus"
          ? "55+"
          : leadDraft.ageGroup === "40_to_55"
            ? "40 to 55"
            : leadDraft.ageGroup === "under_40"
              ? "Under 40"
              : "Skipped";
      const styleLabel =
        leadDraft.style === "quick"
          ? "Quick answers"
          : leadDraft.style === "detailed"
            ? "Detailed"
            : "Skipped";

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
            leadDraft.founderStage || "Founder stage unspecified",
          ],
          note: `Bruno Chat Lead\nAge group: ${ageLabel}\nPreferred style: ${styleLabel}\nFounder Stage: ${leadDraft.founderStage || "Unspecified"}\n\n${transcript}`,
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
          text: `Saved cleanly. Our team now has your summary, and a real person will reply on WhatsApp at ${CONTACT.phone}. What else do you need?`,
          options: INITIAL_QUICK_BUTTONS.slice(0, 3),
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
          className="pointer-events-auto w-full sm:w-[390px] max-h-[82vh] flex flex-col bg-[#0B0F17] text-white border border-amber-500/35 shadow-2xl rounded-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-300"
        >
          {/* Header */}
          <div className="p-3.5 bg-neutral-950 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrunoAvatar className="w-10 h-10 shrink-0" />
              <div className="min-w-0">
                <p className="font-bold text-sm text-white">Bruno</p>
                <p className="text-[11px] text-emerald-400 font-medium leading-tight">
                  A real person will reply on WhatsApp
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="bruno-dismiss-not-now"
                onClick={handleDismissNotNow}
                className="px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold text-neutral-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                Not now
              </button>
              <button
                type="button"
                aria-label="Minimize chat"
                onClick={() => setIsOpen(false)}
                className="p-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#080B12] min-h-[220px]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl leading-relaxed whitespace-pre-line ${
                    isSeniorTone ? "text-base" : "text-xs sm:text-sm"
                  } ${
                    msg.sender === "user"
                      ? "bg-red-600 text-white rounded-br-sm"
                      : "bg-neutral-900 border border-white/10 text-neutral-100 rounded-bl-sm"
                  }`}
                >
                  {msg.text}
                </div>

                {msg.sender === "bot" && msg.options && msg.options.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2 max-w-[95%]">
                    {msg.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          try {
                            fetch("/api/funnel", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                eventName: "bruno_quick_button",
                                page: typeof window !== "undefined" ? window.location.pathname : "/",
                                refId: opt.slice(0, 80),
                              }),
                              keepalive: true,
                            }).catch(() => {});
                          } catch {}
                          void sendMessageToBruno(opt);
                        }}
                        className="text-xs px-3 py-1.5 min-h-[36px] rounded-full bg-white/5 hover:bg-amber-500/20 border border-white/15 hover:border-amber-400/50 text-neutral-100 transition-colors cursor-pointer"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {isTyping && (
              <div className="flex items-start">
                <div className="px-3.5 py-2.5 rounded-2xl bg-neutral-900 border border-white/10 text-xs text-neutral-300">
                  Bruno is writing...
                </div>
              </div>
            )}

            {/* Consent-first Lead Capture Form */}
            {showLeadForm && !leadSaved && (
              <form
                onSubmit={handleLeadSubmit}
                data-testid="bruno-lead-form"
                className="p-3.5 rounded-xl bg-neutral-900/95 border border-amber-500/35 space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-amber-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Send details to SAGEDO team</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowLeadForm(false)}
                    className="text-neutral-400 hover:text-white text-[11px]"
                  >
                    Close
                  </button>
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
                  placeholder="Business type (e.g. dental clinic, shop, factory) *"
                  value={leadDraft.businessType}
                  onChange={(e) => setLeadDraft((d) => ({ ...d, businessType: e.target.value }))}
                  required
                  data-testid="bruno-lead-business"
                  className="h-9 bg-neutral-950 border-white/15 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    placeholder="City *"
                    value={leadDraft.city}
                    onChange={(e) => setLeadDraft((d) => ({ ...d, city: e.target.value }))}
                    required
                    data-testid="bruno-lead-city"
                    className="h-9 bg-neutral-950 border-white/15 text-xs text-white"
                  />
                  <select
                    value={leadDraft.founderStage}
                    onChange={(e) =>
                      setLeadDraft((d) => ({ ...d, founderStage: e.target.value as LeadDraft["founderStage"] }))
                    }
                    data-testid="bruno-lead-stage"
                    aria-label="Founder experience"
                    className="h-9 rounded-md border border-white/15 bg-neutral-950 px-2 text-xs text-white"
                  >
                    <option value="">Founder stage</option>
                    <option value="First-time founder">First-time founder</option>
                    <option value="Experienced founder">Experienced founder</option>
                  </select>
                </div>
                <Input
                  placeholder="Email, website URL, or WhatsApp *"
                  value={leadDraft.contact}
                  onChange={(e) => setLeadDraft((d) => ({ ...d, contact: e.target.value }))}
                  required
                  data-testid="bruno-lead-contact"
                  className="h-9 bg-neutral-950 border-white/15 text-xs text-white"
                />

                <label className="flex items-start gap-2 cursor-pointer text-[11px] text-neutral-300 leading-snug pt-1">
                  <input
                    type="checkbox"
                    checked={leadConsent}
                    onChange={(e) => setLeadConsent(e.target.checked)}
                    data-testid="bruno-lead-consent"
                    className="mt-0.5 w-4 h-4 accent-emerald-500 shrink-0"
                  />
                  <span>
                    I consent to saving my details and sending this chat summary to the SAGEDO team so a human can reply.{" "}
                    <Link href="/privacy-policy" className="underline text-amber-300">
                      Privacy
                    </Link>
                  </span>
                </label>

                {leadError && <p className="text-[11px] text-red-400">{leadError}</p>}

                <Button
                  type="submit"
                  size="sm"
                  disabled={leadSubmitting}
                  data-testid="bruno-lead-submit"
                  className="w-full h-9 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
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
                <span>Saved! A real person will reply on WhatsApp soon.</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Non-blocking optional gentle profiling strip */}
          {activeProfileStep && (
            <div
              data-testid="bruno-profile-step"
              className="px-3.5 py-2.5 bg-[#0F1420] border-t border-white/10 space-y-2 shrink-0"
            >
              <div className="flex items-center justify-between gap-2">
                <p className={`${isSeniorTone ? "text-xs" : "text-[11px]"} text-neutral-300 font-medium`}>
                  {activeProfileStep === "ageGroup" && "Optional: Which age group fits best? (Saved only if you submit details)"}
                  {activeProfileStep === "businessType" && "Optional: What type of business do you run?"}
                  {activeProfileStep === "city" && "Optional: Which city are you based in?"}
                  {activeProfileStep === "website" && "Optional: Your website or domain (if you have one)?"}
                  {activeProfileStep === "style" && "Optional: How would you like replies?"}
                </p>
                <button
                  type="button"
                  onClick={skipActiveProfileStep}
                  data-testid="bruno-profile-skip"
                  className="text-[11px] text-neutral-400 hover:text-white underline shrink-0 cursor-pointer"
                >
                  Skip
                </button>
              </div>

              {activeProfileStep === "ageGroup" && (
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: "under_40", label: "Under 40" },
                      { id: "40_to_55", label: "40 to 55" },
                      { id: "55_plus", label: "55+" },
                    ] as const
                  ).map((age) => (
                    <button
                      key={age.id}
                      type="button"
                      data-testid={`bruno-age-${age.id}`}
                      onClick={() => setLeadDraft((d) => ({ ...d, ageGroup: age.id }))}
                      className="text-xs px-3 py-1 rounded-full bg-white/5 hover:bg-amber-500/20 border border-white/15 text-neutral-100 cursor-pointer"
                    >
                      {age.label}
                    </button>
                  ))}
                </div>
              )}

              {(activeProfileStep === "businessType" ||
                activeProfileStep === "city" ||
                activeProfileStep === "website") && (
                <div className="flex gap-1.5">
                  <Input
                    value={stepInput}
                    onChange={(e) => setStepInput(e.target.value)}
                    placeholder={
                      activeProfileStep === "businessType"
                        ? "e.g. clinic, shop, coaching"
                        : activeProfileStep === "city"
                          ? "e.g. Mohali, Pune, Jaipur"
                          : "e.g. myshop.in"
                    }
                    data-testid={`bruno-profile-input-${activeProfileStep}`}
                    className="h-8 bg-neutral-950 border-white/15 text-xs text-white"
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      const val = stepInput.trim();
                      if (!val) {
                        skipActiveProfileStep();
                        return;
                      }
                      setLeadDraft((d) => ({ ...d, [activeProfileStep]: val }));
                      setStepInput("");
                    }}
                    data-testid="bruno-profile-save-step"
                    className="h-8 px-3 text-xs bg-white/15 hover:bg-white/25 text-white shrink-0"
                  >
                    Next
                  </Button>
                  {activeProfileStep === "website" && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setLeadDraft((d) => ({ ...d, website: "None yet" }));
                        setStepInput("");
                      }}
                      className="h-8 px-2.5 text-[11px] bg-transparent border border-white/15 text-neutral-300 hover:text-white shrink-0"
                    >
                      None
                    </Button>
                  )}
                </div>
              )}

              {activeProfileStep === "style" && (
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: "quick", label: "Quick answers" },
                      { id: "detailed", label: "Detailed" },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      data-testid={`bruno-style-${st.id}`}
                      onClick={() => setLeadDraft((d) => ({ ...d, style: st.id }))}
                      className="text-xs px-3 py-1 rounded-full bg-white/5 hover:bg-amber-500/20 border border-white/15 text-neutral-100 cursor-pointer"
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Input + Direct WhatsApp Bar */}
          <div className="p-3 bg-neutral-950 border-t border-white/10 space-y-2 shrink-0">
            {isSeniorTone && (
              <div
                data-testid="bruno-senior-contact-bar"
                className="flex flex-wrap items-center gap-2 pb-1"
              >
                <a
                  href={CONTACT.telHref}
                  data-testid="bruno-call-first-btn"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs whitespace-nowrap"
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span>Call {CONTACT.phone}</span>
                </a>
                <a
                  href={CONTACT.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="bruno-whatsapp-first-btn"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#25D366] hover:bg-[#20ba5a] text-white font-bold text-xs whitespace-nowrap"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>WhatsApp First</span>
                </a>
              </div>
            )}

            <div className="flex gap-2">
              <Input
                ref={inputRef}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void sendMessageToBruno(inputText)}
                placeholder="Ask Bruno anything..."
                data-testid="bruno-input"
                className={`h-10 bg-neutral-900 border-white/15 text-white placeholder:text-neutral-500 ${
                  isSeniorTone ? "text-base" : "text-sm"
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
              {!isSeniorTone && (
                <a
                  href={CONTACT.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="bruno-whatsapp-btn"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#25D366] hover:bg-[#20ba5a] text-white font-bold text-[11px] whitespace-nowrap"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>WhatsApp {CONTACT.phone}</span>
                </a>
              )}

              <Link
                href={isUnder40Tone ? "/free-audit" : "/build-my-site"}
                data-testid="bruno-build-site-draft"
                onClick={() => {
                  try {
                    const body = JSON.stringify({
                      eventName: "bruno_quick_button",
                      page: typeof window !== "undefined" ? window.location.pathname : "/",
                      refId: isUnder40Tone ? "free-audit" : "build-my-site",
                    });
                    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
                      navigator.sendBeacon("/api/funnel", new Blob([body], { type: "application/json" }));
                    } else {
                      fetch("/api/funnel", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body,
                        keepalive: true,
                      }).catch(() => {});
                    }
                  } catch {}
                  setIsOpen(false);
                }}
                className="text-zinc-200 hover:text-amber-300 underline font-medium whitespace-nowrap"
              >
                {isUnder40Tone ? "Run free instant audit" : "See a draft of my website"}
              </Link>

              <button
                type="button"
                onClick={() => setShowLeadForm((prev) => !prev)}
                data-testid="bruno-open-lead-form"
                className="text-amber-300 hover:text-amber-200 underline font-medium cursor-pointer"
              >
                {showLeadForm ? "Hide form" : "Send to team"}
              </button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}

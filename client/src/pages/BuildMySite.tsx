import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Laptop,
  Loader2,
  Mic,
  MicOff,
  Pencil,
  Phone,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { SeoHead } from "@/components/SeoHead";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/icons/PlatformIcons";
import { CONTACT } from "@shared/contact";
import { getStoredVisitorContext } from "@/lib/visitorSignals";
import {
  SITE_PALETTES,
  SITE_PALETTE_THEMES,
  SITE_STYLES,
  SITE_STYLE_LABELS,
  type SiteDraftSpec,
  type SitePaletteId,
  type SiteStyleId,
} from "@shared/site-draft-themes";

interface ExamplePromptChip {
  label: string;
  city: string;
  description: string;
}

const EXAMPLE_CHIPS: ExamplePromptChip[] = [
  {
    label: "Dental clinic in Mohali",
    city: "Mohali",
    description:
      "Multi-specialty dental clinic in Mohali Phase 7 offering painless root canal, dental implants, teeth cleaning, and clear aligners with same-day pain slots.",
  },
  {
    label: "Ethnic boutique in Chandigarh",
    city: "Chandigarh",
    description:
      "Handcrafted bridal and ethnic wear boutique in Chandigarh Sector 17 specializing in pure silk sarees, custom wedding lehengas, and fast blouse tailoring.",
  },
  {
    label: "Coaching institute in Panchkula",
    city: "Panchkula",
    description:
      "NEET and JEE coaching institute in Panchkula with small batches, weekly mock tests, daily doubt-clearing sessions, and parent score updates.",
  },
];

const GENERATION_STEPS = [
  "Reading your business",
  "Writing your pages",
  "Picking your look",
];

const SERVICE_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "SAGEDO Instant Website Draft Builder",
  url: "https://sagedo.in/build-my-site",
  applicationCategory: "BusinessApplication",
  operatingSystem: "All",
  description:
    "Type or speak one short description of your business to generate an instant draft website preview, edit the text live, and ask SAGEDO's team to launch it.",
  offers: {
    "@type": "Offer",
    name: "Website Design & Development",
    price: "10000",
    priceCurrency: "INR",
    url: "https://sagedo.in/orders?package=b02",
  },
};

function DraftSitePreview({
  spec,
  city,
  viewport,
  readOnly,
  onSelectField,
}: {
  spec: SiteDraftSpec;
  city?: string | null;
  viewport: "desktop" | "mobile";
  readOnly: boolean;
  onSelectField?: (fieldId: string) => void;
}) {
  const theme = SITE_PALETTE_THEMES[spec.palette] || SITE_PALETTE_THEMES.obsidian_amber;
  const isMobileFrame = viewport === "mobile";
  const isCentered = spec.style === "editorial_center";
  const isBoldGrid = spec.style === "bold_grid";

  const clickToEditProps = (fieldId: string) =>
    readOnly || !onSelectField
      ? {}
      : {
          onClick: () => onSelectField(fieldId),
          title: "Click to edit this text in the editor",
          className: "cursor-pointer hover:outline hover:outline-1 hover:outline-dashed rounded px-1 -mx-1 transition-all",
        };

  return (
    <div
      data-testid="draft-site-preview"
      data-viewport={viewport}
      data-palette={spec.palette}
      data-style={spec.style}
      className={
        isMobileFrame
          ? "w-full max-w-[375px] mx-auto rounded-[2rem] border-4 border-neutral-700 overflow-hidden shadow-2xl transition-all duration-200"
          : "w-full rounded-2xl border border-neutral-800 overflow-hidden shadow-2xl transition-all duration-200"
      }
      style={{
        backgroundColor: theme.bg,
        color: theme.text,
        borderColor: isMobileFrame ? undefined : theme.border,
      }}
    >
      {/* Browser/Device Top Bar */}
      <div
        className="flex items-center justify-between px-4 py-2.5 text-xs border-b"
        style={{ backgroundColor: theme.surface, borderColor: theme.border, color: theme.muted }}
      >
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500/75" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400/75" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/75" />
        </div>
        <span className="truncate max-w-[200px] font-mono text-[11px]">
          {spec.businessName.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 18) || "yourbusiness"}.in
        </span>
        <span className="text-[10px] uppercase tracking-wider opacity-75">
          {SITE_STYLE_LABELS[spec.style]}
        </span>
      </div>

      {/* Preview Site Navbar */}
      <div
        className="flex items-center justify-between gap-3 px-5 sm:px-7 py-4 border-b"
        style={{ borderColor: theme.border }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0"
            style={{ backgroundColor: theme.accent, color: theme.accentText }}
          >
            {spec.businessName.slice(0, 2).toUpperCase()}
          </div>
          <span
            {...clickToEditProps("edit-business-name")}
            className={`font-bold text-sm sm:text-base truncate ${
              !readOnly && onSelectField ? "cursor-pointer hover:underline" : ""
            }`}
          >
            {spec.businessName}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {!isMobileFrame && (
            <div className="hidden sm:flex items-center gap-4 text-xs" style={{ color: theme.muted }}>
              <span>Services</span>
              <span>About</span>
              <span>Why Us</span>
            </div>
          )}
          <span
            {...clickToEditProps("edit-cta-label")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
              !readOnly && onSelectField ? "cursor-pointer opacity-95 hover:opacity-100" : ""
            }`}
            style={{ backgroundColor: theme.accent, color: theme.accentText }}
          >
            {spec.ctaLabel}
          </span>
        </div>
      </div>

      {/* Hero Section */}
      <div className="px-5 sm:px-8 py-8 sm:py-10">
        {isCentered ? (
          <div className="text-center max-w-2xl mx-auto space-y-4">
            {city && (
              <span
                className="inline-block px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider border"
                style={{ borderColor: theme.border, color: theme.accent, backgroundColor: theme.surface }}
              >
                Serving {city}
              </span>
            )}
            <h2
              {...clickToEditProps("edit-tagline")}
              className={`font-extrabold tracking-tight leading-tight ${
                isMobileFrame ? "text-2xl" : "text-2xl sm:text-3xl"
              } ${!readOnly && onSelectField ? "cursor-pointer hover:underline" : ""}`}
            >
              {spec.tagline}
            </h2>
            <p
              {...clickToEditProps("edit-about")}
              className={`text-sm sm:text-base leading-relaxed ${
                !readOnly && onSelectField ? "cursor-pointer hover:opacity-90" : ""
              }`}
              style={{ color: theme.muted }}
            >
              {spec.about}
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <span
                {...clickToEditProps("edit-cta-label")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm cursor-pointer"
                style={{ backgroundColor: theme.accent, color: theme.accentText }}
              >
                {spec.ctaLabel}
                <ArrowRight className="w-4 h-4" />
              </span>
              <span
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium border"
                style={{ borderColor: theme.border, backgroundColor: theme.surface }}
              >
                <Phone className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                Quick Callback
              </span>
            </div>
          </div>
        ) : (
          <div
            className={
              isMobileFrame
                ? "space-y-6"
                : "grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
            }
          >
            <div className={isMobileFrame ? "space-y-4" : "md:col-span-7 space-y-4"}>
              {city && (
                <span
                  className="inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider border"
                  style={{ borderColor: theme.border, color: theme.accent, backgroundColor: theme.surface }}
                >
                  Trusted in {city}
                </span>
              )}
              <h2
                {...clickToEditProps("edit-tagline")}
                className={`font-extrabold tracking-tight leading-tight ${
                  isMobileFrame ? "text-2xl" : "text-2xl sm:text-3xl"
                } ${!readOnly && onSelectField ? "cursor-pointer hover:underline" : ""}`}
              >
                {spec.tagline}
              </h2>
              <p
                {...clickToEditProps("edit-about")}
                className={`text-sm leading-relaxed ${
                  !readOnly && onSelectField ? "cursor-pointer hover:opacity-90" : ""
                }`}
                style={{ color: theme.muted }}
              >
                {spec.about}
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-3">
                <span
                  {...clickToEditProps("edit-cta-label")}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm cursor-pointer"
                  style={{ backgroundColor: theme.accent, color: theme.accentText }}
                >
                  {spec.ctaLabel}
                  <ArrowRight className="w-4 h-4" />
                </span>
              </div>
            </div>

            <div
              className={
                isMobileFrame
                  ? "rounded-xl p-4 border space-y-2.5"
                  : "md:col-span-5 rounded-xl p-5 border space-y-3"
              }
              style={{
                backgroundColor: theme.surface,
                borderColor: isBoldGrid ? theme.accent : theme.border,
              }}
            >
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: theme.accent }}>
                Why Customers Pick Us
              </div>
              {spec.benefits.map((benefit, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: theme.accent }} />
                  <span>{benefit}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Benefits strip for editorial_center style */}
      {isCentered && (
        <div className="px-5 sm:px-8 pb-6">
          <div
            className={
              isMobileFrame
                ? "grid grid-cols-1 gap-2.5 rounded-xl p-4 border"
                : "grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl p-4 border"
            }
            style={{ backgroundColor: theme.surface, borderColor: theme.border }}
          >
            {spec.benefits.map((benefit, idx) => (
              <div key={idx} className="flex items-start gap-2 text-xs sm:text-sm">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: theme.accent }} />
                <span>{benefit}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Services Section */}
      <div
        className="px-5 sm:px-8 py-7 border-t"
        style={{ borderColor: theme.border, backgroundColor: isBoldGrid ? theme.surface : undefined }}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: theme.accent }}>
              Services & Offerings
            </p>
            <h3 className="text-lg font-bold">How {spec.businessName} Helps You</h3>
          </div>
        </div>

        <div
          className={
            isMobileFrame
              ? "grid grid-cols-1 gap-3"
              : isBoldGrid
                ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5"
                : "grid grid-cols-1 sm:grid-cols-2 gap-3.5"
          }
        >
          {spec.services.map((service, idx) => (
            <div
              key={idx}
              onClick={!readOnly && onSelectField ? () => onSelectField(`edit-service-title-${idx}`) : undefined}
              className={`rounded-xl p-4 border transition-colors ${
                !readOnly && onSelectField ? "cursor-pointer hover:opacity-95" : ""
              }`}
              style={{
                backgroundColor: isBoldGrid ? theme.bg : theme.surface,
                borderColor: theme.border,
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <h4 className="font-bold text-sm">{service.title}</h4>
                <span
                  className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                  style={{ backgroundColor: theme.bg, color: theme.accent, border: `1px solid ${theme.border}` }}
                >
                  0{idx + 1}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: theme.muted }}>
                {service.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Preview Footer */}
      <div
        className="px-5 sm:px-8 py-4 border-t flex flex-wrap items-center justify-between gap-3 text-xs"
        style={{ borderColor: theme.border, backgroundColor: theme.surface, color: theme.muted }}
      >
        <span>
          {spec.businessName}
          {city ? ` | ${city}` : ""}
        </span>
        <span className="font-semibold" style={{ color: theme.accent }}>
          Draft preview by SAGEDO
        </span>
      </div>
    </div>
  );
}

export default function BuildMySite() {
  const params = useParams<{ id?: string }>();
  const draftRouteId = params?.id ? params.id.trim() : "";
  const isSharedReadOnly = Boolean(draftRouteId);

  const [description, setDescription] = useState("");
  const [city, setCity] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [generating, setGenerating] = useState(false);
  const [genStepIdx, setGenStepIdx] = useState(0);
  const [genError, setGenError] = useState<string | null>(null);

  const [draftId, setDraftId] = useState<string | null>(null);
  const [spec, setSpec] = useState<SiteDraftSpec | null>(null);
  const [draftCity, setDraftCity] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [draftSource, setDraftSource] = useState<string | null>(null);
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [copiedLink, setCopiedLink] = useState(false);

  // Read-only shared draft load state
  const [loadingShared, setLoadingShared] = useState(isSharedReadOnly);
  const [sharedNotFound, setSharedNotFound] = useState(false);

  // Voice input state (English Web Speech API)
  const [speechSupported, setSpeechSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const wasSharedRef = useRef(isSharedReadOnly);

  // Lead form state
  const [leadName, setLeadName] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadConsent, setLeadConsent] = useState(false);
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [leadSubmitted, setLeadSubmitted] = useState(false);

  useEffect(() => {
    const SpeechCtor =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;
    if (SpeechCtor) {
      setSpeechSupported(true);
    }
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  useEffect(() => {
    if (!generating) {
      setGenStepIdx(0);
      return;
    }
    setGenStepIdx(0);
    const t1 = window.setTimeout(() => setGenStepIdx(1), 900);
    const t2 = window.setTimeout(() => setGenStepIdx(2), 1900);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [generating]);

  useEffect(() => {
    if (!draftRouteId) {
      setLoadingShared(false);
      setSharedNotFound(false);
      if (wasSharedRef.current) {
        wasSharedRef.current = false;
        setDraftId(null);
        setSpec(null);
        setShareUrl(null);
      }
      return;
    }
    wasSharedRef.current = true;

    let cancelled = false;
    setLoadingShared(true);
    setSharedNotFound(false);

    fetch(`/api/site-draft/${encodeURIComponent(draftRouteId)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Draft not found");
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        setDraftId(data.id);
        setSpec(data.spec);
        setDraftCity(data.city || null);
        setShareUrl(`/build-my-site/d/${data.id}`);
        setLoadingShared(false);
      })
      .catch(() => {
        if (cancelled) return;
        setSharedNotFound(true);
        setLoadingShared(false);
      });

    return () => {
      cancelled = true;
    };
  }, [draftRouteId]);

  const toggleVoiceInput = useCallback(() => {
    if (!speechSupported) return;
    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setListening(false);
      return;
    }

    const SpeechCtor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechCtor) return;

    try {
      const recognition = new SpeechCtor();
      recognition.lang = "en-IN";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event: any) => {
        const spoken = event?.results?.[0]?.[0]?.transcript || "";
        if (spoken.trim()) {
          setDescription((prev) => {
            const combined = prev.trim() ? `${prev.trim()} ${spoken.trim()}` : spoken.trim();
            return combined.slice(0, 800);
          });
        }
      };
      recognition.onerror = () => setListening(false);
      recognition.onend = () => setListening(false);

      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
    }
  }, [listening, speechSupported]);

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setGenError(null);
    setLeadSubmitted(false);
    setLeadError(null);

    const trimmed = description.trim();
    if (trimmed.length < 10) {
      setGenError("Please write at least 10 characters describing your business and services.");
      return;
    }

    setGenerating(true);
    setGenStepIdx(0);
    const visitorCtx = getStoredVisitorContext();
    try {
      const res = await fetch("/api/site-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: trimmed,
          city: city.trim(),
          website: honeypot,
          track: visitorCtx.track,
          ageBand: visitorCtx.ageBand,
          workStyle: visitorCtx.workStyle,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGenError(data.message || "Could not create your website draft. Please adjust your input and retry.");
        return;
      }
      setDraftId(data.id);
      setSpec(data.spec);
      setDraftCity(data.city || city.trim() || null);
      setShareUrl(data.shareUrl || `/build-my-site/d/${data.id}`);
      setDraftSource(data.source || "openrouter");
    } catch {
      setGenError("Network hiccup while building your draft. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  const focusEditorField = useCallback((elementId: string) => {
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      if ("focus" in el) (el as HTMLElement).focus();
    }
  }, []);

  const updateSpecField = <K extends keyof SiteDraftSpec>(key: K, value: SiteDraftSpec[K]) => {
    setSpec((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const updateServiceField = (idx: number, field: "title" | "description", value: string) => {
    setSpec((prev) => {
      if (!prev) return prev;
      const nextServices = prev.services.map((s, i) => (i === idx ? { ...s, [field]: value } : s));
      return { ...prev, services: nextServices };
    });
  };

  const fullShareUrl = useMemo(() => {
    if (!shareUrl) return "";
    return `https://sagedo.in${shareUrl}`;
  }, [shareUrl]);

  const handleCopyLink = async () => {
    if (!fullShareUrl) return;
    try {
      await navigator.clipboard.writeText(fullShareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {}
  };

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftId || !spec) return;
    setLeadError(null);

    if (!leadName.trim() || !leadEmail.trim()) {
      setLeadError("Please enter both your name and email address.");
      return;
    }
    if (!leadConsent) {
      setLeadError("Please tick the consent box so our team can contact you.");
      return;
    }

    setLeadSubmitting(true);
    const visitorCtx = getStoredVisitorContext();
    try {
      const res = await fetch(`/api/site-draft/${encodeURIComponent(draftId)}/lead`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: leadName.trim(),
          email: leadEmail.trim(),
          phone: leadPhone.trim(),
          consent: true,
          website: honeypot,
          spec,
          track: visitorCtx.track,
          ageBand: visitorCtx.ageBand,
          workStyle: visitorCtx.workStyle,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLeadError(data.message || "Could not save your details. Please check your entries.");
        return;
      }
      setLeadSubmitted(true);
    } catch {
      setLeadError("Network hiccup while saving your request. Please message us on WhatsApp.");
    } finally {
      setLeadSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#08080a] text-zinc-100 pt-24 pb-20">
      <SeoHead
        title={
          isSharedReadOnly && spec
            ? `${spec.businessName.slice(0, 38)} | Draft | SAGEDO`
            : "Build Your Website Draft Free in 30 Seconds | SAGEDO"
        }
        description="Type or speak what your business does to see an instant website draft. Edit the text live, preview desktop or mobile, and ask our team to launch it."
        path={isSharedReadOnly && draftRouteId ? `/build-my-site/d/${draftRouteId}` : "/build-my-site"}
        noindex={isSharedReadOnly}
        jsonLd={isSharedReadOnly ? undefined : SERVICE_SCHEMA}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Shared Read-Only View */}
        {isSharedReadOnly ? (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Shared Website Draft
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                  {spec ? spec.businessName : "Loading Shared Website Draft..."}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {spec && (
                  <div className="inline-flex rounded-xl bg-zinc-900 border border-zinc-800 p-1">
                    <button
                      type="button"
                      data-testid="toggle-preview-desktop"
                      onClick={() => setViewport("desktop")}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        viewport === "desktop" ? "bg-amber-500 text-zinc-950" : "text-zinc-300 hover:text-white"
                      }`}
                    >
                      <Laptop className="w-3.5 h-3.5" />
                      Desktop
                    </button>
                    <button
                      type="button"
                      data-testid="toggle-preview-mobile"
                      onClick={() => setViewport("mobile")}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        viewport === "mobile" ? "bg-amber-500 text-zinc-950" : "text-zinc-300 hover:text-white"
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      Mobile
                    </button>
                  </div>
                )}

                <Link href="/build-my-site">
                  <Button size="sm" variant="outline" className="border-zinc-700 text-zinc-200 hover:text-white">
                    Create Your Own Draft
                  </Button>
                </Link>
              </div>
            </div>

            {loadingShared ? (
              <div className="min-h-[420px] rounded-2xl border border-zinc-800 bg-zinc-900/50 flex items-center justify-center">
                <div className="flex items-center gap-3 text-zinc-400">
                  <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
                  <span>Loading your website preview...</span>
                </div>
              </div>
            ) : sharedNotFound || !spec ? (
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-10 text-center space-y-4">
                <h2 className="text-xl font-bold text-white">Draft link not found or expired</h2>
                <p className="text-sm text-zinc-400 max-w-md mx-auto">
                  Draft preview links stay active for 14 days. You can create a fresh business website draft in seconds.
                </p>
                <Link href="/build-my-site">
                  <Button className="bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold">
                    Build a Fresh Draft
                  </Button>
                </Link>
              </div>
            ) : (
              <>
                <DraftSitePreview
                  spec={spec}
                  city={draftCity}
                  viewport={viewport}
                  readOnly={true}
                />

                <div className="rounded-2xl border border-amber-500/30 bg-zinc-900/80 p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                  <div className="space-y-1.5">
                    <h2 className="text-xl font-bold text-white">
                      Want our team to polish and launch this?
                    </h2>
                    <p className="text-sm text-zinc-400">
                      Turn this draft into a live fast site with domain connection (your .in or .com web address) and Google search visibility (SEO).
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <Link href="/orders?package=b02">
                      <Button className="bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold">
                        Launch Website - Rs 10,000
                        <ArrowRight className="w-4 h-4 ml-1.5" />
                      </Button>
                    </Link>
                    <Link href="/orders?package=smb_starter">
                      <Button variant="outline" className="border-zinc-700 text-zinc-200 hover:text-white">
                        Full LaunchPad - Rs 15,000
                      </Button>
                    </Link>
                  </div>
                </div>
              </>
            )}
          </div>
        ) : (
          /* Interactive Builder Mode (/build-my-site) */
          <>
            <div className="max-w-3xl space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Draft + Human Launch</span>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-[1.1] tracking-tight text-white">
                Build Your Business Website Draft in Seconds
              </h1>
              <p className="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-2xl">
                Describe your business or tap the mic to speak. Edit your instant draft live, preview desktop or mobile, and ask our team to launch it with Google search visibility (SEO).
              </p>
            </div>

            {/* Prompt Input Card */}
            <form
              onSubmit={handleGenerate}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 sm:p-7 space-y-5"
            >
              {/* Hidden spam honeypot */}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                className="hidden"
              />

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="site-draft-description" className="text-sm font-semibold text-zinc-200">
                    What does your business do, and who do you help?
                  </label>
                  <div className="flex items-center gap-3">
                    {speechSupported && (
                      <button
                        type="button"
                        data-testid="button-voice-input"
                        onClick={toggleVoiceInput}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          listening
                            ? "bg-rose-500/20 border-rose-500 text-rose-300 animate-pulse"
                            : "bg-zinc-950 border-zinc-700 text-zinc-200 hover:border-amber-500/60"
                        }`}
                      >
                        {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-amber-400" />}
                        <span>{listening ? "Stop Speaking" : "Speak (English)"}</span>
                      </button>
                    )}
                    <span className="text-xs font-mono text-zinc-400">{description.length} / 800</span>
                  </div>
                </div>

                <textarea
                  id="site-draft-description"
                  data-testid="input-site-description"
                  rows={4}
                  maxLength={800}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Example: Dental clinic in Mohali Phase 7 doing painless root canal, dental implants, and clear aligners with same-day appointments."
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 focus:border-amber-500 focus:outline-none px-4 py-3 text-sm sm:text-base text-white placeholder:text-zinc-500 resize-y"
                />
              </div>

              {/* Example Prompt Chips */}
              <div className="space-y-2">
                <span className="text-xs font-medium text-zinc-400 block">
                  Try an example prompt:
                </span>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLE_CHIPS.map((chip, idx) => (
                    <button
                      key={chip.label}
                      type="button"
                      data-testid={`chip-example-${idx}`}
                      onClick={() => {
                        setDescription(chip.description);
                        setCity(chip.city);
                        setGenError(null);
                      }}
                      className="px-3 py-1.5 rounded-full bg-zinc-950 hover:bg-zinc-800 border border-zinc-700/80 hover:border-amber-500/50 text-xs text-zinc-200 transition-colors cursor-pointer"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <div className="sm:w-64">
                  <label htmlFor="site-draft-city" className="sr-only">
                    City or area (optional)
                  </label>
                  <input
                    id="site-draft-city"
                    data-testid="input-site-city"
                    type="text"
                    maxLength={60}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City or area (optional, e.g. Mohali)"
                    className="w-full h-11 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-amber-500 focus:outline-none px-3.5 text-sm text-white placeholder:text-zinc-500"
                  />
                </div>

                <Button
                  type="submit"
                  data-testid="button-generate-draft"
                  disabled={generating}
                  className="h-11 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm cursor-pointer"
                >
                  {generating ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      <span>Building Draft...</span>
                    </>
                  ) : (
                    <>
                      <span>Build Instant Draft</span>
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </>
                  )}
                </Button>
              </div>

              {generating && (
                <div
                  role="status"
                  aria-live="polite"
                  data-testid="draft-progress-status"
                  className="rounded-xl bg-amber-500/10 border border-amber-500/20 px-4 py-3 space-y-2"
                >
                  <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-xs sm:text-sm">
                    {GENERATION_STEPS.map((label, idx) => {
                      const done = idx < genStepIdx;
                      const active = idx === genStepIdx;
                      return (
                        <div
                          key={label}
                          className={`inline-flex items-center gap-1.5 font-medium ${
                            active
                              ? "text-amber-300"
                              : done
                                ? "text-emerald-300"
                                : "text-zinc-500"
                          }`}
                        >
                          {done ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : active ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400 shrink-0" />
                          ) : (
                            <span className="w-3.5 h-3.5 rounded-full border border-zinc-600 inline-block shrink-0" />
                          )}
                          <span>{label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {genError && (
                <div
                  role="alert"
                  data-testid="draft-error-banner"
                  className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
                >
                  {genError}
                </div>
              )}
            </form>

            {/* Generated Preview + Live Inline Editor */}
            {spec && (
              <div className="space-y-8" data-testid="draft-workspace">
                {/* Preview Controls Bar */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex rounded-xl bg-zinc-950 border border-zinc-800 p-1">
                      <button
                        type="button"
                        data-testid="toggle-preview-desktop"
                        onClick={() => setViewport("desktop")}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          viewport === "desktop" ? "bg-amber-500 text-zinc-950" : "text-zinc-300 hover:text-white"
                        }`}
                      >
                        <Laptop className="w-3.5 h-3.5" />
                        Desktop
                      </button>
                      <button
                        type="button"
                        data-testid="toggle-preview-mobile"
                        onClick={() => setViewport("mobile")}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          viewport === "mobile" ? "bg-amber-500 text-zinc-950" : "text-zinc-300 hover:text-white"
                        }`}
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        Mobile
                      </button>
                    </div>

                    <select
                      aria-label="Theme palette"
                      data-testid="select-palette"
                      value={spec.palette}
                      onChange={(e) => updateSpecField("palette", e.target.value as SitePaletteId)}
                      className="h-9 rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 text-xs text-zinc-200"
                    >
                      {SITE_PALETTES.map((p) => (
                        <option key={p} value={p}>
                          {SITE_PALETTE_THEMES[p].name}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Layout style"
                      data-testid="select-style"
                      value={spec.style}
                      onChange={(e) => updateSpecField("style", e.target.value as SiteStyleId)}
                      className="h-9 rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 text-xs text-zinc-200"
                    >
                      {SITE_STYLES.map((st) => (
                        <option key={st} value={st}>
                          {SITE_STYLE_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {shareUrl && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="button-copy-share-link"
                        onClick={handleCopyLink}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-700 hover:border-amber-500/60 text-xs text-zinc-200 cursor-pointer"
                      >
                        {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedLink ? "Copied Link" : "Copy Share Link"}</span>
                      </button>
                      <Link href={shareUrl}>
                        <span
                          data-testid="link-open-readonly"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-white font-medium cursor-pointer"
                        >
                          <span>Open Share Page</span>
                          <ExternalLink className="w-3 h-3" />
                        </span>
                      </Link>
                    </div>
                  )}
                </div>

                {/* Split Preview + Quick Inline Editor */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-8">
                    <DraftSitePreview
                      spec={spec}
                      city={draftCity}
                      viewport={viewport}
                      readOnly={false}
                      onSelectField={focusEditorField}
                    />
                    {draftSource && (
                      <p className="text-[11px] text-zinc-500 mt-2">
                        Click any headline, service card, or button in the preview to edit its wording directly. Saved as draft{" "}
                        <span className="font-mono text-zinc-400">{draftId}</span>.
                      </p>
                    )}
                  </div>

                  {/* Inline Editor Sidebar */}
                  <div className="lg:col-span-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 sm:p-5 space-y-4">
                    <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
                      <Pencil className="w-4 h-4 text-amber-400" />
                      <h2 className="text-sm font-bold text-white">Edit Draft Copy Live</h2>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div>
                        <label htmlFor="edit-business-name" className="block text-zinc-400 mb-1">
                          Business Name
                        </label>
                        <input
                          id="edit-business-name"
                          data-testid="edit-business-name"
                          type="text"
                          maxLength={60}
                          value={spec.businessName}
                          onChange={(e) => updateSpecField("businessName", e.target.value)}
                          className="w-full h-9 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-amber-500 px-3 text-white"
                        />
                      </div>

                      <div>
                        <label htmlFor="edit-tagline" className="block text-zinc-400 mb-1">
                          Headline / Tagline
                        </label>
                        <input
                          id="edit-tagline"
                          data-testid="edit-tagline"
                          type="text"
                          maxLength={110}
                          value={spec.tagline}
                          onChange={(e) => updateSpecField("tagline", e.target.value)}
                          className="w-full h-9 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-amber-500 px-3 text-white"
                        />
                      </div>

                      <div>
                        <label htmlFor="edit-cta-label" className="block text-zinc-400 mb-1">
                          Primary Button Label
                        </label>
                        <input
                          id="edit-cta-label"
                          data-testid="edit-cta-label"
                          type="text"
                          maxLength={32}
                          value={spec.ctaLabel}
                          onChange={(e) => updateSpecField("ctaLabel", e.target.value)}
                          className="w-full h-9 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-amber-500 px-3 text-white"
                        />
                      </div>

                      <div>
                        <label htmlFor="edit-about" className="block text-zinc-400 mb-1">
                          About Summary
                        </label>
                        <textarea
                          id="edit-about"
                          data-testid="edit-about"
                          rows={3}
                          maxLength={360}
                          value={spec.about}
                          onChange={(e) => updateSpecField("about", e.target.value)}
                          className="w-full rounded-lg bg-zinc-950 border border-zinc-800 focus:border-amber-500 p-2.5 text-white resize-y"
                        />
                      </div>

                      <div className="pt-1 border-t border-zinc-800 space-y-2.5">
                        <span className="block font-semibold text-zinc-300">Services</span>
                        {spec.services.map((svc, idx) => (
                          <div key={idx} className="space-y-1.5 p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80">
                            <input
                              id={`edit-service-title-${idx}`}
                              data-testid={`edit-service-title-${idx}`}
                              type="text"
                              maxLength={50}
                              value={svc.title}
                              onChange={(e) => updateServiceField(idx, "title", e.target.value)}
                              className="w-full h-8 rounded bg-zinc-900 border border-zinc-800 px-2.5 text-xs font-semibold text-white"
                            />
                            <textarea
                              rows={2}
                              maxLength={130}
                              value={svc.description}
                              onChange={(e) => updateServiceField(idx, "description", e.target.value)}
                              className="w-full rounded bg-zinc-900 border border-zinc-800 p-2 text-xs text-zinc-300 resize-none"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Paid Next Step & Consent-First Lead Form */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 rounded-2xl border border-amber-500/30 bg-zinc-900/75 p-6 sm:p-8">
                  <div className="lg:col-span-6 space-y-4">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
                      <ShieldCheck className="w-4 h-4" />
                      <span>Human Polish & Launch</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                      Want our team to polish and launch this?
                    </h2>
                    <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
                      Our engineers turn your draft into a production site with mobile speed optimization, WhatsApp enquiry buttons, domain connection (your .in or .com web address), and Google search visibility (SEO). You own the full code with zero monthly lock-in.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      <Link href="/orders?package=b02">
                        <div className="h-full rounded-xl border border-amber-500/40 bg-zinc-950 hover:bg-zinc-900 p-4 transition-colors cursor-pointer space-y-1.5">
                          <div className="text-xs font-bold text-amber-400">Website Build SKU</div>
                          <div className="text-base font-bold text-white">Rs 10,000 one-time</div>
                          <p className="text-xs text-zinc-400">
                            Website Design & Development delivered in 7-10 days.
                          </p>
                          <div className="pt-1 inline-flex items-center text-xs font-bold text-amber-300">
                            Order Website Build <ArrowRight className="w-3.5 h-3.5 ml-1" />
                          </div>
                        </div>
                      </Link>

                      <Link href="/orders?package=smb_starter">
                        <div className="h-full rounded-xl border border-zinc-700 bg-zinc-950 hover:bg-zinc-900 p-4 transition-colors cursor-pointer space-y-1.5">
                          <div className="text-xs font-bold text-emerald-400">LaunchPad Starter</div>
                          <div className="text-base font-bold text-white">Rs 15,000 one-time</div>
                          <p className="text-xs text-zinc-400">
                            5-page site + Google Maps setup + brand logo + domain & email.
                          </p>
                          <div className="pt-1 inline-flex items-center text-xs font-bold text-emerald-300">
                            Order LaunchPad Starter <ArrowRight className="w-3.5 h-3.5 ml-1" />
                          </div>
                        </div>
                      </Link>
                    </div>
                  </div>

                  {/* Consent-first Lead Form */}
                  <div className="lg:col-span-6 rounded-xl border border-zinc-800 bg-zinc-950 p-5 sm:p-6">
                    {leadSubmitted ? (
                      <div className="space-y-4 py-4" data-testid="lead-success-banner">
                        <div className="flex items-center gap-2 text-emerald-400 font-bold text-base">
                          <CheckCircle2 className="w-5 h-5" />
                          <span>Your edited draft was sent to SAGEDO</span>
                        </div>
                        <p className="text-sm text-zinc-300">
                          Save your shareable draft link below or chat with us directly on WhatsApp to start building.
                        </p>
                        {fullShareUrl && (
                          <div className="rounded-lg bg-zinc-900 border border-zinc-800 p-3 flex items-center justify-between gap-2 text-xs">
                            <span className="truncate font-mono text-amber-300">{fullShareUrl}</span>
                            <button
                              type="button"
                              onClick={handleCopyLink}
                              className="px-2.5 py-1 rounded bg-zinc-800 text-white shrink-0 cursor-pointer"
                            >
                              {copiedLink ? "Copied" : "Copy"}
                            </button>
                          </div>
                        )}
                        <div className="flex flex-wrap gap-3 pt-1">
                          <a
                            href={CONTACT.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#20ba5a] text-white font-bold text-xs"
                          >
                            <WhatsAppIcon className="w-4 h-4" />
                            <span>WhatsApp {CONTACT.phone}</span>
                          </a>
                          <Link href="/orders?package=b02">
                            <Button size="sm" className="bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold">
                              Proceed to Rs 10,000 Website Order
                            </Button>
                          </Link>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleLeadSubmit} className="space-y-4">
                        <div>
                          <h3 className="text-base font-bold text-white">Send this draft to our team</h3>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            We save any edits you made and prepare a quick launch quote.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="lead-name" className="block text-xs text-zinc-300 mb-1">
                              Your Name *
                            </label>
                            <input
                              id="lead-name"
                              data-testid="lead-name"
                              type="text"
                              required
                              maxLength={80}
                              value={leadName}
                              onChange={(e) => setLeadName(e.target.value)}
                              placeholder="e.g. Rajesh Sharma"
                              className="w-full h-10 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-amber-500 px-3 text-sm text-white"
                            />
                          </div>
                          <div>
                            <label htmlFor="lead-email" className="block text-xs text-zinc-300 mb-1">
                              Email Address *
                            </label>
                            <input
                              id="lead-email"
                              data-testid="lead-email"
                              type="email"
                              required
                              maxLength={120}
                              value={leadEmail}
                              onChange={(e) => setLeadEmail(e.target.value)}
                              placeholder="you@company.in"
                              className="w-full h-10 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-amber-500 px-3 text-sm text-white"
                            />
                          </div>
                        </div>

                        <div>
                          <label htmlFor="lead-phone" className="block text-xs text-zinc-300 mb-1">
                            Phone / WhatsApp (optional)
                          </label>
                          <input
                            id="lead-phone"
                            data-testid="lead-phone"
                            type="tel"
                            maxLength={20}
                            value={leadPhone}
                            onChange={(e) => setLeadPhone(e.target.value)}
                            placeholder="+91 98..."
                            className="w-full h-10 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-amber-500 px-3 text-sm text-white"
                          />
                        </div>

                        <label className="flex items-start gap-2.5 text-xs text-zinc-300 cursor-pointer">
                          <input
                            type="checkbox"
                            data-testid="lead-consent"
                            checked={leadConsent}
                            onChange={(e) => setLeadConsent(e.target.checked)}
                            className="mt-0.5 rounded border-zinc-700 bg-zinc-900 text-amber-500"
                          />
                          <span>
                            I agree to let the SAGEDO team contact me about launching this draft website, including up to 2 follow-up emails (day 2 and day 5). Unsubscribe anytime in one click.
                          </span>
                        </label>

                        {leadError && (
                          <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                            {leadError}
                          </div>
                        )}

                        <Button
                          type="submit"
                          data-testid="submit-draft-lead"
                          disabled={leadSubmitting}
                          className="w-full h-11 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm cursor-pointer"
                        >
                          {leadSubmitting ? "Saving Draft & Sending..." : "Send Draft to SAGEDO Team"}
                        </Button>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

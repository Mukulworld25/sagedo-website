import React, { useState } from "react";
import { Link } from "wouter";
import { ArrowRight, CheckCircle2, ShieldCheck, X } from "lucide-react";
import SovereignHero from "@/components/SovereignHero";
import LazyBelowFold from "@/components/LazyBelowFold";
import { SeoHead } from "@/components/SeoHead";
import { AvailabilityBadge } from "@/components/AvailabilityBadge";

const SovereignEngineShowcase = React.lazy(() => import("@/components/SovereignEngineShowcase"));
const SovereignProofViewports = React.lazy(() => import("@/components/SovereignProofViewports"));
const OurStandardSection = React.lazy(() => import("@/components/OurStandardSection"));
const PhoneSpeedAuditSection = React.lazy(() => import("@/components/PhoneSpeedAuditSection"));
const StudioReleaseCertificate = React.lazy(() => import("@/components/StudioReleaseCertificate"));
const EliteTestimonialsSection = React.lazy(() => import("@/components/EliteTestimonialsSection"));

const HERO_OUTCOME_STRIP = [
  {
    metric: "42s Quote Speed",
    detail: "Automated 2 AM spec & quote replies",
    org: "Industrial Precision Forge, Ludhiana",
  },
  {
    metric: "3.8% No-Shows",
    detail: "Fast booking & 2-hr WhatsApp reminders",
    org: "Multispecialty Dental Practice, Mohali",
  },
  {
    metric: "Rs 3.6L/Yr Saved",
    detail: "Replaced 20 paid seats with custom CRM",
    org: "Career Coaching Institute, Chandigarh",
  },
  {
    metric: "Top 3 Google Maps",
    detail: "38 direct inbound calls in Month 1",
    org: "Retail Showroom, North India",
  },
];

const MICRO_FUNNEL_CARDS = [
  {
    id: "seo_fix",
    title: "SEO Fix",
    price: "Rs 499",
    description: "AI audits your website. A human fixes the top SEO issues and signs off.",
    cta: "Order SEO Fix",
  },
  {
    id: "whatsapp_autoreply",
    title: "WhatsApp Auto-Reply",
    price: "Rs 999",
    description: "Answers customer messages in seconds, with a human behind it. Go-live depends on WhatsApp business approval and we handle the paperwork.",
    cta: "Setup WhatsApp Reply",
  },
  {
    id: "full_visibility_fix",
    title: "Full Visibility Fix",
    price: "Rs 1,500",
    description: "SEO, AEO and GEO audit plus fixes, so people and AI assistants can find you.",
    cta: "Get Full Visibility",
    highlighted: true,
  },
];

export default function Home() {
  const [bannerDismissed, setBannerDismissed] = useState(false);

  return (
    <div className="min-h-screen bg-[#04060A] text-white selection:bg-emerald-500 selection:text-black">
      <SeoHead
        path="/"
        title="SAGEDO (SAGE DO) | AI Business Systems, SEO & CRMs"
        description="SAGEDO builds websites, Google visibility, WhatsApp bots, and zero-seat CRMs for Indian businesses. Start from Rs 499."
      />

      {/* (a) Dismissible Pencil Banner with Reserved Height to prevent CLS */}
      <div className="pt-16 bg-[#030303]">
        <div className="min-h-[44px] border-b border-amber-500/25 bg-gradient-to-r from-amber-500/15 via-red-500/10 to-amber-500/15">
          {!bannerDismissed && (
            <div className="max-w-7xl mx-auto px-4 min-h-[44px] flex items-center justify-between gap-3 text-xs sm:text-sm">
              <div className="w-6 hidden sm:block shrink-0" aria-hidden="true" />
              <div className="flex flex-wrap items-center justify-center gap-2 py-2 text-center font-medium text-neutral-100">
                <span>AI finds it. A human fixes it. SEO fix from Rs 499.</span>
                <Link href="/orders?package=seo_fix" className="text-amber-300 hover:text-amber-200 underline font-bold inline-flex items-center gap-1">
                  <span>Start now</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <button
                type="button"
                onClick={() => setBannerDismissed(true)}
                aria-label="Dismiss announcement"
                className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* (b) HERO HOOK & PLAIN-ENGLISH PERSONA TOGGLE */}
      <SovereignHero />

      {/* (c) PROOF STRIP UNDER HERO FROM ANONYMISED OUTCOME CARDS */}
      <section aria-label="Anonymised client outcomes" className="below-fold-opt bg-[#06090F] border-t border-b border-white/[0.08] py-8 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {HERO_OUTCOME_STRIP.map((item) => (
            <div
              key={item.org}
              className="p-4 rounded-2xl bg-[#0B1018] border border-white/[0.08] flex flex-col justify-between gap-2"
            >
              <div>
                <p className="text-lg font-black text-emerald-400 font-mono">{item.metric}</p>
                <p className="text-xs sm:text-sm text-neutral-200 mt-1">{item.detail}</p>
              </div>
              <p className="text-[11px] font-mono text-neutral-400">{item.org}</p>
            </div>
          ))}
        </div>
      </section>

      {/* (d) THREE MICRO FUNNEL CARDS + TRUST ROW */}
      <section id="quick-start-offers" className="below-fold-opt py-16 sm:py-24 px-4 sm:px-6 bg-[#04060A] border-b border-white/[0.08]">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-amber-400 mb-3">
              Start Small. See Results Fast.
            </p>
            <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight">
              Three quick fixes to help buyers find and message you.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {MICRO_FUNNEL_CARDS.map((card) => (
              <div
                key={card.id}
                data-testid={`funnel-card-${card.id}`}
                className={`p-7 rounded-3xl flex flex-col justify-between transition-all ${
                  card.highlighted
                    ? "bg-gradient-to-b from-amber-500/[0.1] via-[#0B0F17] to-[#0B0F17] border-2 border-amber-500/60 shadow-[0_0_45px_-15px_rgba(245,158,11,0.3)]"
                    : "bg-[#0B0F17] border border-white/10 hover:border-white/25"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="text-xl font-bold text-white">{card.title}</h3>
                    {card.highlighted && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-black text-[10px] font-mono font-bold uppercase">
                        Popular
                      </span>
                    )}
                  </div>
                  <p className="text-3xl sm:text-4xl font-black text-white font-mono mb-4">{card.price}</p>
                  <p className="text-sm text-neutral-300 leading-relaxed mb-4">{card.description}</p>
                  <AvailabilityBadge bucket="short" compact className="mb-5" />
                </div>

                <Link href={`/orders?package=${card.id}`}>
                  <div className={`w-full h-12 rounded-xl text-xs font-bold font-mono tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer transition-all ${
                    card.highlighted
                      ? "bg-amber-500 hover:bg-amber-400 text-black"
                      : "bg-white/10 hover:bg-white/20 text-white border border-white/15"
                  }`}>
                    <span>{card.cta}</span>
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </Link>
              </div>
            ))}
          </div>

          {/* Trust Row + Refund Policy link */}
          <div className="mt-8 p-4 rounded-2xl bg-[#0B0F17] border border-white/10 flex flex-col sm:flex-row items-center justify-center gap-3 text-center text-xs sm:text-sm text-neutral-300">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Secure payment by Razorpay. GST invoice. Human-verified by the SAGEDO team.</span>
            </div>
            <Link href="/refund-policy" className="text-emerald-400 hover:text-emerald-300 underline font-semibold inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>View Refund Policy</span>
            </Link>
          </div>
        </div>
      </section>

      {/* (e) REMAINING HOMEPAGE SECTIONS (Enterprise Rs 45,000+ tiers live on /services only) */}
      <LazyBelowFold minHeight={720}>
        <SovereignEngineShowcase />
      </LazyBelowFold>

      <LazyBelowFold minHeight={640}>
        <SovereignProofViewports />
      </LazyBelowFold>

      <LazyBelowFold minHeight={520}>
        <OurStandardSection />
      </LazyBelowFold>

      <LazyBelowFold minHeight={620}>
        <PhoneSpeedAuditSection />
      </LazyBelowFold>

      <LazyBelowFold minHeight={680}>
        <StudioReleaseCertificate />
      </LazyBelowFold>

      <LazyBelowFold minHeight={520}>
        <EliteTestimonialsSection />
      </LazyBelowFold>

    </div>
  );
}

import React, { useState } from "react";
import { Link } from "wouter";
import { ArrowRight, Phone, Sparkles, CheckCircle2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

type PersonaKey = "default" | "factory" | "retail" | "startup" | "clinic";

const PERSONA_CONFIG: Record<PersonaKey, { sub: string }> = {
  default: {
    sub: "We build and run the digital solutions your business grows on, from getting found to getting paid."
  },
  factory: {
    sub: "Instant product quote forms and automatic WhatsApp replies for factories and wholesalers. Buyers get clear answers day or night."
  },
  retail: {
    sub: "Fast online catalogs, price lists, and WhatsApp order capture that turn evening chats into confirmed morning sales."
  },
  startup: {
    sub: "Fast websites, customer dashboards, and simple lead tracking built so you own your system without monthly per-staff fees."
  },
  clinic: {
    sub: "Fast mobile patient booking pages with automatic WhatsApp reminders so missed appointments drop sharply."
  }
};

export default function SovereignHero() {
  const [activePersona, setActivePersona] = useState<PersonaKey>("default");
  const [showAtmosphere, setShowAtmosphere] = useState(false);

  React.useEffect(() => {
    const id = window.setTimeout(() => setShowAtmosphere(true), 250);
    return () => window.clearTimeout(id);
  }, []);

  const { sub } = PERSONA_CONFIG[activePersona];

  return (
    <section className="relative min-h-[84vh] flex flex-col justify-between overflow-hidden bg-[#030303] text-white pt-10 pb-12 px-4 font-sans">
      
      {/* Background radial glow */}
      <div 
        className="absolute inset-0 pointer-events-none" 
        style={{ background: 'radial-gradient(ellipse 70% 60% at 50% 40%, #150606 0%, #030303 75%)' }} 
      />

      {/* Decorative watermark logo & HUD rings deferred 250ms so <h1> paints LCP cleanly */}
      {showAtmosphere && (
        <>
          <picture className="contents">
            <source media="(max-width: 767px)" srcSet="/sagedo_logo_mobile.webp" type="image/webp" />
            <source srcSet="/sagedo_logo_final_circle.webp" type="image/webp" />
            <img
              src="/sagedo_logo_final_circle.png"
              alt=""
              aria-hidden="true"
              className="hero-logo-bg"
              // @ts-ignore
              fetchpriority="low"
              loading="lazy"
              decoding="async"
              width="600"
              height="600"
            />
          </picture>

          <div className="absolute inset-0 flex items-center justify-center pointer-events-none" style={{ zIndex: 2 }}>
            <div className="hero-ring hero-ring-outer" />
            <div className="hero-ring hero-ring-target" />
            <div className="hero-ring hero-ring-data" />
          </div>
        </>
      )}

      {/* Corner Brackets */}
      <div className="hero-corner" style={{ top: 25, left: 25, borderWidth: '2px 0 0 2px' }} />
      <div className="hero-corner" style={{ top: 25, right: 25, borderWidth: '2px 2px 0 0' }} />
      <div className="hero-corner" style={{ bottom: 25, left: 25, borderWidth: '0 0 2px 2px' }} />
      <div className="hero-corner" style={{ bottom: 25, right: 25, borderWidth: '0 2px 2px 0' }} />

      {/* Main Foreground Container */}
      <div className="relative z-10 max-w-5xl mx-auto text-center flex flex-col items-center my-auto">
        
        {/* Eyebrow */}
        <p className="mb-4 inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-red-500/10 border border-red-500/30 text-[11px] sm:text-xs font-mono font-bold tracking-[0.2em] uppercase text-red-400">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>AI-POWERED HUMAN INTELLIGENCE TEAM</span>
        </p>

        {/* Main Hero Headline */}
        <h1
          className="font-black uppercase leading-tight"
          style={{
            fontFamily: "'Orbitron', 'Orbitron Fallback', sans-serif",
            fontSize: 'clamp(2.25rem, 6.2vw, 5.75rem)',
            letterSpacing: '0.04em',
            lineHeight: 1.02,
            background: 'linear-gradient(180deg, #fff 15%, #d4d4d8 65%, #8a8a93 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          <span>
            Speed of{' '}
            <span style={{ color: '#ef4444', WebkitTextFillColor: '#ef4444', textShadow: '0 0 40px #ef4444' }}>
              AI
            </span>
            .
          </span>{' '}
          <span className="block sm:inline">Precision of Humans.</span>
        </h1>

        {/* Animated Loading Bar Separator */}
        <div className="hero-sep" />

        {/* Plain-English Value Proposition Subline */}
        <p
          key={sub}
          className={`mt-4 text-sm sm:text-lg text-neutral-200 max-w-2xl leading-relaxed font-light ${
            activePersona === "default" ? "" : "animate-in fade-in duration-300"
          }`}
        >
          {sub}
        </p>

        {/* Plain-English Persona Toggle */}
        <div className="mt-6 flex flex-col items-center">
          <p className="text-[11px] uppercase font-mono tracking-widest text-neutral-400 mb-2.5">
            See how this works for your business:
          </p>
          <div className="flex items-center gap-2 flex-wrap justify-center max-w-2xl">
            {[
              { key: "factory", label: "Factory & Wholesale" },
              { key: "retail", label: "Shop & Retail" },
              { key: "startup", label: "Startup & Online Store" },
              { key: "clinic", label: "Clinic & Practice" }
            ].map((persona) => (
              <button
                key={persona.key}
                type="button"
                onClick={() => setActivePersona(activePersona === persona.key ? "default" : (persona.key as PersonaKey))}
                className={`px-3.5 py-1.5 rounded-full border text-xs font-mono font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activePersona === persona.key
                    ? "bg-amber-500 text-black border-amber-500 shadow-lg shadow-amber-500/25"
                    : "bg-white/5 hover:bg-white/10 border-white/10 text-neutral-300"
                }`}
              >
                {persona.label}
              </button>
            ))}
          </div>
        </div>

        {/* Primary & Secondary Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 mt-8">
          <Link href="/orders?package=seo_fix">
            <div
              data-testid="hero-primary-cta"
              className={buttonVariants({ size: "lg", className: "h-12 sm:h-13 px-6 sm:px-8 text-sm sm:text-base font-bold rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white shadow-lg shadow-red-600/30 transition-all hover:scale-[1.02] cursor-pointer flex items-center justify-center" })}
            >
              <span>Fix my website SEO, from Rs 499</span>
              <ArrowRight className="ml-2 h-4 w-4 shrink-0" />
            </div>
          </Link>

          <Link href="/book-call">
            <div
              data-testid="hero-secondary-cta"
              className={buttonVariants({ variant: "outline", size: "lg", className: "h-12 sm:h-13 px-6 sm:px-7 text-sm sm:text-base font-bold rounded-xl border-white/25 hover:border-white/50 hover:bg-white/10 text-white transition-all cursor-pointer flex items-center justify-center" })}
            >
              <Phone className="mr-2 h-4 w-4 shrink-0" />
              <span>Talk to our team</span>
            </div>
          </Link>
        </div>

      </div>

      {/* Subtle Trust Markers */}
      <div className="relative z-10 pt-8 border-t border-white/[0.06] max-w-4xl mx-auto w-full flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-neutral-400 text-center sm:text-left">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>150+ Indian Systems Shipped</span>
        </div>
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Human-Verified Quality Control</span>
        </div>
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>100% Ownership Guarantee</span>
        </div>
      </div>

    </section>
  );
}

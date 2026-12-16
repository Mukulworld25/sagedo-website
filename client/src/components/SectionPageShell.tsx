import React from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "wouter";
import { ArrowRight, CheckCircle2, Clock, Handshake, ShieldCheck, ChevronDown } from "lucide-react";
import { getPricingPackage, ALL_PACKAGES, type PricingPackage } from "@/config/pricing";
import { allServices, type ServiceDetail } from "@/data/serviceData";

export interface FAQItem {
  question: string;
  answer: string;
}

export interface CatalogItemCardSpec {
  id: string;
  titleOverride?: string;
  descriptionOverride?: React.ReactNode;
  priceOverride?: string;
  slaOverride?: string;
  hrefOverride?: string;
  ctaLabel?: string;
  badgeText?: string;
  featuresOverride?: string[];
}

interface ResolvedCatalogCard {
  id: string;
  title: string;
  description: React.ReactNode;
  price: string;
  sla: string;
  href: string;
  ctaLabel: string;
  badgeText?: string;
  features: string[];
}

export function resolveCatalogCard(spec: CatalogItemCardSpec): ResolvedCatalogCard {
  const pkg: PricingPackage | undefined =
    getPricingPackage(spec.id) || ALL_PACKAGES.find((p) => p.id === spec.id);
  const svc: ServiceDetail | undefined = allServices.find((s) => s.id === spec.id);

  const title = spec.titleOverride || pkg?.name || svc?.name || spec.id;
  const description =
    spec.descriptionOverride ||
    pkg?.tagline ||
    svc?.description ||
    "Built and human-verified by SAGEDO.";
  const price =
    spec.priceOverride ||
    pkg?.displayPrice ||
    (svc?.price ? `₹${svc.price.toLocaleString("en-IN")}` : svc?.priceRange || "Custom Quote");
  const sla =
    spec.slaOverride || pkg?.deliverySLA || svc?.deliveryTime || "Human-verified delivery";
  const href =
    spec.hrefOverride ||
    (pkg ? `/orders?package=${encodeURIComponent(pkg.id)}` : `/orders?service=${encodeURIComponent(title)}`);
  const features =
    spec.featuresOverride ||
    pkg?.features?.slice(0, 4) ||
    svc?.standardFeatures?.slice(0, 4) ||
    [];

  return {
    id: spec.id,
    title,
    description,
    price,
    sla,
    href,
    ctaLabel: spec.ctaLabel || "Select Plan",
    badgeText: spec.badgeText || (pkg?.isPopular ? "Popular" : undefined),
    features,
  };
}

interface SectionPageShellProps {
  path: string;
  title: string;
  description: string;
  eyebrow: string;
  heroHeading: React.ReactNode;
  heroSubline: React.ReactNode;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
  servicesHeading: string;
  servicesSubheading?: React.ReactNode;
  items: CatalogItemCardSpec[];
  extraSections?: React.ReactNode;
  faqs: FAQItem[];
  hidePhysicalBlock?: boolean;
}

export function SectionPageShell({
  path,
  title,
  description,
  eyebrow,
  heroHeading,
  heroSubline,
  primaryCtaLabel,
  primaryCtaHref,
  secondaryCtaLabel = "Talk to our team",
  secondaryCtaHref = "/book-call",
  servicesHeading,
  servicesSubheading,
  items,
  extraSections,
  faqs,
  hidePhysicalBlock = false,
}: SectionPageShellProps) {
  const canonicalUrl = `https://sagedo.in${path}`;
  const cards = items.map(resolveCatalogCard);

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  return (
    <div className="min-h-screen bg-[#04060A] text-white pt-20 pb-20">
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:site_name" content="SAGEDO" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="https://sagedo.in/sagedo_logo_pro_clean.png" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        <meta name="twitter:image" content="https://sagedo.in/sagedo_logo_pro_clean.png" />
        <script type="application/ld+json">{JSON.stringify(faqJsonLd)}</script>
      </Helmet>

      {/* Hero Section */}
      <section className="px-4 sm:px-6 pt-8 pb-12 sm:pb-16 border-b border-white/[0.08] bg-gradient-to-b from-[#090D15] to-[#04060A]">
        <div className="max-w-6xl mx-auto">
          <p className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs font-mono uppercase tracking-[0.18em] mb-4">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>{eyebrow}</span>
          </p>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white max-w-4xl leading-tight">
            {heroHeading}
          </h1>

          <p className="mt-4 text-base sm:text-xl text-neutral-300 max-w-3xl leading-relaxed font-light">
            {heroSubline}
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <Link href={primaryCtaHref}>
              <div className="h-12 px-6 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all">
                <span>{primaryCtaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </Link>
            <Link href={secondaryCtaHref}>
              <div className="h-12 px-6 rounded-xl border border-white/20 hover:bg-white/10 text-white font-semibold text-sm flex items-center justify-center cursor-pointer transition-all">
                {secondaryCtaLabel}
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Services Grid built from canonical pricing + serviceData */}
      {cards.length > 0 && (
        <section className="px-4 sm:px-6 py-14 sm:py-20 border-b border-white/[0.08]">
          <div className="max-w-6xl mx-auto">
            <div className="max-w-3xl mb-10">
              <h2 className="text-2xl sm:text-4xl font-black text-white">{servicesHeading}</h2>
              {servicesSubheading && (
                <p className="mt-2 text-sm sm:text-base text-neutral-400 leading-relaxed">
                  {servicesSubheading}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
              {cards.map((card) => (
                <div
                  key={card.id}
                  data-testid={`section-service-card-${card.id}`}
                  className="p-6 rounded-2xl bg-[#0B0F17] border border-white/10 hover:border-white/25 transition-all flex flex-col justify-between gap-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="text-lg font-bold text-white leading-snug">{card.title}</h3>
                      {card.badgeText && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-mono font-bold uppercase shrink-0">
                          {card.badgeText}
                        </span>
                      )}
                    </div>

                    <p className="text-2xl font-black text-emerald-400 font-mono mb-2">{card.price}</p>

                    <p className="text-xs text-neutral-400 flex items-center gap-1.5 mb-3">
                      <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>{card.sla}</span>
                    </p>

                    <p className="text-sm text-neutral-300 leading-relaxed mb-4">{card.description}</p>

                    {card.features.length > 0 && (
                      <ul className="space-y-1.5 text-xs text-neutral-300">
                        {card.features.map((feat, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <Link href={card.href}>
                    <div className="w-full h-11 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold font-mono uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors">
                      <span>{card.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Specialized Interactive Tools or Showcase Modules */}
      {extraSections}

      {/* "Need something physical?" Block linking to /partners */}
      {!hidePhysicalBlock && (
        <section className="px-4 sm:px-6 py-12 border-b border-white/[0.08] bg-[#060910]">
          <div className="max-w-6xl mx-auto p-7 sm:p-9 rounded-3xl bg-gradient-to-r from-amber-500/[0.08] via-[#0B0F17] to-[#0B0F17] border border-amber-500/25 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-amber-300">
                <Handshake className="w-4 h-4 shrink-0" />
                <span>Beyond Software</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">Need something physical?</h2>
              <p className="text-sm text-neutral-300 leading-relaxed">
                We deliver your digital systems ourselves and connect you to SAGEDO-verified partners for offices, furniture, signage and printing, equipment, CA, legal and paperwork, insurance, and business loans.
              </p>
            </div>
            <Link href="/partners">
              <div className="h-12 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors shrink-0">
                <span>View Vetted Partners</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </Link>
          </div>
        </section>
      )}

      {/* Built-for Industry Verticals Strip (links cleanly without crowding top nav) */}
      <section className="px-4 sm:px-6 py-8 border-b border-white/[0.08] bg-[#04060A]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs font-mono uppercase tracking-wider text-neutral-400 shrink-0">
            See setups by industry:
          </span>
          <div className="flex flex-wrap gap-2">
            {[
              { href: "/industries/coaching-institutes", label: "Coaching Institutes" },
              { href: "/industries/clinics", label: "Clinics & Healthcare" },
              { href: "/industries/advisory-firms", label: "Advisory & CA Firms" },
              { href: "/industries/boutiques-retail", label: "Shops & Boutiques" },
              { href: "/industries/manufacturers-wholesalers", label: "Factories & Wholesalers" },
            ].map((v) => (
              <Link key={v.href} href={v.href}>
                <span className="inline-block px-3 py-1 rounded-full bg-white/[0.04] hover:bg-white/10 border border-white/10 text-xs text-neutral-200 transition-colors cursor-pointer">
                  {v.label}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Short FAQ Section */}
      {faqs.length > 0 && (
        <section className="px-4 sm:px-6 py-14 sm:py-20">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-black text-white mb-6">Common Questions</h2>
            <div className="space-y-3">
              {faqs.map((faq, idx) => (
                <details
                  key={idx}
                  open={idx === 0}
                  className="group rounded-2xl bg-[#0B0F17] border border-white/10 p-5"
                >
                  <summary className="flex items-center justify-between gap-3 cursor-pointer list-none font-bold text-sm sm:text-base text-white">
                    <span>{faq.question}</span>
                    <ChevronDown className="w-4 h-4 text-neutral-400 group-open:rotate-180 transition-transform shrink-0" />
                  </summary>
                  <p className="mt-3 text-sm text-neutral-300 leading-relaxed">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

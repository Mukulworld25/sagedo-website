import React from "react";
import { Link, useRoute } from "wouter";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, HelpCircle, MapPin, ShieldCheck } from "lucide-react";
import { SeoHead } from "@/components/SeoHead";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { getPackageById } from "@/config/pricing";
import { CONTACT } from "@shared/contact";
import verticalsJson from "@shared/verticals.json";

export interface VerticalSpec {
  slug: string;
  path: string;
  name: string;
  title: string;
  description: string;
  badge: string;
  heroHeading: string;
  heroSubline: string;
  whoItIsFor: string;
  whatSagedoSetsUp: string[];
  processSteps: Array<{ title: string; detail: string }>;
  timeline: string;
  packageIds: string[];
  faqs: Array<{ question: string; answer: string }>;
  ctaLabel: string;
  ctaHref: string;
}

export const VERTICALS: VerticalSpec[] = verticalsJson as VerticalSpec[];

export default function VerticalPage(props: { slug?: string; params?: { slug?: string } } = {}) {
  const [, params] = useRoute("/industries/:slug");
  const resolvedSlug = props.slug || props.params?.slug || params?.slug || "";
  const vertical = VERTICALS.find((v) => v.slug === resolvedSlug);

  if (!vertical) {
    return (
      <div className="min-h-screen bg-[#04060A] text-white flex flex-col items-center justify-center px-4 py-20 text-center">
        <SeoHead
          path="/industries"
          title="Industry Solutions | SAGEDO"
          description="Explore digital, visibility, and automation setups tailored for coaching institutes, clinics, advisory firms, shops, and factories."
          noindex
        />
        <h1 className="text-3xl font-black mb-3">Industry guide not found</h1>
        <p className="text-neutral-400 text-sm mb-6">
          Browse our main service catalog or pick one of our active industry tracks below.
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          {VERTICALS.map((v) => (
            <Link key={v.slug} href={v.path}>
              <Button variant="outline" className="border-white/20 text-white">
                {v.name}
              </Button>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  const resolvedPackages = vertical.packageIds
    .map((id) => getPackageById(id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: vertical.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://sagedo.in/",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Services",
        item: "https://sagedo.in/services",
      },
      {
        "@type": "ListItem",
        position: 3,
        name: vertical.name,
        item: `https://sagedo.in${vertical.path}`,
      },
    ],
  };

  return (
    <div className="min-h-screen bg-[#04060A] text-white pt-24 pb-20 px-4 sm:px-6">
      <SeoHead
        path={vertical.path}
        title={vertical.title}
        description={vertical.description}
        jsonLd={[faqSchema, breadcrumbSchema]}
      />

      <div className="max-w-5xl mx-auto space-y-12">
        {/* Back link + Badge */}
        <div className="space-y-4">
          <Link href="/services">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-neutral-400 hover:text-white cursor-pointer">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Services &amp; Pricing
            </span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/15 border border-red-500/30 text-red-300 text-xs font-mono uppercase tracking-wider">
              <MapPin className="w-3.5 h-3.5" />
              {vertical.badge}
            </span>
            <span className="text-xs text-neutral-400">
              Built remotely from {CONTACT.address} for India
            </span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-[1.15]">
            {vertical.heroHeading}
          </h1>
          <p className="text-base sm:text-lg text-neutral-300 max-w-3xl leading-relaxed">
            {vertical.heroSubline}
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link href={vertical.ctaHref}>
              <Button className="h-11 px-6 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl">
                <span>{vertical.ctaLabel}</span>
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
            <a href={CONTACT.whatsappUrl} target="_blank" rel="noopener noreferrer">
              <Button variant="outline" className="h-11 px-6 border-white/20 text-white rounded-xl">
                WhatsApp {CONTACT.phone}
              </Button>
            </a>
          </div>
        </div>

        {/* Who it is for + What SAGEDO sets up */}
        <section className="grid md:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-[#0B0F17] border border-white/10 space-y-3">
            <h2 className="text-xl font-extrabold text-white">Who this is built for</h2>
            <p className="text-sm text-neutral-300 leading-relaxed">{vertical.whoItIsFor}</p>
            <p className="text-xs text-neutral-400">
              We operate out of SCO-38, Mohali City Centre, Aerocity, Mohali, Punjab 140306, working remotely across India with clear scope and zero invented results.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#0B0F17] border border-white/10 space-y-3">
            <h2 className="text-xl font-extrabold text-white">What SAGEDO sets up</h2>
            <ul className="space-y-2.5 text-sm text-neutral-300">
              {vertical.whatSagedoSetsUp.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Process & Timeline */}
        <section className="space-y-5">
          <h2 className="text-2xl sm:text-3xl font-black text-white">How the process works</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {vertical.processSteps.map((step) => (
              <div key={step.title} className="p-5 rounded-2xl bg-[#0A0E16] border border-white/10 space-y-1.5">
                <h3 className="text-base font-bold text-white">{step.title}</h3>
                <p className="text-sm text-neutral-300 leading-relaxed">{step.detail}</p>
              </div>
            ))}
          </div>
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3 text-sm text-neutral-200">
            <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white">Published timelines: </strong>
              <span>{vertical.timeline}</span>
            </div>
          </div>
        </section>

        {/* Honest Published Pricing (directly from shared/pricing.ts) */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white">Published INR pricing for this track</h2>
              <p className="text-sm text-neutral-400 mt-1">
                Every rate matches our public catalog with GST invoice and secure Razorpay checkout.
              </p>
            </div>
            <Link href="/refund-policy">
              <span className="text-xs text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer">
                <ShieldCheck className="w-3.5 h-3.5" />
                View Refund Policy
              </span>
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            {resolvedPackages.map((pkg) => (
              <div
                key={pkg.id}
                className="p-5 rounded-2xl bg-[#0B0F17] border border-white/10 flex flex-col justify-between gap-4"
              >
                <div>
                  <h3 className="text-lg font-bold text-white">{pkg.name}</h3>
                  <p className="text-2xl font-black text-amber-400 font-mono mt-1">{pkg.displayPrice}</p>
                  <p className="text-xs text-neutral-400 mt-1">{pkg.deliverySLA}</p>
                  <p className="text-xs text-neutral-300 mt-2.5 leading-relaxed">{pkg.tagline}</p>
                </div>
                <Link href={`/orders?package=${encodeURIComponent(pkg.id)}`}>
                  <Button variant="outline" className="w-full h-10 border-white/20 hover:bg-white/10 text-white text-xs font-bold">
                    Order {pkg.displayPrice} Plan
                    <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                  </Button>
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* Short FAQ with plain answers */}
        <section className="space-y-4">
          <h2 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
            <HelpCircle className="w-6 h-6 text-red-400" />
            <span>Common Questions</span>
          </h2>
          <Accordion type="single" collapsible className="space-y-2.5">
            {vertical.faqs.map((faq, idx) => (
              <AccordionItem
                key={faq.question}
                value={`faq-${idx}`}
                className="border border-white/10 rounded-xl px-5 bg-[#0B0F17]"
              >
                <AccordionTrigger className="text-left text-sm sm:text-base font-bold text-white">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-sm text-neutral-300 leading-relaxed pt-1 pb-4">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        {/* Cross-links to other verticals */}
        <section className="pt-4 border-t border-white/10">
          <p className="text-xs font-mono uppercase tracking-wider text-neutral-400 mb-3">
            Explore Other Industry Setups
          </p>
          <div className="flex flex-wrap gap-2">
            {VERTICALS.map((v) => (
              <Link key={v.slug} href={v.path}>
                <span
                  className={`inline-block px-3 py-1.5 rounded-full text-xs border transition-colors cursor-pointer ${
                    v.slug === vertical.slug
                      ? "bg-red-600/20 border-red-500/40 text-red-200 font-bold"
                      : "bg-white/[0.04] border-white/10 text-neutral-300 hover:bg-white/10"
                  }`}
                >
                  {v.name}
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

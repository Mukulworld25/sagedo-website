import React from "react";
import { SectionPageShell } from "@/components/SectionPageShell";
import LazyBelowFold from "@/components/LazyBelowFold";
import { Term } from "@/components/Term";

const PhoneSpeedAuditSection = React.lazy(() => import("@/components/PhoneSpeedAuditSection"));

export default function GetFound() {
  return (
    <SectionPageShell
      path="/get-found"
      title="Get Found on Google, Maps and AI Assistants | SAGEDO"
      description="Get found by nearby buyers and AI assistants with Rs 499 SEO fixes, Google Business setup, Full Visibility Fix, fast websites, and local SEO."
      eyebrow="Visibility and Search"
      heroHeading="Make it easy for buyers and AI tools to find your business."
      heroSubline={
        <>
          When someone searches nearby on Google Maps or asks ChatGPT and Gemini who to trust, your website and profile should show up clearly with accurate details. We handle SEO, <Term term="AEO" />, <Term term="GEO" />, websites, apps, logos, and launch visuals with human verification.
        </>
      }
      primaryCtaLabel="Fix my SEO, from Rs 499"
      primaryCtaHref="/orders?package=seo_fix"
      servicesHeading="Everything You Need to Be Discovered"
      servicesSubheading={
        <>
          Pick a fast standalone fix starting at Rs 499 or combine a fast website, Google Business Profile, and <Term term="GEO" /> optimization.
        </>
      }
      items={[
        {
          id: "seo_fix",
          ctaLabel: "Order SEO Fix (Rs 499)",
        },
        {
          id: "full_visibility_fix",
          ctaLabel: "Order Full Visibility (Rs 1,500)",
        },
        {
          id: "b10",
          ctaLabel: "Setup Google Business Profile",
        },
        {
          id: "b03",
          titleOverride: "Google Profile + SEO, AEO and GEO Pack",
          ctaLabel: "Get Local Search Pack",
        },
        {
          id: "b02",
          titleOverride: "Fast Website Design and Build",
          ctaLabel: "Order Website Build",
        },
        {
          id: "b19",
          ctaLabel: "Discuss Mobile App",
        },
        {
          id: "b01",
          ctaLabel: "Order Logo Design",
        },
        {
          id: "banners_posters",
          titleOverride: "Banners, Posters and Launch Kits",
          priceOverride: "From Rs 2,999",
          slaOverride: "3 to 5 days · Brand-matched print and social files",
          descriptionOverride:
            "Print-ready shop banners, event posters, and matching digital launch graphics prepared directly alongside your logo kit.",
          hrefOverride: "/book-call?service=Banners%20and%20Posters",
          ctaLabel: "Book Design Brief",
          featuresOverride: [
            "Print-ready CMYK banners and standees",
            "WhatsApp and Instagram announcement posters",
            "Editable vector files you own forever",
          ],
        },
      ]}
      extraSections={
        <LazyBelowFold minHeight={620}>
          <PhoneSpeedAuditSection />
        </LazyBelowFold>
      }
      faqs={[
        {
          question: "What is included in the Rs 499 SEO Fix?",
          answer:
            "Our AI scanner checks your site for missing titles, slow blocks, broken links, and missing search markup, then a human specialist from SAGEDO fixes the top priority issues and sends you a signed summary report within 48 hours.",
        },
        {
          question: "How is Full Visibility Fix (Rs 1,500) different from basic SEO?",
          answer:
            "Basic SEO helps you appear on Google Search. Full Visibility Fix covers SEO plus AEO (Answer Engine Optimization) and GEO (Generative Engine Optimization) so direct-answer boxes and AI tools like ChatGPT and Gemini can understand and cite your business accurately.",
        },
        {
          question: "Do I keep full ownership of my website, logo, and domain?",
          answer:
            "Yes. Every website, logo vector, and profile stays registered under your own account with full code and design files handed over to you.",
        },
      ]}
    />
  );
}

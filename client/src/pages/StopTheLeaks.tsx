import React from "react";
import { SectionPageShell } from "@/components/SectionPageShell";
import { RevenueLeakageCalculator } from "@/components/RevenueLeakageCalculator";
import { AIReadinessWidget } from "@/pages/AIReadinessCheck";
import { Term } from "@/components/Term";

export default function StopTheLeaks() {
  return (
    <SectionPageShell
      path="/stop-the-leaks"
      title="Stop the Leaks: Revenue Leakage Audit, Analytics and AI Readiness | SAGEDO"
      description="Find out where your business is losing inquiries, staff time, and margin. Interactive Revenue Leakage Calculator, AI Readiness Assessment, visibility audits, and real-time analytics dashboards."
      eyebrow="Leaks and Diagnostics"
      heroHeading="Find out where leads, speed, and margin are leaking every week."
      heroSubline={
        <>
          Slow replies, unmonitored ads, manual spreadsheets, and invisible listings silently cost businesses customers every month. Measure your exact loss below, check your AI readiness, or book an <Term term="AEO" />, <Term term="GEO" />, and <Term term="CRM" /> workflow audit.
        </>
      }
      primaryCtaLabel="Fix Top Leaks from Rs 499"
      primaryCtaHref="/orders?package=seo_fix"
      servicesHeading="Audits, Analytics and Leak Prevention"
      servicesSubheading="Diagnose bottlenecks fast, see exact numbers on one dashboard, and lock down weak links."
      items={[
        {
          id: "ai_workflow_audit",
          ctaLabel: "Order Workflow Audit",
        },
        {
          id: "b18",
          titleOverride: "Google and AI Visibility Audit",
          ctaLabel: "Order Visibility Audit",
        },
        {
          id: "b15",
          titleOverride: "Live Revenue and Lead Analytics",
          ctaLabel: "Build Analytics Dashboard",
        },
        {
          id: "ai_cybersecurity",
          ctaLabel: "Harden Business Security",
        },
        {
          id: "consult_1",
          ctaLabel: "Book Growth Audit Call",
        },
        {
          id: "full_visibility_fix",
          ctaLabel: "Fix SEO + AEO + GEO",
        },
      ]}
      extraSections={
        <>
          <RevenueLeakageCalculator />
          <section className="py-16 px-4 sm:px-6 bg-[#06090F] border-t border-b border-white/[0.08]">
            <AIReadinessWidget />
          </section>
        </>
      }
      faqs={[
        {
          question: "How accurate is the Revenue Leakage Calculator?",
          answer:
            "It gives a transparent estimate based on your monthly inquiry count, average deal size, and current response time using standard buyer drop-off benchmarks across Indian SMB inquiries.",
        },
        {
          question: "What does the AI Workflow Consulting and Audit cover?",
          answer:
            "We review how inquiries enter your business, how quotes and invoices move, where staff do manual copy-pasting, and deliver a clear prioritized fix roadmap plus live implementation estimates.",
        },
        {
          question: "Can SAGEDO build a custom analytics dashboard without monthly subscription fees?",
          answer:
            "Yes. Our Analytics Dashboard connects your website inquiries, WhatsApp responses, and order revenue into one clear screen you control.",
        },
      ]}
    />
  );
}

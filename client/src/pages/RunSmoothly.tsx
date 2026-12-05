import React from "react";
import { SectionPageShell } from "@/components/SectionPageShell";
import SovereignEngineShowcase from "@/components/SovereignEngineShowcase";
import { TCOAsymmetryTable } from "@/components/TCOAsymmetryTable";
import { Term } from "@/components/Term";

export default function RunSmoothly() {
  return (
    <SectionPageShell
      path="/run-smoothly"
      title="Run Smoothly with Zero-Seat CRM, Automations and AI Agents | SAGEDO"
      description="Own your CRM and operations software forever with zero per-seat fees. Explore custom CRMs, workflow automation, AI agents, order tracking, and our Sovereign Engine architecture."
      eyebrow="Operations and CRM"
      heroHeading="Software built for how your team actually works, with zero monthly per-seat tax."
      heroSubline={
        <>
          Stop paying expensive monthly fees for every employee login. We build <Term term="Sovereign" /> <Term term="CRM" /> platforms with <Term term="zero-seat" /> billing, automated follow-ups, <Term term="LLM" /> and <Term term="RAG" /> agents, and clear order tracking that you own outright.
        </>
      }
      primaryCtaLabel="Compare CRM Total Cost"
      primaryCtaHref="/book-call?service=Custom%20Zero-Seat%20CRM"
      servicesHeading="Operational Systems You Own Forever"
      servicesSubheading="One-time build investment for unlimited staff logins, clean order tracking, and reliable daily workflows."
      items={[
        {
          id: "b05",
          titleOverride: "Zero-Seat Custom CRM",
          ctaLabel: "Order Custom CRM",
        },
        {
          id: "b14",
          titleOverride: "Sales and Workflow Automations",
          ctaLabel: "Automate Workflows",
        },
        {
          id: "ai_agent_dev",
          ctaLabel: "Deploy AI Agents",
        },
        {
          id: "ai_voice_agent",
          ctaLabel: "Deploy Voice Receptionist",
        },
        {
          id: "b16",
          titleOverride: "HR and Team Operations Portal",
          ctaLabel: "Setup HR Portal",
        },
        {
          id: "order_tracking_portal",
          titleOverride: "Live Order and Milestone Tracking",
          priceOverride: "Included in Builds",
          slaOverride: "Real-time customer & staff order portal",
          descriptionOverride:
            "Every project and customer order gets transparent milestone tracking, live updates, file sharing, and downloadable GST invoices inside your dashboard.",
          hrefOverride: "/dashboard",
          ctaLabel: "Open Order Dashboard",
          featuresOverride: [
            "Real-time milestone status notifications",
            "Central file delivery and chat trail",
            "Automatic GST invoice PDF generation",
          ],
        },
      ]}
      extraSections={
        <>
          <SovereignEngineShowcase />
          <TCOAsymmetryTable />
        </>
      }
      faqs={[
        {
          question: "How much can a 10 to 20 person team save compared to Zoho or HubSpot?",
          answer:
            "Conventional SaaS tools charge per user every month plus add-on fees for WhatsApp, storage, and automation. Over 2 to 3 years, teams commonly spend Rs 3 lakh to Rs 12 lakh in recurring rent. With SAGEDO, you pay once for a custom system with unlimited team seats.",
        },
        {
          question: "Do AI agents ever invent prices or customer policies?",
          answer:
            "We pair LLM agents with RAG (Retrieval-Augmented Generation) plus strict deterministic rules in code so quotes, taxes, and discounts come strictly from your approved catalog and margin logic.",
        },
        {
          question: "Can SAGEDO integrate with Tally or our existing billing software?",
          answer:
            "Yes. Our Revenue Engine and Enterprise builds connect cleanly with Tally Prime, GST invoice exports, and WhatsApp webhooks without manual re-entry.",
        },
      ]}
    />
  );
}

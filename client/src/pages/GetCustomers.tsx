import React from "react";
import { SectionPageShell } from "@/components/SectionPageShell";
import { Term } from "@/components/Term";

export default function GetCustomers() {
  return (
    <SectionPageShell
      path="/get-customers"
      title="Get Customers on WhatsApp, Ads and Referrals | SAGEDO"
      description="Turn clicks and phone inquiries into paying customers. WhatsApp Auto-Reply Setup Rs 999, Missed-Call Text-Back, lead generation, ads management, social branding, and referral systems."
      eyebrow="Selling and Conversion"
      heroHeading="Reply in seconds and turn inquiries into paying buyers."
      heroSubline={
        <>
          Most small businesses lose buyers because nobody answered within the first five minutes. We wire WhatsApp auto-replies backed by a real human, missed-call text-back, lead capture into a <Term term="CRM" />, targeted ads, social outreach, and word-of-mouth referrals.
        </>
      }
      primaryCtaLabel="Setup WhatsApp Auto-Reply, Rs 999"
      primaryCtaHref="/orders?package=whatsapp_autoreply"
      servicesHeading="Systems That Turn Inquiries Into Bookings"
      servicesSubheading={
        <>
          Start with a Rs 999 WhatsApp auto-reply setup or launch complete <Term term="RAG" />-grounded chat flows, missed-call capture, paid ads, and referral loops.
        </>
      }
      items={[
        {
          id: "whatsapp_autoreply",
          ctaLabel: "Setup Auto-Reply (Rs 999)",
        },
        {
          id: "missed_call_textback",
          ctaLabel: "Enable Missed-Call Text-Back",
        },
        {
          id: "b04",
          titleOverride: "WhatsApp Automation Bot (RAG + Escalation)",
          ctaLabel: "Order Full Bot",
        },
        {
          id: "b05",
          titleOverride: "Lead Generation and Custom CRM",
          ctaLabel: "Launch Lead Engine",
        },
        {
          id: "paid_ads_management",
          ctaLabel: "Start Google and Meta Ads",
        },
        {
          id: "b20",
          titleOverride: "Social and Founder Branding",
          ctaLabel: "Order Social Content Plan",
        },
        {
          id: "b14",
          titleOverride: "Sales Follow-Up Automation",
          ctaLabel: "Automate Follow-Ups",
        },
        {
          id: "referral_program",
          titleOverride: "Customer Referral Program",
          priceOverride: "Included / Custom",
          slaOverride: "Rewards happy clients who refer peers",
          descriptionOverride:
            "Turn delighted buyers into a predictable referral channel. Share trackable referral rewards and track payouts without manual spreadsheets.",
          hrefOverride: "/refer",
          ctaLabel: "Explore Referral Desk",
          featuresOverride: [
            "Shareable trackable referral links",
            "Instant WhatsApp confirmation for referrers",
            "Simple reward rules wired to closed invoices",
          ],
        },
      ]}
      faqs={[
        {
          question: "How fast does WhatsApp Auto-Reply go live?",
          answer:
            "We draft your auto-reply flow within 24 hours. Actual go-live timing depends on Meta WhatsApp Business verification approval, and our team handles the verification paperwork with you end-to-end.",
        },
        {
          question: "What happens if an AI auto-reply cannot answer a specific buyer question?",
          answer:
            "Every WhatsApp flow we build keeps a human behind it. Complex quotes, complaints, or high-value buyers are routed immediately to your team's WhatsApp or dashboard.",
        },
        {
          question: "Why use Missed-Call Text-Back?",
          answer:
            "When staff are busy or away from the desk, missed callers usually dial the next shop on Google. Sending a friendly instant WhatsApp or SMS message saves the inquiry before they leave.",
        },
      ]}
    />
  );
}

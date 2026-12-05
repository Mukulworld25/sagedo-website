import React from "react";
import { SectionPageShell } from "@/components/SectionPageShell";
import StudioReleaseCertificate from "@/components/StudioReleaseCertificate";
import { QAChecklistSection } from "@/components/QAChecklistSection";
import { Term } from "@/components/Term";

export default function BeRemembered() {
  return (
    <SectionPageShell
      path="/be-remembered"
      title="Be Remembered: Brand Quality, Release Certificate and Refund Guarantee | SAGEDO"
      description="Stand behind every customer promise. Studio Release Certificate, multi-gate QA checklist, 90% refund guarantee, review automation, and verified public proof."
      eyebrow="Brand and Trust"
      heroHeading="Earn lasting trust with signed quality checks and verified proof."
      heroSubline={
        <>
          Great brands do not rely on guesswork. Every <Term term="Sovereign" /> build leaves SAGEDO with a human-signed Studio Release Certificate, a strict multi-point quality checklist, our written refund guarantee, and automated review collection that builds your reputation over time.
        </>
      }
      primaryCtaLabel="See Verified Proof Wall"
      primaryCtaHref="/wall-of-fame"
      servicesHeading="Trust Signals and Reputation Systems"
      servicesSubheading="Deliverables and guarantees designed so customers trust you before they even call."
      items={[
        {
          id: "studio_release_certificate",
          titleOverride: "Studio Release Certificate",
          priceOverride: "Included",
          slaOverride: "Signed human sign-off on every deliverable",
          descriptionOverride:
            "Every finished project ships with a verifiable release certificate signed off by a SAGEDO lead engineer after live testing.",
          hrefOverride: "#release-certificate",
          ctaLabel: "Inspect Certificate",
          featuresOverride: [
            "Named engineering reviewer sign-off",
            "Security and speed baseline verified",
            "Full credential handover confirmation",
          ],
        },
        {
          id: "qa_checklist_standard",
          titleOverride: "Multi-Gate QA Checklist",
          priceOverride: "Included",
          slaOverride: "Verified on mobile, desktop and API paths",
          descriptionOverride:
            "Every button, webhook, invoice formula, and mobile layout passes our internal quality gates before final delivery.",
          hrefOverride: "#qa-checklist",
          ctaLabel: "Read QA Gates",
          featuresOverride: [
            "Zero broken links or forms before handover",
            "Mobile 4G responsiveness checked",
            "Strict GST & price calculation checks",
          ],
        },
        {
          id: "refund_guarantee_card",
          titleOverride: "7-Day 90% Refund Guarantee",
          priceOverride: "Written SLA",
          slaOverride: "90% refund within 7 days of delivery if unsatisfied",
          descriptionOverride:
            "We back our human-verified work with a straightforward refund policy so trying SAGEDO carries clear, low-risk protection.",
          hrefOverride: "/refund-policy",
          ctaLabel: "Read Refund Policy",
          featuresOverride: [
            "Up to 90% refund within 7 days if unsatisfied",
            "10% covers direct third-party setup and API costs",
            "Plain-English policy with zero hidden clauses",
          ],
        },
        {
          id: "review_automation",
          titleOverride: "Automated Customer Reviews",
          ctaLabel: "Setup Review Engine",
        },
        {
          id: "b01",
          ctaLabel: "Order Brand Logo Kit",
        },
        {
          id: "verified_reviews_wall",
          titleOverride: "Verified Outcomes and Reviews",
          priceOverride: "Public Proof",
          slaOverride: "150+ systems built across India",
          descriptionOverride:
            "Browse documented delivery outcomes and independent Trustpilot feedback from businesses across manufacturing, clinics, retail, and coaching.",
          hrefOverride: "/wall-of-fame",
          ctaLabel: "View Wall of Fame",
          featuresOverride: [
            "Measured speed and response improvements",
            "Anonymized real business case teardowns",
            "Public Trustpilot review verification",
          ],
        },
      ]}
      extraSections={
        <>
          <div id="release-certificate">
            <StudioReleaseCertificate />
          </div>
          <div id="qa-checklist">
            <QAChecklistSection />
          </div>
        </>
      }
      faqs={[
        {
          question: "Who signs the Studio Release Certificate?",
          answer:
            "Every release certificate is signed off by a real senior member of the SAGEDO team after running hands-on checks on mobile responsiveness, forms, security, and calculations.",
        },
        {
          question: "How does your 90% refund policy work?",
          answer:
            "If you are not satisfied within 7 days of delivery, we refund 90% of your payment cleanly, retaining only 10% for third-party API, server setup, and tool usage costs incurred.",
        },
        {
          question: "Can we automate Google and Trustpilot reviews safely?",
          answer:
            "Yes. Our Reputation Management workflow sends polite post-delivery review invitations and routes unhappy feedback straight to your support team first so issues get resolved privately.",
        },
      ]}
    />
  );
}

import React, { useState } from "react";
import { Building2, Cloud, Users, ShieldCheck, CheckCircle2, AlertCircle, Loader2, ArrowRight } from "lucide-react";
import { SectionPageShell } from "@/components/SectionPageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

type PartnerCategoryValue = "business support" | "platform and big tech" | "channel";

const PARTNER_TYPES: {
  id: PartnerCategoryValue;
  title: string;
  subtitle: string;
  items: string[];
  icon: typeof Building2;
}[] = [
  {
    id: "business support",
    title: "Business Support Partners",
    subtitle: "Physical setup, operations, compliance and funding specialists",
    items: [
      "Offices and workspaces",
      "Office furniture and interiors",
      "Signage and printing",
      "Equipment and hardware",
      "CA, tax, legal and paperwork",
      "Business insurance",
      "Working capital and business loans",
    ],
    icon: Building2,
  },
  {
    id: "platform and big tech",
    title: "Platform and Big Tech Partners",
    subtitle: "Trusted infrastructure, messaging and payment networks",
    items: [
      "Cloud servers and edge hosting",
      "WhatsApp Business API providers",
      "Payment gateways and invoicing tools",
      "AI model and productivity platforms",
    ],
    icon: Cloud,
  },
  {
    id: "channel",
    title: "Channel Partners",
    subtitle: "Client-facing collaborators growing together with SAGEDO",
    items: [
      "Digital marketing agencies",
      "Brand and graphic designers",
      "Business and growth consultants",
      "Regional technology resellers",
    ],
    icon: Users,
  },
];

function PartnerNetworkAndForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [city, setCity] = useState("");
  const [partnerType, setPartnerType] = useState<PartnerCategoryValue>("business support");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setStatus("idle");

    if (!name.trim() || !email.trim()) {
      setStatus("error");
      setErrorMessage("Please enter your name and email address.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          subject: `Partner application: ${partnerType}`,
          message: [
            `Partner Type: ${partnerType}`,
            `Company / Firm: ${company.trim() || "Independent"}`,
            `City: ${city.trim() || "Not specified"}`,
            `Phone / WhatsApp: ${phone.trim() || "Not provided"}`,
            `Notes: ${notes.trim() || "Partner inquiry via /partners"}`,
          ].join("\n"),
        }),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.message || "Could not submit your application. Please try again.");
      }

      setStatus("success");
      setName("");
      setEmail("");
      setPhone("");
      setCompany("");
      setCity("");
      setNotes("");
    } catch (err: any) {
      setStatus("error");
      setErrorMessage(err?.message || "Submission failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* 3 Partner Types & SAGEDO-verified Standard */}
      <section className="px-4 sm:px-6 py-14 sm:py-20 bg-[#06090F] border-b border-white/[0.08]">
        <div className="max-w-6xl mx-auto">
          <div className="p-6 sm:p-8 rounded-2xl bg-[#0B0F17] border border-emerald-500/30 mb-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2 max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-mono font-bold uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                <span>SAGEDO-verified standard</span>
              </div>
              <p className="text-base sm:text-lg text-neutral-100 leading-relaxed">
                We deliver your digital needs ourselves and connect you to vetted partners for everything else, so one trusted team stands behind your whole business.
              </p>
              <p className="text-xs text-neutral-400">
                Every partner goes through identity, GST/registration, pricing transparency, and client feedback checks before earning the SAGEDO-verified badge. Transparency note: SAGEDO may earn a referral fee from partner introductions at no extra cost to you.
              </p>
            </div>
            <a href="#partner-application-form" className="shrink-0">
              <div className="h-11 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors">
                <span>Apply as Partner</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PARTNER_TYPES.map((type) => {
              const Icon = type.icon;
              return (
                <div
                  key={type.id}
                  className="p-6 rounded-2xl bg-[#0B0F17] border border-white/10 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mb-4">
                      <Icon className="w-5 h-5 text-amber-400" />
                    </div>
                    <h3 className="text-xl font-bold text-white">{type.title}</h3>
                    <p className="text-xs text-neutral-400 mt-1 mb-4">{type.subtitle}</p>
                    <ul className="space-y-2 text-sm text-neutral-200">
                      {type.items.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <p className="text-[11px] font-mono text-neutral-400 pt-3 border-t border-white/[0.08]">
                    Badge: SAGEDO-verified · Referral disclosure: SAGEDO may earn a referral fee
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Partner Application Form (posts directly to existing /api/contact) */}
      <section id="partner-application-form" className="px-4 sm:px-6 py-14 sm:py-20 bg-[#04060A] border-b border-white/[0.08]">
        <div className="max-w-2xl mx-auto p-6 sm:p-8 rounded-3xl bg-[#0B0F17] border border-white/10">
          <h2 className="text-2xl sm:text-3xl font-black text-white">Apply to Become a SAGEDO-Verified Partner</h2>
          <p className="text-sm text-neutral-300 mt-2 mb-6">
            Tell us what your team provides and how you serve Indian businesses. Applications are reviewed by our partner desk.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="partner-name" className="text-neutral-200">Your Name *</Label>
                <Input
                  id="partner-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  required
                  data-testid="input-partner-name"
                  className="bg-neutral-900 border-white/15 text-white"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="partner-email" className="text-neutral-200">Work Email *</Label>
                <Input
                  id="partner-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.in"
                  required
                  data-testid="input-partner-email"
                  className="bg-neutral-900 border-white/15 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="partner-type" className="text-neutral-200">Partner Type *</Label>
                <select
                  id="partner-type"
                  value={partnerType}
                  onChange={(e) => setPartnerType(e.target.value as PartnerCategoryValue)}
                  data-testid="select-partner-type"
                  className="flex h-10 w-full rounded-md border border-white/15 bg-neutral-900 px-3 py-2 text-sm text-white"
                >
                  <option value="business support">Business Support (offices, furniture, signage, printing, equipment, CA, legal, insurance, loans)</option>
                  <option value="platform and big tech">Platform and Big Tech</option>
                  <option value="channel">Channel (agencies, designers, consultants, resellers)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="partner-phone" className="text-neutral-200">Phone / WhatsApp</Label>
                <Input
                  id="partner-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  data-testid="input-partner-phone"
                  className="bg-neutral-900 border-white/15 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="partner-company" className="text-neutral-200">Company / Firm Name</Label>
                <Input
                  id="partner-company"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Your firm or agency"
                  className="bg-neutral-900 border-white/15 text-white"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="partner-city" className="text-neutral-200">City</Label>
                <Input
                  id="partner-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Mohali, Delhi, Mumbai, remote..."
                  className="bg-neutral-900 border-white/15 text-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="partner-notes" className="text-neutral-200">Services Offered &amp; Experience</Label>
              <Textarea
                id="partner-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={4}
                placeholder="Tell us what clients you serve, typical turnaround, and how you'd like to partner with SAGEDO..."
                className="bg-neutral-900 border-white/15 text-white"
              />
            </div>

            <p className="text-xs text-neutral-400">
              Standard disclosure: Approved listings carry the SAGEDO-verified badge, and SAGEDO may earn a referral fee when introducing clients to partners.
            </p>

            {status === "error" && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {status === "success" && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2" data-testid="partner-form-success">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Partner application submitted cleanly. Our team will reach out after reviewing your profile.</span>
              </div>
            )}

            <Button
              type="submit"
              disabled={submitting}
              data-testid="button-partner-submit"
              className="w-full h-11 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Submitting Application...
                </>
              ) : (
                "Submit Partner Application"
              )}
            </Button>
          </form>
        </div>
      </section>
    </>
  );
}

export default function Partners() {
  return (
    <SectionPageShell
      path="/partners"
      title="SAGEDO-Verified Partners | Offices, Paperwork, Big Tech & Channel"
      description="We deliver your digital needs ourselves and connect you to SAGEDO-verified partners for everything else: offices, furniture, signage, CA/legal, insurance, loans, big tech platforms, and channel collaborators."
      eyebrow="Partner Network"
      heroHeading="Digital by SAGEDO. Everything else by SAGEDO-verified partners."
      heroSubline="We deliver your digital needs ourselves and connect you to vetted partners for everything else, so one trusted team stands behind your whole business."
      primaryCtaLabel="Apply to Partner Network"
      primaryCtaHref="#partner-application-form"
      servicesHeading="Direct SAGEDO Setup Services Supporting Business Launch"
      servicesSubheading="Core filings and digital launch items we deliver directly alongside partner introductions. SAGEDO may earn a referral fee from partner matches."
      items={[
        {
          id: "b07",
          ctaLabel: "Order GST Filing",
        },
        {
          id: "b08",
          ctaLabel: "Order MSME Filing",
        },
        {
          id: "b09",
          ctaLabel: "Order Trademark Filing",
        },
      ]}
      extraSections={<PartnerNetworkAndForm />}
      faqs={[
        {
          question: "What does SAGEDO-verified mean?",
          answer:
            "Every partner goes through registration verification, sample quality checks, transparent pricing commitments, and ongoing client feedback reviews before SAGEDO recommends them.",
        },
        {
          question: "Does SAGEDO charge clients extra for partner introductions?",
          answer:
            "No. SAGEDO may earn a referral fee directly from partner providers, and you always receive clear transparent pricing before agreeing to any work.",
        },
        {
          question: "Who can apply through the Partner application form?",
          answer:
            "Business support providers (offices, furniture, signage and printing, equipment, CA, legal and paperwork, insurance, loans), platform and big tech providers, and channel partners (agencies, designers, consultants, resellers).",
        },
      ]}
    />
  );
}

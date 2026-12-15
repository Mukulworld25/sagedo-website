import React, { useState } from "react";
import {
  Building2,
  Users,
  Handshake,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  Compass,
} from "lucide-react";
import { SectionPageShell } from "@/components/SectionPageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Link } from "wouter";

type PartnerPath = "need_partner" | "become_partner";

const PHYSICAL_NEED_OPTIONS = [
  "Offices & coworking spaces",
  "Office furniture & interiors",
  "Signage, branding print & packaging",
  "Equipment, POS & hardware setup",
  "CA, GST, tax & legal paperwork",
  "Insurance, banking & business loans",
] as const;

const PARTNER_OFFER_OPTIONS = [
  "Offices & workspaces",
  "Furniture & interior setup",
  "Signage & printing",
  "Equipment & hardware",
  "CA, legal & compliance paperwork",
  "Insurance & business loans",
  "Agency, design, or advisory referrals",
] as const;

const PARTNER_PILLARS = [
  {
    id: "physical",
    title: "What Partners Handle (Physical)",
    subtitle: "Trusted local execution beyond screens and code",
    items: [
      "Offices and commercial workspaces",
      "Furniture, interiors, and shop fit-outs",
      "Signage, printing, and packaging",
      "Hardware, CCTV, and shop equipment",
      "CA, legal filings, insurance, and loans",
    ],
    icon: Building2,
  },
  {
    id: "digital",
    title: "What SAGEDO Handles (Online)",
    subtitle: "Built and maintained by our Mohali engineering team",
    items: [
      "Websites and mobile customer apps",
      "Google Search (SEO) and Google Maps visibility",
      "WhatsApp auto-reply and lead qualification",
      "Zero-seat custom CRMs and order workflows",
      "Online review verification and tracking",
    ],
    icon: Compass,
  },
  {
    id: "mutual",
    title: "How Referrals Work (Mutual)",
    subtitle: "Two-way introductions built on clarity",
    items: [
      "SAGEDO connects digital clients who need offline setups",
      "Partners introduce founders who need websites or automation",
      "No hidden markups added to client pricing",
      "Manual human matching so neither side gets spammed",
      "Every partner listing reviewed before approval",
    ],
    icon: Handshake,
  },
];

function PartnerNetworkAndForms() {
  const [activePath, setActivePath] = useState<PartnerPath>("need_partner");

  // Form A: "I need a partner"
  const [needName, setNeedName] = useState("");
  const [needEmail, setNeedEmail] = useState("");
  const [needPhone, setNeedPhone] = useState("");
  const [needCity, setNeedCity] = useState("");
  const [needCategory, setNeedCategory] = useState<string>(PHYSICAL_NEED_OPTIONS[0]);
  const [needNotes, setNeedNotes] = useState("");
  const [needConsent, setNeedConsent] = useState(false);
  const [needSubmitting, setNeedSubmitting] = useState(false);
  const [needStatus, setNeedStatus] = useState<"idle" | "success" | "error">("idle");
  const [needError, setNeedError] = useState("");

  // Form B: "I want to partner with SAGEDO"
  const [partnerName, setPartnerName] = useState("");
  const [partnerEmail, setPartnerEmail] = useState("");
  const [partnerPhone, setPartnerPhone] = useState("");
  const [partnerCompany, setPartnerCompany] = useState("");
  const [partnerCity, setPartnerCity] = useState("");
  const [partnerOffer, setPartnerOffer] = useState<string>(PARTNER_OFFER_OPTIONS[0]);
  const [partnerNotes, setPartnerNotes] = useState("");
  const [partnerConsent, setPartnerConsent] = useState(false);
  const [partnerSubmitting, setPartnerSubmitting] = useState(false);
  const [partnerStatus, setPartnerStatus] = useState<"idle" | "success" | "error">("idle");
  const [partnerError, setPartnerError] = useState("");

  const handleNeedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNeedError("");
    setNeedStatus("idle");

    if (!needConsent) {
      setNeedStatus("error");
      setNeedError("Please tick the consent box so SAGEDO can save your request and introduce a partner.");
      return;
    }
    if (!needName.trim() || !needEmail.trim()) {
      setNeedStatus("error");
      setNeedError("Please enter your name and email address.");
      return;
    }

    setNeedSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: needName.trim(),
          email: needEmail.trim(),
          subject: `Partner request (I need a partner): ${needCategory}`,
          message: [
            "Path: I need a partner",
            `Requested Category: ${needCategory}`,
            `City: ${needCity.trim() || "Not specified"}`,
            `Phone / WhatsApp: ${needPhone.trim() || "Not provided"}`,
            `Consent: Granted`,
            `Details: ${needNotes.trim() || "Client requested a partner introduction via /partners"}`,
          ].join("\n"),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.message || "Could not submit your request. Please try again.");
      }

      setNeedStatus("success");
      setNeedName("");
      setNeedEmail("");
      setNeedPhone("");
      setNeedCity("");
      setNeedNotes("");
      setNeedConsent(false);
    } catch (err: any) {
      setNeedStatus("error");
      setNeedError(err?.message || "Submission failed. Please try again.");
    } finally {
      setNeedSubmitting(false);
    }
  };

  const handleBecomeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPartnerError("");
    setPartnerStatus("idle");

    if (!partnerConsent) {
      setPartnerStatus("error");
      setPartnerError("Please tick the consent box so SAGEDO can review your partner application.");
      return;
    }
    if (!partnerName.trim() || !partnerEmail.trim()) {
      setPartnerStatus("error");
      setPartnerError("Please enter your name and work email address.");
      return;
    }

    setPartnerSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: partnerName.trim(),
          email: partnerEmail.trim(),
          subject: `Partner application (I want to partner with SAGEDO): ${partnerOffer}`,
          message: [
            "Path: I want to partner with SAGEDO",
            `Service Provided: ${partnerOffer}`,
            `Firm / Business: ${partnerCompany.trim() || "Independent"}`,
            `City: ${partnerCity.trim() || "Not specified"}`,
            `Phone / WhatsApp: ${partnerPhone.trim() || "Not provided"}`,
            `Consent: Granted`,
            `Overview: ${partnerNotes.trim() || "Partner network application via /partners"}`,
          ].join("\n"),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.message || "Could not submit your application. Please try again.");
      }

      setPartnerStatus("success");
      setPartnerName("");
      setPartnerEmail("");
      setPartnerPhone("");
      setPartnerCompany("");
      setPartnerCity("");
      setPartnerNotes("");
      setPartnerConsent(false);
    } catch (err: any) {
      setPartnerStatus("error");
      setPartnerError(err?.message || "Submission failed. Please try again.");
    } finally {
      setPartnerSubmitting(false);
    }
  };

  return (
    <>
      {/* Partner Network Overview & Honest Standard */}
      <section className="px-4 sm:px-6 py-14 sm:py-20 bg-[#06090F] border-b border-white/[0.08]">
        <div className="max-w-6xl mx-auto">
          <div
            data-testid="partner-definition-card"
            className="p-6 sm:p-8 rounded-2xl bg-[#0B0F17] border border-emerald-500/30 mb-10 flex flex-col md:flex-row md:items-center justify-between gap-6"
          >
            <div className="space-y-3 max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-mono font-bold uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                <span>How the SAGEDO Partner Network works</span>
              </div>
              <p className="text-base sm:text-lg text-neutral-100 leading-relaxed font-medium">
                SAGEDO builds and runs the online side of your business. Our partners handle what is physical, like offices, furniture, paperwork and setups. We send customers to each other.
              </p>
              <p className="text-xs text-neutral-400">
                Partners are matched manually by our Mohali team. We never publish fake partner logos or unverified numbers, and any referral arrangement keeps pricing clear upfront.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
              <a
                href="#partner-network-forms"
                onClick={() => setActivePath("need_partner")}
                className="h-11 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <span>I need a partner</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#partner-network-forms"
                onClick={() => setActivePath("become_partner")}
                className="h-11 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <span>I want to partner with SAGEDO</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PARTNER_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.id}
                  className="p-6 rounded-2xl bg-[#0B0F17] border border-white/10 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mb-4">
                      <Icon className="w-5 h-5 text-amber-400" />
                    </div>
                    <h3 className="text-xl font-bold text-white">{pillar.title}</h3>
                    <p className="text-xs text-neutral-400 mt-1 mb-4">{pillar.subtitle}</p>
                    <ul className="space-y-2 text-sm text-neutral-200">
                      {pillar.items.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Two Clear Consent-First Forms saved via /api/contact */}
      <section
        id="partner-network-forms"
        className="px-4 sm:px-6 py-14 sm:py-20 bg-[#04060A] border-b border-white/[0.08]"
      >
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Path Switcher */}
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-black text-white">Choose Your Path</h2>
            <p className="text-sm text-neutral-300">
              Select whether you are looking for trusted physical business help or want to join our two-way referral network.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Partner network paths"
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activePath === "need_partner"}
              data-testid="tab-need-partner"
              onClick={() => setActivePath("need_partner")}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                activePath === "need_partner"
                  ? "bg-amber-500/15 border-amber-400 text-white"
                  : "bg-[#0B0F17] border-white/10 text-neutral-300 hover:border-white/25"
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-base">
                <Users className="w-4 h-4 text-amber-400 shrink-0" />
                <span>I need a partner</span>
              </div>
              <p className="text-xs text-neutral-300 mt-1">
                Connect me with trusted help for offices, furniture, signage, paperwork, or finance.
              </p>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activePath === "become_partner"}
              data-testid="tab-become-partner"
              onClick={() => setActivePath("become_partner")}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                activePath === "become_partner"
                  ? "bg-emerald-500/15 border-emerald-400 text-white"
                  : "bg-[#0B0F17] border-white/10 text-neutral-300 hover:border-white/25"
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-base">
                <Handshake className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>I want to partner with SAGEDO</span>
              </div>
              <p className="text-xs text-neutral-300 mt-1">
                Handle the physical side or advise businesses while we exchange verified client referrals.
              </p>
            </button>
          </div>

          {/* Active Form Card */}
          {activePath === "need_partner" ? (
            <div
              data-testid="form-need-partner"
              className="p-6 sm:p-8 rounded-3xl bg-[#0B0F17] border border-white/10"
            >
              <h3 className="text-xl sm:text-2xl font-black text-white">I need a partner</h3>
              <p className="text-sm text-neutral-300 mt-1 mb-6">
                Tell us what physical setup or business support you need. Our Mohali desk reviews your note and introduces a match with your permission.
              </p>

              <form onSubmit={handleNeedSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="need-name" className="text-neutral-200">Your Name *</Label>
                    <Input
                      id="need-name"
                      value={needName}
                      onChange={(e) => setNeedName(e.target.value)}
                      placeholder="Full name"
                      required
                      data-testid="input-need-name"
                      className="bg-neutral-900 border-white/15 text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="need-email" className="text-neutral-200">Email *</Label>
                    <Input
                      id="need-email"
                      type="email"
                      value={needEmail}
                      onChange={(e) => setNeedEmail(e.target.value)}
                      placeholder="you@company.in"
                      required
                      data-testid="input-need-email"
                      className="bg-neutral-900 border-white/15 text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="need-category" className="text-neutral-200">What help do you need? *</Label>
                    <select
                      id="need-category"
                      value={needCategory}
                      onChange={(e) => setNeedCategory(e.target.value)}
                      data-testid="select-need-category"
                      className="flex h-10 w-full rounded-md border border-white/15 bg-neutral-900 px-3 py-2 text-sm text-white"
                    >
                      {PHYSICAL_NEED_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="need-city" className="text-neutral-200">City</Label>
                    <Input
                      id="need-city"
                      value={needCity}
                      onChange={(e) => setNeedCity(e.target.value)}
                      placeholder="Mohali, Chandigarh, Mumbai..."
                      data-testid="input-need-city"
                      className="bg-neutral-900 border-white/15 text-white"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="need-phone" className="text-neutral-200">Phone / WhatsApp</Label>
                  <Input
                    id="need-phone"
                    type="tel"
                    value={needPhone}
                    onChange={(e) => setNeedPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    data-testid="input-need-phone"
                    className="bg-neutral-900 border-white/15 text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="need-notes" className="text-neutral-200">What do you need help setting up?</Label>
                  <Textarea
                    id="need-notes"
                    value={needNotes}
                    onChange={(e) => setNeedNotes(e.target.value)}
                    rows={3}
                    placeholder="Share your timeline, city, and what physical service you need..."
                    data-testid="input-need-notes"
                    className="bg-neutral-900 border-white/15 text-white"
                  />
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer text-xs text-neutral-300 leading-snug pt-1">
                  <input
                    type="checkbox"
                    checked={needConsent}
                    onChange={(e) => setNeedConsent(e.target.checked)}
                    data-testid="checkbox-need-consent"
                    className="mt-0.5 w-4 h-4 accent-amber-500 shrink-0"
                  />
                  <span>
                    I consent to SAGEDO saving my details and sharing my request only for a partner introduction.{" "}
                    <Link href="/privacy-policy" className="underline text-amber-300">
                      Privacy Policy
                    </Link>
                  </span>
                </label>

                {needStatus === "error" && (
                  <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{needError}</span>
                  </div>
                )}

                {needStatus === "success" && (
                  <div
                    className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2"
                    data-testid="need-partner-success"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Request saved cleanly. Our team will contact you to introduce a partner.</span>
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={needSubmitting}
                  data-testid="button-need-submit"
                  className="w-full h-11 bg-amber-500 hover:bg-amber-400 text-black font-bold"
                >
                  {needSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Sending Request...
                    </>
                  ) : (
                    "Request Partner Introduction"
                  )}
                </Button>
              </form>
            </div>
          ) : (
            <div
              data-testid="form-become-partner"
              className="p-6 sm:p-8 rounded-3xl bg-[#0B0F17] border border-white/10"
            >
              <h3 className="text-xl sm:text-2xl font-black text-white">I want to partner with SAGEDO</h3>
              <p className="text-sm text-neutral-300 mt-1 mb-6">
                Tell us what physical service or advisory work your business delivers so we can review mutual customer referrals.
              </p>

              <form onSubmit={handleBecomeSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="partner-name" className="text-neutral-200">Your Name *</Label>
                    <Input
                      id="partner-name"
                      value={partnerName}
                      onChange={(e) => setPartnerName(e.target.value)}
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
                      value={partnerEmail}
                      onChange={(e) => setPartnerEmail(e.target.value)}
                      placeholder="you@company.in"
                      required
                      data-testid="input-partner-email"
                      className="bg-neutral-900 border-white/15 text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="partner-offer" className="text-neutral-200">What do you provide? *</Label>
                    <select
                      id="partner-offer"
                      value={partnerOffer}
                      onChange={(e) => setPartnerOffer(e.target.value)}
                      data-testid="select-partner-offer"
                      className="flex h-10 w-full rounded-md border border-white/15 bg-neutral-900 px-3 py-2 text-sm text-white"
                    >
                      {PARTNER_OFFER_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="partner-phone" className="text-neutral-200">Phone / WhatsApp</Label>
                    <Input
                      id="partner-phone"
                      type="tel"
                      value={partnerPhone}
                      onChange={(e) => setPartnerPhone(e.target.value)}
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
                      value={partnerCompany}
                      onChange={(e) => setPartnerCompany(e.target.value)}
                      placeholder="Your firm or business"
                      data-testid="input-partner-company"
                      className="bg-neutral-900 border-white/15 text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="partner-city" className="text-neutral-200">City</Label>
                    <Input
                      id="partner-city"
                      value={partnerCity}
                      onChange={(e) => setPartnerCity(e.target.value)}
                      placeholder="Mohali, Delhi, Mumbai..."
                      data-testid="input-partner-city"
                      className="bg-neutral-900 border-white/15 text-white"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="partner-notes" className="text-neutral-200">Services Offered &amp; Coverage</Label>
                  <Textarea
                    id="partner-notes"
                    value={partnerNotes}
                    onChange={(e) => setPartnerNotes(e.target.value)}
                    rows={3}
                    placeholder="Share which cities you serve, what clients you work with, and how mutual referrals could work..."
                    data-testid="input-partner-notes"
                    className="bg-neutral-900 border-white/15 text-white"
                  />
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer text-xs text-neutral-300 leading-snug pt-1">
                  <input
                    type="checkbox"
                    checked={partnerConsent}
                    onChange={(e) => setPartnerConsent(e.target.checked)}
                    data-testid="checkbox-partner-consent"
                    className="mt-0.5 w-4 h-4 accent-emerald-500 shrink-0"
                  />
                  <span>
                    I consent to SAGEDO saving my details and contacting me about joining the partner referral network.{" "}
                    <Link href="/privacy-policy" className="underline text-amber-300">
                      Privacy Policy
                    </Link>
                  </span>
                </label>

                {partnerStatus === "error" && (
                  <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{partnerError}</span>
                  </div>
                )}

                {partnerStatus === "success" && (
                  <div
                    className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2"
                    data-testid="partner-form-success"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Partner application submitted cleanly. Our team will reach out after reviewing your profile.</span>
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={partnerSubmitting}
                  data-testid="button-partner-submit"
                  className="w-full h-11 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold"
                >
                  {partnerSubmitting ? (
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
          )}
        </div>
      </section>
    </>
  );
}

export default function Partners() {
  return (
    <SectionPageShell
      path="/partners"
      title="Partner Network | Online & Physical Help | SAGEDO"
      description="SAGEDO builds and runs the online side of your business. Our partners handle what is physical, like offices, furniture, paperwork and setups."
      eyebrow="Partner Network"
      heroHeading="SAGEDO builds and runs the online side of your business."
      heroSubline="SAGEDO builds and runs the online side of your business. Our partners handle what is physical, like offices, furniture, paperwork and setups. We send customers to each other."
      primaryCtaLabel="Choose Your Path"
      primaryCtaHref="#partner-network-forms"
      servicesHeading="Online Launch Filings Handled Directly by SAGEDO"
      servicesSubheading="While partners handle physical offices, furniture, signage, and operations, these startup filings are listed cleanly inside our standard catalog."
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
      extraSections={<PartnerNetworkAndForms />}
      hidePhysicalBlock
      faqs={[
        {
          question: "How does the SAGEDO Partner Network work?",
          answer:
            "SAGEDO builds and runs the online side of your business. Our partners handle what is physical, like offices, furniture, paperwork and setups. We send customers to each other.",
        },
        {
          question: "Does SAGEDO charge clients extra for partner introductions?",
          answer:
            "No. You receive clear pricing directly from the partner, and SAGEDO may earn a referral fee without raising your cost.",
        },
        {
          question: "Who can submit through these forms?",
          answer:
            "Business owners who need physical help (offices, interiors, signage, hardware, CA/legal paperwork, insurance, loans) and vetted businesses who want mutual referrals with SAGEDO.",
        },
      ]}
    />
  );
}

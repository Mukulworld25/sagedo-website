import React from "react";
import { Link } from "wouter";
import { Clock, Gauge, ShieldCheck, CheckCircle2, ArrowRight } from "lucide-react";
import {
  MICRO_FUNNEL_PACKAGES,
  SMB_LAUNCHPAD_PACKAGES,
  ENTERPRISE_SOVEREIGN_SUITES,
} from "@/config/pricing";
import { useAvailability } from "@/components/AvailabilityBadge";

interface StandardRow {
  parameter: string;
  value: string;
  label: "Measured" | "Our standard";
  note: string;
}

/**
 * Public "Our standard" block listing only measurable or currently promised parameters.
 * No invented numbers; site speed is shown as Measured only when a real PageSpeed date exists.
 */
export default function OurStandardSection() {
  const { data: availability } = useAvailability();

  const packageWindows = [
    ...MICRO_FUNNEL_PACKAGES.map((p) => `${p.name}: ${p.slaProduction}`),
    ...SMB_LAUNCHPAD_PACKAGES.map((p) => `${p.name}: ${p.slaProduction}`),
    ...ENTERPRISE_SOVEREIGN_SUITES.slice(0, 2).map((p) => `${p.name}: ${p.slaProduction}`),
  ];

  const rows: StandardRow[] = [
    {
      parameter: "Site speed (Google PageSpeed)",
      value: "Pending live measurement (no score claimed yet)",
      label: "Our standard",
      note: "We publish a PageSpeed score here only when a dated live Google PageSpeed run is stored for sagedo.in.",
    },
    {
      parameter: "Delivery window per package",
      value: "48 hours for SEO Fix; 7 to 28 calendar days for builds",
      label: "Our standard",
      note: "WhatsApp Auto-Reply go-live depends on Meta WhatsApp Business approval. See package list below.",
    },
    {
      parameter: "Capacity and start dates",
      value: `Up to ${availability?.shortProjectsPerWeek ?? 4} short jobs/week; ${availability?.buildDurationRangeLabel ?? "15 to 20 days"} per website or CRM build`,
      label: "Our standard",
      note: "With zero paid orders in progress, earliest kickoff is 2 working days.",
    },
    {
      parameter: "Refund window",
      value: "90% milestone-gated refund within 7 days of delivery",
      label: "Our standard",
      note: "Applies if an agreed deliverable is missed or does not match scope after revisions. 10% covers third-party setup and API costs. 100% refund within 1 hour before work starts.",
    },
    {
      parameter: "Technical warranty",
      value: "7 calendar days after handover",
      label: "Our standard",
      note: "Covers bugs or defects against agreed specifications reported during the warranty window.",
    },
  ];

  return (
    <section
      id="our-standard"
      data-testid="our-standard-section"
      className="py-16 sm:py-24 px-4 sm:px-6 bg-[#060910] border-b border-white/[0.08] text-white"
    >
      <div className="max-w-6xl mx-auto space-y-10">
        <div className="max-w-3xl">
          <p className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs font-mono uppercase tracking-[0.18em] mb-4">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Our standard</span>
          </p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
            What we measure and what we promise in writing.
          </h2>
          <p className="mt-3 text-sm sm:text-base text-neutral-300 leading-relaxed">
            Every claim below is labeled either <strong className="text-white">Measured</strong> (backed by a dated external check) or <strong className="text-white">Our standard</strong> (written delivery or refund terms from our catalog and policy).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rows.map((row) => (
            <div
              key={row.parameter}
              className="p-5 rounded-2xl bg-[#0B0F17] border border-white/10 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono uppercase tracking-wider text-neutral-400">
                    {row.parameter}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase border shrink-0 ${
                      row.label === "Measured"
                        ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                        : "bg-amber-500/15 border-amber-500/35 text-amber-300"
                    }`}
                  >
                    {row.label}
                  </span>
                </div>
                <p className="text-base font-bold text-white leading-snug">{row.value}</p>
                <p className="text-xs text-neutral-400 leading-relaxed">{row.note}</p>
              </div>
            </div>
          ))}

          <div className="p-5 rounded-2xl bg-[#0B0F17] border border-white/10 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Delivery windows</span>
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase border bg-amber-500/15 border-amber-500/35 text-amber-300">
                  Our standard
                </span>
              </div>
              <ul className="space-y-1 text-xs text-neutral-300">
                {packageWindows.map((line) => (
                  <li key={line} className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{line.replace(/[\u2013\u2014]/g, " to ")}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs sm:text-sm text-neutral-400">
          <div className="flex items-center gap-2">
            <Gauge className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Need a dated speed check today? Use the live tool below or ask Bruno.</span>
          </div>
          <Link href="/refund-policy" className="text-emerald-400 hover:text-emerald-300 underline font-semibold inline-flex items-center gap-1">
            <span>Read full Refund Policy</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}

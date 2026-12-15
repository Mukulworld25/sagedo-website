import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { ArrowRight, Building2, MapPin, MessageSquarePlus, Quote, ShieldCheck, Star } from "lucide-react";
import { SeoHead } from "@/components/SeoHead";

interface PublicWallOfFameEntry {
  id: string;
  name: string;
  role: string | null;
  business: string;
  city: string;
  rating: number;
  shortText: string;
  photoFree: boolean;
  createdAt: string;
}

export default function WallOfFame() {
  const { data, isLoading, isError, refetch } = useQuery<{ entries: PublicWallOfFameEntry[] }>({
    queryKey: ["/api/wall-of-fame"],
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const res = await fetch("/api/wall-of-fame", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load approved Wall of Fame entries");
      return res.json();
    },
  });

  const entries = data?.entries ?? [];

  const schemaJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "SAGEDO Wall of Fame",
    url: "https://sagedo.in/wall-of-fame",
    description: "Approved public reviews submitted by SAGEDO clients across India.",
    provider: {
      "@type": "Organization",
      name: "SAGEDO",
      alternateName: ["SAGE DO", "SageDo"],
      url: "https://sagedo.in",
    },
  };

  return (
    <div className="min-h-screen bg-[#04060A] text-white pt-24 pb-20">
      <SeoHead
        path="/wall-of-fame"
        title="Wall of Fame | Verified Client Proof | SAGEDO"
        description="Read live verified feedback and outcomes submitted by real business owners working with SAGEDO across India. Updated in real time."
        jsonLd={schemaJsonLd}
      />

      {/* Hero Header */}
      <section className="px-4 sm:px-6 pt-6 pb-12 border-b border-white/[0.08] bg-gradient-to-b from-[#090D15] to-[#04060A]">
        <div className="max-w-6xl mx-auto flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs font-mono uppercase tracking-[0.18em] mb-4">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Real Client Reviews Only</span>
            </p>
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-tight">
              Wall of Fame
            </h1>
            <p className="mt-4 text-base sm:text-xl text-neutral-300 leading-relaxed font-light">
              Unscripted reviews from business owners who worked with SAGEDO. Every entry is manually approved and shown only with explicit public permission.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link href="/feedback">
              <div className="h-12 px-6 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all">
                <MessageSquarePlus className="w-4 h-4" />
                <span>Share Feedback</span>
              </div>
            </Link>
            <Link href="/free-demo">
              <div className="h-12 px-6 rounded-xl border border-white/20 hover:bg-white/10 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all">
                <span>Get Free Preview</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Live Entries / Empty State */}
      <section className="px-4 sm:px-6 pt-12 sm:pt-16">
        <div className="max-w-6xl mx-auto">
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-56 rounded-3xl bg-[#0B0F17] border border-white/10 p-6 animate-pulse"
                />
              ))}
            </div>
          ) : isError ? (
            <div className="max-w-xl mx-auto rounded-3xl bg-[#0B0F17] border border-red-500/30 p-8 text-center">
              <h2 className="text-xl font-bold text-white mb-2">Unable to load Wall of Fame</h2>
              <p className="text-sm text-neutral-400 mb-6">
                Please refresh in a moment to view approved client reviews.
              </p>
              <button
                type="button"
                onClick={() => refetch()}
                className="h-10 px-5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold cursor-pointer"
              >
                Try Again
              </button>
            </div>
          ) : entries.length === 0 ? (
            <div
              data-testid="wall-empty-state"
              className="max-w-3xl mx-auto rounded-3xl bg-[#0B0F17] border border-white/10 p-8 sm:p-12 text-left shadow-2xl space-y-6"
            >
              <div className="text-center">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto mb-5">
                  <Star className="w-6 h-6 text-amber-400" />
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-white mb-3">
                  No approved reviews yet
                </h2>
                <p className="text-sm sm:text-base text-neutral-300 leading-relaxed mb-6">
                  We never seed fake testimonials, stock client logos, or invented ratings. Every entry on the SAGEDO Wall of Fame comes directly from a real customer who worked with our Mohali-based engineering and digital setup team, submitted a review through our verification form, granted explicit public permission, and passed a human review check before publishing.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-white/10 text-sm text-neutral-300 leading-relaxed">
                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-5 space-y-2">
                  <h3 className="text-base font-bold text-white">How a client review gets published</h3>
                  <p>
                    After SAGEDO delivers a website, SEO fix, Google Business Profile update, WhatsApp auto-reply setup, or custom CRM workflow, the client receives a direct feedback link tied to their completed order. Reviews ask for only five plain facts: your name, role, business name, city, star rating, and a short summary of what worked and how long delivery took. Nothing goes live automatically, and anyone who asks to keep their review private stays private.
                  </p>
                </div>
                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-5 space-y-2">
                  <h3 className="text-base font-bold text-white">What you can expect when hiring SAGEDO</h3>
                  <p>
                    Because we refuse to pad this page with filler quotes while our verified directory grows, you can judge our work directly before spending money. Try our live AI website draft builder, inspect our transparent INR pricing starting at Rs 499 for an SEO Fix, Rs 999 for WhatsApp Auto-Reply Setup, and Rs 1,500 for Full Visibility Fix, or review our written 90 percent refund policy within 7 days of delivery.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-white/[0.02] border border-white/10 p-5 text-sm text-neutral-300 leading-relaxed space-y-2">
                <h3 className="text-base font-bold text-white">Serving local Indian businesses remotely from Mohali</h3>
                <p>
                  SAGEDO serves founders, clinics, local shops, coaching institutes, and service firms across India remotely from Mohali, Punjab. Every approved entry shown here in the future will keep zero uploaded personal photos, display the client city and business type, and carry the Verified badge only after human confirmation. If you have already received a completed order from us, you can add the first verified review in under two minutes below.
                </p>
              </div>

              <div className="text-center pt-2">
                <Link href="/feedback">
                  <div
                    data-testid="be-the-first-button"
                    className="inline-flex h-12 px-7 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm items-center justify-center gap-2 cursor-pointer transition-all"
                  >
                    <span>Be the first</span>
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </Link>
              </div>
            </div>
          ) : (
            <div data-testid="wall-entries-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
              {entries.map((entry) => {
                const stars = Math.min(5, Math.max(1, entry.rating));
                return (
                  <article
                    key={entry.id}
                    data-testid={`wall-entry-${entry.id}`}
                    className="rounded-3xl bg-[#0B0F17] border border-white/10 hover:border-emerald-500/35 p-6 sm:p-7 flex flex-col justify-between transition-all shadow-xl"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-4">
                        <div className="flex items-center gap-1" aria-label={`${stars} out of 5 stars`}>
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <Star
                              key={idx}
                              className={`w-4 h-4 ${
                                idx < stars ? "fill-amber-400 text-amber-400" : "text-neutral-700"
                              }`}
                            />
                          ))}
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full">
                          <ShieldCheck className="w-3 h-3" />
                          <span>Verified</span>
                        </span>
                      </div>

                      <div className="relative mb-6">
                        <Quote className="w-5 h-5 text-white/15 mb-2" aria-hidden="true" />
                        <p className="text-sm sm:text-base text-neutral-100 leading-relaxed">
                          {entry.shortText}
                        </p>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-white/10">
                      <p className="text-base font-bold text-white">{entry.name}</p>
                      {entry.role && (
                        <p className="text-xs text-neutral-300 mt-0.5">{entry.role}</p>
                      )}
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>{entry.business}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>{entry.city}</span>
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

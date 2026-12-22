import React, { useState } from "react";
import { Link } from "wouter";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Gauge,
  MessageCircle,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SpeedTestResponse, SpeedTestResult, SpeedTestMetric } from "@shared/speed-test";

function ratingTextClass(rating: SpeedTestMetric["rating"]): string {
  if (rating === "good") return "text-emerald-400";
  if (rating === "needs-improvement") return "text-amber-400";
  return "text-red-400";
}

function ratingBadgeClass(rating: SpeedTestMetric["rating"]): string {
  if (rating === "good") return "bg-emerald-500/15 border-emerald-500/30 text-emerald-300";
  if (rating === "needs-improvement") return "bg-amber-500/15 border-amber-500/30 text-amber-300";
  return "bg-red-500/15 border-red-500/30 text-red-300";
}

function ratingLabel(rating: SpeedTestMetric["rating"]): string {
  if (rating === "good") return "Good";
  if (rating === "needs-improvement") return "Needs work";
  return "Slow";
}

function fieldCategoryLabel(category: string | null): string {
  if (!category) return "N/A";
  if (category === "FAST") return "Good";
  if (category === "AVERAGE") return "Needs work";
  if (category === "SLOW") return "Slow";
  return category.replace(/_/g, " ").toLowerCase();
}

function scoreColorClass(score: number): string {
  if (score >= 90) return "text-emerald-400";
  if (score >= 50) return "text-amber-400";
  return "text-red-400";
}

function openBrunoWithSpeedResult(result: SpeedTestResult) {
  const topFix = result.opportunities[0]?.title || "general mobile speed improvements";
  const prefill = `I ran the speed test on ${result.url}. Google mobile score is ${result.performanceScore}/100 (LCP ${result.lcp.displayValue}, CLS ${result.cls.displayValue}, TBT ${result.tbt.displayValue}). Top issue: ${topFix}. What should we fix first?`;
  if (typeof window !== "undefined") {
    (window as any).__sagedoPendingBrunoMessage = prefill;
    window.dispatchEvent(new CustomEvent("sagedo:open-bruno", { detail: { message: prefill } }));
  }
}

export default function PhoneSpeedAuditSection() {
  const [inputUrl, setInputUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<SpeedTestResult | null>(null);
  const [wasCached, setWasCached] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const runAudit = async (targetUrl: string) => {
    const trimmed = targetUrl.trim();
    if (!trimmed) return;

    setIsLoading(true);
    setResult(null);
    setErrorMessage(null);
    setWasCached(false);

    try {
      const resp = await fetch("/api/speed-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });

      const data = (await resp.json().catch(() => null)) as SpeedTestResponse | null;
      if (!data) {
        setErrorMessage("Could not read the speed test response. Please try again in a moment.");
        return;
      }

      if (data.ok) {
        setResult(data.result);
        setWasCached(Boolean(data.cached));
      } else {
        setErrorMessage(data.message || "Could not run the speed test right now. Please try again.");
      }
    } catch {
      setErrorMessage("Connection failed while running the speed test. Please check your internet and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputUrl.trim() || isLoading) return;
    void runAudit(inputUrl);
  };

  const resetAudit = () => {
    setResult(null);
    setErrorMessage(null);
    setWasCached(false);
    setInputUrl("");
  };

  const quickExamples = ["sagedo.in", "wikipedia.org"];

  return (
    <section
      id="speed-audit"
      data-testid="speed-test-section"
      className="py-20 sm:py-28 px-4 sm:px-6 bg-[#04060A] border-b border-white/[0.08] relative overflow-hidden text-white font-sans"
    >
      <div className="absolute top-1/3 left-0 w-80 h-80 bg-red-500/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-10 right-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-[160px] pointer-events-none" />

      <div className="max-w-5xl mx-auto relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/[0.04] border border-white/10 text-neutral-300 text-xs font-mono uppercase tracking-[0.2em] mb-4">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            <span>Live Mobile Speed Test</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight">
            Test your real website speed on mobile.
          </h2>

          <p className="text-base sm:text-lg text-neutral-400 mt-4 max-w-xl mx-auto leading-relaxed font-light">
            Enter your public website address to get a real mobile score, loading timings, and the top three fixes from Google PageSpeed Insights.
          </p>
        </div>

        <div className="p-6 sm:p-10 rounded-3xl bg-[#070A10] border border-white/10 shadow-2xl relative overflow-hidden">
          {!result && !isLoading && (
            <div className="space-y-5">
              <form onSubmit={handleCustomSubmit} className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={inputUrl}
                    onChange={(e) => setInputUrl(e.target.value)}
                    placeholder="https://yourbusiness.com"
                    aria-label="Website address to test"
                    data-testid="speed-test-input"
                    className="w-full px-4 py-3.5 rounded-xl bg-black/60 border border-white/15 text-white text-sm sm:text-base focus:outline-none focus:border-red-500 transition-colors font-mono"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={!inputUrl.trim()}
                  data-testid="speed-test-submit"
                  className="h-13 px-8 bg-red-600 hover:bg-red-500 text-white font-bold text-sm rounded-xl cursor-pointer shrink-0 shadow-lg shadow-red-600/25 transition-all"
                >
                  <Gauge className="w-4 h-4 mr-2" />
                  Run Real Speed Test
                </Button>
              </form>

              {errorMessage && (
                <div
                  role="alert"
                  data-testid="speed-test-error"
                  className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-sm text-amber-100"
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <p>{errorMessage}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    data-testid="speed-test-error-ask-bruno"
                    onClick={() => {
                      const target = inputUrl.trim() || "my website";
                      const prefill = `Can you run a quick speed check on ${target} and tell me what to fix first?`;
                      if (typeof window !== "undefined") {
                        (window as any).__sagedoPendingBrunoMessage = prefill;
                        window.dispatchEvent(new CustomEvent("sagedo:open-bruno", { detail: { message: prefill } }));
                      }
                    }}
                    className="h-9 px-4 bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded-lg shrink-0 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5 mr-1.5" />
                    Ask Bruno
                  </Button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400 font-mono">
                <span>Try a public site:</span>
                {quickExamples.map((domain) => (
                  <button
                    key={domain}
                    type="button"
                    onClick={() => {
                      setInputUrl(domain);
                      void runAudit(domain);
                    }}
                    className="px-3 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-neutral-200 transition-colors cursor-pointer"
                  >
                    {domain}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 pt-3 border-t border-white/[0.06] font-mono">
                <span>No signup needed. 5 tests per hour per network. Results cached for 24 hours.</span>
              </div>
            </div>
          )}

          {isLoading && (
            <div className="py-12 text-center space-y-5" data-testid="speed-test-loading">
              <div className="w-14 h-14 mx-auto rounded-full border-4 border-red-500/20 border-t-red-500 animate-spin flex items-center justify-center">
                <Activity className="w-5 h-5 text-red-400 animate-pulse" />
              </div>
              <div className="space-y-1.5">
                <p className="text-lg font-bold text-white">Running Google PageSpeed Insights (mobile)</p>
                <p className="text-sm text-neutral-400">
                  This takes about 8 to 20 seconds when testing a fresh site.
                </p>
              </div>
            </div>
          )}

          {result && (
            <div className="space-y-6" data-testid="speed-test-result">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-2xl bg-black/40 border border-white/10">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-mono flex-wrap">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <span
                      data-testid="speed-test-source-label"
                      className="text-xs text-neutral-300"
                    >
                      {result.sourceLabel}
                    </span>
                    {wasCached && (
                      <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/15 text-[11px] text-neutral-300">
                        24h cache
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black text-white mt-1 font-mono break-all">
                    {result.url}
                  </h3>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <div className="text-xs text-neutral-400 font-mono">Performance</div>
                    <div
                      data-testid="speed-test-score"
                      className={`text-3xl font-black font-mono ${scoreColorClass(result.performanceScore)}`}
                    >
                      {result.performanceScore}/100
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    onClick={resetAudit}
                    className="h-10 px-3 border-white/15 hover:bg-white/10 text-xs rounded-xl"
                  >
                    <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                    Test Another
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { key: "LCP", metric: result.lcp, hint: "Main content load time" },
                  { key: "FCP", metric: result.fcp, hint: "First text or image shown" },
                  { key: "TBT", metric: result.tbt, hint: "Input delay from scripts" },
                  { key: "CLS", metric: result.cls, hint: "Layout jump while loading" },
                ].map(({ key, metric, hint }) => (
                  <div
                    key={key}
                    className="p-4 rounded-2xl bg-[#090C14] border border-white/10 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-neutral-300">{key}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border font-mono ${ratingBadgeClass(metric.rating)}`}>
                        {ratingLabel(metric.rating)}
                      </span>
                    </div>
                    <div className={`text-2xl font-black font-mono ${ratingTextClass(metric.rating)}`}>
                      {metric.displayValue}
                    </div>
                    <p className="text-[11px] text-neutral-400">{hint}</p>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 text-xs sm:text-sm text-neutral-300">
                {result.fieldData ? (
                  <div className="space-y-2">
                    <p className="font-semibold text-white">
                      Real-user field data (Chrome UX Report):{" "}
                      <span className="text-emerald-300">{fieldCategoryLabel(result.fieldData.overallCategory)}</span>
                    </p>
                    <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs text-neutral-300">
                      {result.fieldData.lcpMs !== null && (
                        <span>LCP {(result.fieldData.lcpMs / 1000).toFixed(1)}s ({fieldCategoryLabel(result.fieldData.lcpCategory)})</span>
                      )}
                      {result.fieldData.inpMs !== null && (
                        <span>INP {Math.round(result.fieldData.inpMs)}ms ({fieldCategoryLabel(result.fieldData.inpCategory)})</span>
                      )}
                      {result.fieldData.cls !== null && (
                        <span>CLS {result.fieldData.cls} ({fieldCategoryLabel(result.fieldData.clsCategory)})</span>
                      )}
                      {result.fieldData.fcpMs !== null && (
                        <span>FCP {(result.fieldData.fcpMs / 1000).toFixed(1)}s ({fieldCategoryLabel(result.fieldData.fcpCategory)})</span>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-neutral-400">
                    Real-user field data: Google does not have enough Chrome visitor data for this site yet, so only lab data is shown above.
                  </p>
                )}
              </div>

              {result.opportunities.length > 0 ? (
                <div className="space-y-3">
                  <h4 className="text-sm font-bold uppercase tracking-wider text-neutral-300 font-mono">
                    Top 3 fixes to make this site faster
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {result.opportunities.map((opp, idx) => (
                      <div
                        key={opp.id}
                        className="p-4 rounded-2xl bg-[#090C14] border border-white/10 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-mono text-amber-300 font-bold">
                            Fix #{idx + 1}
                          </div>
                          <h5 className="text-sm font-bold text-white leading-snug">{opp.title}</h5>
                          <p className="text-xs text-neutral-400 leading-relaxed">{opp.explainer}</p>
                        </div>
                        <div className="text-[11px] font-mono text-emerald-300 pt-2 border-t border-white/[0.06]">
                          {opp.savings}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-3 text-sm text-emerald-100">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <p>Google found no major quick-win speed problems on this mobile check.</p>
                </div>
              )}

              <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h4 className="text-base font-bold text-white">
                    {result.performanceScore >= 85
                      ? "Your mobile speed looks solid."
                      : "Want help fixing the top bottlenecks above?"}
                  </h4>
                  <p className="text-xs sm:text-sm text-neutral-400 mt-1">
                    Ask Bruno to break down these numbers in plain English, or review our fixed-price services.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <Button
                    type="button"
                    data-testid="speed-test-ask-bruno"
                    onClick={() => openBrunoWithSpeedResult(result)}
                    className="h-11 px-5 bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs sm:text-sm rounded-xl cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4 mr-2" />
                    Ask Bruno
                  </Button>
                  <Link href="/services">
                    <Button
                      type="button"
                      variant="outline"
                      data-testid="speed-test-services-cta"
                      className="h-11 px-5 border-white/20 hover:bg-white/10 text-white font-bold text-xs sm:text-sm rounded-xl cursor-pointer"
                    >
                      View Services
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

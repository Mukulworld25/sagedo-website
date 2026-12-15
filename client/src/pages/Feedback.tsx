import { useMemo, useState } from "react";
import { Link } from "wouter";
import { CheckCircle2, MessageSquareText, ShieldCheck, Star, ArrowRight, Loader2 } from "lucide-react";
import { SeoHead } from "@/components/SeoHead";

export default function Feedback() {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [business, setBusiness] = useState("");
  const [city, setCity] = useState("");
  const [rating, setRating] = useState(5);
  const [shortText, setShortText] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const orderId = useMemo(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    return (params.get("order") || params.get("orderId") || "").trim();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!consent) {
      setErrorMsg("Please tick the consent box to allow SAGEDO to review and publish your feedback.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/wall-of-fame", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          role: role.trim(),
          business: business.trim(),
          city: city.trim(),
          rating,
          shortText: shortText.trim(),
          consent,
          website,
          ...(orderId ? { orderId } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Unable to submit feedback. Please check your entries.");
      }
      setSubmittedId(data.id || "submitted");
    } catch (err: any) {
      setErrorMsg(err?.message || "Something went wrong while sending your feedback.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#04060A] text-white pt-24 pb-20 px-4 sm:px-6">
      <SeoHead
        path="/feedback"
        title="Share Client Feedback | SAGEDO Reviews"
        description="Worked with SAGEDO? Share a quick public review of your experience with our team. Published after review with your permission."
        noindex
      />

      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs font-mono uppercase tracking-[0.18em] mb-4">
            <MessageSquareText className="w-3.5 h-3.5 shrink-0" />
            <span>Client Review</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight">
            Share Your Feedback
          </h1>
          <p className="mt-3 text-sm sm:text-base text-neutral-300 leading-relaxed max-w-xl mx-auto">
            Tell other founders what SAGEDO built or fixed for your business. Every review is text-only and verified by our team before going live.
          </p>
        </div>

        {submittedId ? (
          <div
            data-testid="feedback-submitted-card"
            className="rounded-3xl bg-[#0B0F17] border border-emerald-500/40 p-8 sm:p-10 text-center shadow-2xl"
          >
            <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto mb-5">
              <CheckCircle2 className="w-7 h-7 text-emerald-400" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white mb-3">
              Feedback received
            </h2>
            <p className="text-sm sm:text-base text-neutral-300 leading-relaxed mb-7">
              Thank you for sharing your experience. After a quick human verification, approved entries appear on our public Wall of Fame.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/wall-of-fame">
                <div className="h-11 px-6 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all">
                  <span>View Wall of Fame</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </Link>
              <Link href="/">
                <div className="h-11 px-6 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm flex items-center justify-center cursor-pointer transition-all">
                  Back to Home
                </div>
              </Link>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-3xl bg-[#0B0F17] border border-white/10 p-6 sm:p-9 shadow-2xl space-y-5"
          >
            {/* Hidden anti-spam honeypot */}
            <div className="sr-only" aria-hidden="true">
              <label htmlFor="feedback-website">Leave this blank</label>
              <input
                id="feedback-website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="feedback-name" className="block text-xs font-mono uppercase tracking-wider text-neutral-300 mb-2">
                  Your Name *
                </label>
                <input
                  id="feedback-name"
                  name="name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rohan Verma"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#05080E] border border-white/15 text-white placeholder:text-neutral-500 focus:outline-none focus:border-emerald-400 text-sm"
                />
              </div>
              <div>
                <label htmlFor="feedback-role" className="block text-xs font-mono uppercase tracking-wider text-neutral-300 mb-2">
                  Role (Optional)
                </label>
                <input
                  id="feedback-role"
                  name="role"
                  type="text"
                  maxLength={80}
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="e.g. Founder or Director"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#05080E] border border-white/15 text-white placeholder:text-neutral-500 focus:outline-none focus:border-emerald-400 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="feedback-business" className="block text-xs font-mono uppercase tracking-wider text-neutral-300 mb-2">
                  Business Name *
                </label>
                <input
                  id="feedback-business"
                  name="business"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={business}
                  onChange={(e) => setBusiness(e.target.value)}
                  placeholder="e.g. Verma Precision"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#05080E] border border-white/15 text-white placeholder:text-neutral-500 focus:outline-none focus:border-emerald-400 text-sm"
                />
              </div>
              <div>
                <label htmlFor="feedback-city" className="block text-xs font-mono uppercase tracking-wider text-neutral-300 mb-2">
                  City *
                </label>
                <input
                  id="feedback-city"
                  name="city"
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Chandigarh"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#05080E] border border-white/15 text-white placeholder:text-neutral-500 focus:outline-none focus:border-emerald-400 text-sm"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-mono uppercase tracking-wider text-neutral-300 mb-2">
                Rating *
              </span>
              <div className="flex items-center gap-2" role="radiogroup" aria-label="Rating out of 5 stars">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    data-testid={`rating-star-${value}`}
                    onClick={() => setRating(value)}
                    aria-label={`Rate ${value} out of 5 stars`}
                    aria-checked={rating === value}
                    role="radio"
                    className={`h-11 w-11 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                      value <= rating
                        ? "bg-amber-500/20 border-amber-400 text-amber-300"
                        : "bg-[#05080E] border-white/15 text-neutral-500 hover:border-white/30"
                    }`}
                  >
                    <Star className={`w-5 h-5 ${value <= rating ? "fill-amber-400 text-amber-400" : ""}`} />
                  </button>
                ))}
                <span className="ml-2 text-xs font-mono text-neutral-300">{rating}/5</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="feedback-text" className="block text-xs font-mono uppercase tracking-wider text-neutral-300">
                  Your Experience *
                </label>
                <span className="text-[11px] font-mono text-neutral-400">{shortText.length}/500</span>
              </div>
              <textarea
                id="feedback-text"
                name="shortText"
                required
                minLength={10}
                maxLength={500}
                rows={4}
                value={shortText}
                onChange={(e) => setShortText(e.target.value)}
                placeholder="What problem did SAGEDO solve for you, and how fast did it go live?"
                className="w-full p-3.5 rounded-xl bg-[#05080E] border border-white/15 text-white placeholder:text-neutral-500 focus:outline-none focus:border-emerald-400 text-sm leading-relaxed"
              />
            </div>

            <div className="rounded-xl bg-white/[0.03] border border-white/10 px-4 py-3 flex items-center gap-2.5 text-xs text-neutral-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Photo-free feedback: only your name, optional role, business, city, rating, and text are collected. Order values are never published.</span>
            </div>

            <label className="flex items-start gap-3 cursor-pointer select-none pt-1">
              <input
                id="feedback-consent"
                name="consent"
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-white/30 bg-[#05080E] text-emerald-500 focus:ring-emerald-500 shrink-0"
              />
              <span className="text-xs sm:text-sm text-neutral-200 leading-relaxed">
                I give SAGEDO explicit permission to show my name, role, business, city, rating, and review publicly on the Wall of Fame after team review.
              </span>
            </label>

            {errorMsg && (
              <div role="alert" className="rounded-xl bg-red-500/15 border border-red-500/40 px-4 py-3 text-xs sm:text-sm text-red-200">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              data-testid="submit-feedback-button"
              className="w-full h-12 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Submitting Feedback...</span>
                </>
              ) : (
                <>
                  <span>Submit Feedback for Review</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

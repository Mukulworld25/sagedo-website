import React, { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowRight, CheckCircle, Shield, Zap, TrendingUp, Search, MessageCircle, AlertCircle, Clock } from 'lucide-react';
import { trackWhatsAppClick, trackDemoFormSubmit } from '@/hooks/useAnalytics';
import { supabase } from '@/lib/supabase';

const AUDIT_FAQS = [
  {
    q: "What is included in the free 24-hour AI and visibility audit?",
    a: "We inspect your current website (or public business footprint), check basic Google search indexing and on-page titles, review how Google Maps shows your business, and note what AI assistants can read about your brand. You get a clear list of issues and practical next steps."
  },
  {
    q: "What happens if we want SAGEDO to implement the fixes afterward?",
    a: "There is zero obligation to buy. If you want our Mohali team to handle fixes, published prices start at Rs 499 for an SEO Fix (48 hours), Rs 1,500 for Full Visibility Fix (SEO, AEO, and GEO in 72 hours), Rs 2,999 for Google Business Profile Setup (48 hours), and Rs 10,000 for Custom Website Design (7 to 10 days)."
  },
  {
    q: "Do we need a live website before requesting the free AI audit?",
    a: "No. If you do not have a website yet, leave the website URL blank and share your city, Google Maps listing name, or Instagram link. We will review what buyers currently see and outline the clearest starting setup."
  },
  {
    q: "Does SAGEDO work across India or only in Mohali?",
    a: "Our engineering and SEO team is based at Mohali City Centre, Punjab, and serves businesses across Mumbai, Delhi NCR, Bangalore, Hyderabad, Pune, Chandigarh Tricity, and pan-India remotely via WhatsApp and email."
  }
];

const FreeAudit = () => {
  const [formData, setFormData] = useState({
    name: '',
    businessName: '',
    city: '',
    websiteUrl: '',
    biggestChallenge: 'seo_visibility',
    whatsappNumber: '',
    email: ''
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const pageTitle = "Free AI Audit & Business Visibility Check | SAGEDO";
  const pageDescription = "Get a free AI website, SEO, and Google Business audit in 24 hours. See how it works, what we need, FAQ, and request yours online.";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    const payload = {
      name: formData.name.trim() || formData.businessName.trim(),
      business_name: formData.businessName.trim(),
      city: formData.city.trim() || 'India',
      whatsapp: formData.whatsappNumber.trim(),
      email: formData.email.trim() || null,
      website: formData.websiteUrl.trim() || null,
      interests: ['Free AI Audit', formData.biggestChallenge],
      note: `Requested via /free-audit (primary bottleneck: ${formData.biggestChallenge})`,
      consent: true
    };

    try {
      const res = await fetch('/api/free-demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const { error: sbError } = await supabase.from('demo_requests').insert([payload]);
        if (sbError) {
          throw new Error(sbError.message || 'Could not submit request. Please try WhatsApp below.');
        }
      }

      trackDemoFormSubmit({
        business_name: payload.business_name,
        city: payload.city,
        interests_count: payload.interests.length
      });
      setIsSuccess(true);
    } catch (error: any) {
      console.error('Free audit submission error:', error);
      setErrorMessage(error?.message || 'Network error. Please retry or message us on WhatsApp.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  return (
    <>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href="https://sagedo.in/free-audit" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={pageDescription} />
        <meta property="og:url" content="https://sagedo.in/free-audit" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={pageTitle} />
        <meta name="twitter:description" content={pageDescription} />
      </Helmet>

      <main className="min-h-screen bg-[#09090b] text-white pt-24 pb-20">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="flex flex-col lg:flex-row gap-14 items-start mb-16">
            {/* Left Column: Honest Audit Overview */}
            <div className="flex-1 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 text-xs font-semibold">
                <Search className="w-3.5 h-3.5" />
                Based in Mohali · Remote 24-Hour Review Across India
              </div>

              <h1 className="text-4xl lg:text-5xl font-black font-outfit leading-tight">
                Free AI Audit &amp;{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-rose-500 to-orange-400">
                  Business Visibility Check
                </span>
              </h1>

              <p className="text-lg text-zinc-400 leading-relaxed">
                Send us your business details and get a clear, plain-English audit of your website SEO, Google Maps readiness, AI search visibility, and inquiry capture in 24 hours. No automated spam PDF, no upfront payment, and no pushy sales calls.
              </p>

              <div className="space-y-4 pt-4 border-t border-zinc-800">
                <h2 className="text-xl font-bold text-white">How the Free AI Audit Works</h2>
                <ul className="space-y-3 text-sm text-zinc-300">
                  <li className="flex items-start gap-3">
                    <TrendingUp className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                    <span><strong>1. Technical SEO &amp; Indexing Check:</strong> We check crawlability, page titles, meta descriptions, mobile load behavior, and broken structured data on your site.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Zap className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                    <span><strong>2. Google Maps &amp; AI Assistant Visibility (AEO &amp; GEO):</strong> We inspect how clearly Google Search, Google Business Profile, and AI assistants can read your offers, city coverage, and contact phone number.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Clock className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                    <span><strong>3. 24-Hour WhatsApp Delivery &amp; Action Options:</strong> Within 24 hours, a human engineer in Mohali sends your priority fix checklist so you can apply updates yourself or pick a fixed-price SAGEDO service starting at Rs 499.</span>
                  </li>
                </ul>
              </div>

              <div className="p-5 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-2">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Shield className="w-4 h-4 text-emerald-400" />
                  What We Need from You to Run the Audit
                </h2>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  To prepare an accurate audit, we only need your business name, city, active website URL (or social/Maps link if you do not have a site yet), primary goal, and the WhatsApp number where you want the 24-hour summary sent. We never ask for passwords or card details during a free audit.
                </p>
              </div>
            </div>

            {/* Right Column: Lead Form */}
            <div className="w-full lg:w-[460px] shrink-0">
              <div className="bg-[#18181b] border border-zinc-800 rounded-2xl p-8 shadow-2xl">
                {isSuccess ? (
                  <div className="py-8 text-center space-y-4">
                    <div className="w-16 h-16 bg-emerald-500/20 text-emerald-500 rounded-full flex items-center justify-center mx-auto">
                      <CheckCircle className="w-8 h-8" />
                    </div>
                    <h2 className="text-2xl font-bold text-white">Audit Request Received</h2>
                    <p className="text-sm text-zinc-400">
                      Our team will review your business details and message you on WhatsApp within 24 hours.
                    </p>
                    <a
                      href={`https://wa.me/916284925684?text=${encodeURIComponent(`Hi SAGEDO, I just requested my Free AI Audit for ${formData.businessName}.`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackWhatsAppClick('free_audit_success_direct')}
                      className="inline-flex items-center gap-2 mt-3 px-6 py-3 rounded-xl bg-green-600 hover:bg-green-700 text-white font-semibold transition-colors text-sm"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Open WhatsApp Thread
                    </a>
                  </div>
                ) : (
                  <>
                    <div className="mb-6">
                      <h2 className="text-2xl font-bold text-white mb-1">Request Free AI Audit</h2>
                      <p className="text-sm text-zinc-400">24-hour turnaround. Zero cost or obligation.</p>
                    </div>

                    {errorMessage && (
                      <div className="mb-5 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm space-y-2">
                        <div className="flex items-center gap-2 font-semibold">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{errorMessage}</span>
                        </div>
                        <a
                          href={`https://wa.me/916284925684?text=${encodeURIComponent(`Hi SAGEDO, I would like a free AI audit for ${formData.businessName || 'my business'}.`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => trackWhatsAppClick('free_audit_error_fallback')}
                          className="inline-flex items-center gap-1.5 text-xs text-green-400 underline font-semibold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> Message SAGEDO directly on WhatsApp
                        </a>
                      </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div className="space-y-1.5">
                        <label htmlFor="name" className="text-sm font-medium text-zinc-300">Your Name *</label>
                        <Input
                          id="name"
                          name="name"
                          value={formData.name}
                          onChange={handleChange}
                          required
                          className="bg-zinc-900 border-zinc-700 text-white placeholder:text-zinc-600 focus-visible:ring-rose-500"
                          placeholder="Your full name"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="businessName" className="text-sm font-medium text-zinc-300">Business Name *</label>
                        <Input
                          id="businessName"
                          name="businessName"
                          value={formData.businessName}
                          onChange={handleChange}
                          required
                          className="bg-zinc-900 border-zinc-700 text-white placeholder:text-zinc-600 focus-visible:ring-rose-500"
                          placeholder="e.g. Sharma Dental Clinic"
                        />
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label htmlFor="city" className="text-sm font-medium text-zinc-300">City *</label>
                          <Input
                            id="city"
                            name="city"
                            value={formData.city}
                            onChange={handleChange}
                            required
                            className="bg-zinc-900 border-zinc-700 text-white placeholder:text-zinc-600 focus-visible:ring-rose-500"
                            placeholder="e.g. Mumbai, Mohali"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label htmlFor="whatsappNumber" className="text-sm font-medium text-zinc-300">WhatsApp Number *</label>
                          <Input
                            id="whatsappNumber"
                            name="whatsappNumber"
                            type="tel"
                            value={formData.whatsappNumber}
                            onChange={handleChange}
                            required
                            className="bg-zinc-900 border-zinc-700 text-white placeholder:text-zinc-600 focus-visible:ring-rose-500"
                            placeholder="+91 98765 43210"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="websiteUrl" className="text-sm font-medium text-zinc-300">Website or Google Maps URL</label>
                        <Input
                          id="websiteUrl"
                          name="websiteUrl"
                          type="text"
                          value={formData.websiteUrl}
                          onChange={handleChange}
                          className="bg-zinc-900 border-zinc-700 text-white placeholder:text-zinc-600 focus-visible:ring-rose-500"
                          placeholder="https://example.com (optional)"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="biggestChallenge" className="text-sm font-medium text-zinc-300">Primary Audit Focus *</label>
                        <select
                          id="biggestChallenge"
                          name="biggestChallenge"
                          value={formData.biggestChallenge}
                          onChange={handleChange}
                          required
                          className="flex h-10 w-full rounded-md border bg-zinc-900 border-zinc-700 px-3 py-2 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                        >
                          <option value="seo_visibility">Google Search &amp; AI Visibility (SEO / AEO / GEO)</option>
                          <option value="google_maps">Google Business Profile &amp; Local Maps</option>
                          <option value="website_speed">Website Speed &amp; Conversion Drop-offs</option>
                          <option value="whatsapp_automation">WhatsApp Lead Auto-Reply &amp; Follow-up</option>
                        </select>
                      </div>

                      <Button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full bg-rose-500 hover:bg-rose-600 text-white font-semibold flex items-center justify-center gap-2 h-12"
                      >
                        {isSubmitting ? 'Sending Audit Request...' : 'Request Free AI Audit'}
                        {!isSubmitting && <ArrowRight className="w-4 h-4" />}
                      </Button>
                    </form>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Transparent Pricing & FAQ Section */}
          <div className="grid md:grid-cols-2 gap-8 pt-10 border-t border-zinc-800">
            <div className="p-7 rounded-2xl bg-zinc-900/50 border border-zinc-800 space-y-4">
              <h2 className="text-2xl font-bold text-white">Timelines and Optional Paid Next Steps</h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Your initial AI audit and visibility notes are always free and delivered in 24 hours. If you decide to fix gaps with SAGEDO rather than doing them in-house, all rates follow our published catalog:
              </p>
              <ul className="space-y-2.5 text-sm text-zinc-300">
                <li><strong>SEO Fix (Rs 499):</strong> 48-hour fix for top on-page and indexing issues.</li>
                <li><strong>WhatsApp Auto-Reply Setup (Rs 999):</strong> Lead workflow ready in 24h; go-live depends on Meta approval.</li>
                <li><strong>Full Visibility Fix (Rs 1,500):</strong> SEO, AEO, and GEO cleanup completed in 72 hours.</li>
                <li><strong>Google Business Profile Setup (Rs 2,999):</strong> Category, copy, and verification guidance in 48 hours.</li>
                <li><strong>Custom Website Design (Rs 10,000) / LaunchPad Starter (Rs 15,000):</strong> Delivered in 7 to 10 days.</li>
              </ul>
            </div>

            <div className="space-y-4">
              <h2 className="text-2xl font-bold text-white">Frequently Asked Questions</h2>
              {AUDIT_FAQS.map((item) => (
                <div key={item.q} className="p-5 rounded-2xl bg-zinc-900/50 border border-zinc-800">
                  <h3 className="text-base font-bold text-white mb-1.5">{item.q}</h3>
                  <p className="text-sm text-zinc-400 leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </>
  );
};

export default FreeAudit;

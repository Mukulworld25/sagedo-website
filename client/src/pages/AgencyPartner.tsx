import { Helmet } from 'react-helmet-async';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Shield, Zap, MessageCircle, Lock, Users, ArrowRight, Clock, Layers } from 'lucide-react';
import { WhatsAppIcon } from '@/components/icons/PlatformIcons';

const WHITE_LABEL_FAQS = [
  {
    q: "How does your NDA white-label workflow protect our agency clients?",
    a: "We sign a mutual NDA before reviewing any client brief. All repositories, staging links, docs, and handovers carry zero SAGEDO branding. Your agency keeps direct control of client communication, contracts, and billing."
  },
  {
    q: "Where is your engineering team based and how do you coordinate?",
    a: "SAGEDO operates out of Mohali, Punjab (Chandigarh Tricity) and serves agencies across Mumbai, Delhi NCR, Bangalore, Hyderabad, Pune, and pan-India remotely via WhatsApp, video check-ins, and shared task boards."
  },
  {
    q: "What turnaround times and starting prices do partners get?",
    a: "Technical SEO fixes (Rs 499), Google Business Profile setups (Rs 2,999), and Full Visibility SEO + AEO + GEO packages (Rs 1,500) turn around in 48 to 72 hours. Custom websites (from Rs 10,000) and LaunchPad builds (Rs 15,000 to Rs 50,000) deliver in 7 to 18 days, while cross-platform mobile apps (Rs 75,000) deliver in 21 to 45 days."
  },
  {
    q: "What do you need from our agency before kickoff?",
    a: "Send the approved scope summary, brand assets (logo, color codes, fonts), sample copy or reference links, and access details when deployment begins. Every build includes structured milestone previews before handover."
  }
];

export default function AgencyPartner() {
  const title = "White Label Digital Marketing Agency India | SAGEDO";
  const description = "NDA-backed white-label web, SEO, mobile app, and AI automation build partner for agencies in India. Remote Mohali team, fixed INR pricing.";

  return (
    <>
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href="https://sagedo.in/agency-partner" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content="https://sagedo.in/agency-partner" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
      </Helmet>

      <main className="min-h-screen bg-[#09090b] text-white pt-24 pb-16">
        <div className="container mx-auto px-4 max-w-6xl">

          {/* Hero Section */}
          <div className="text-center max-w-4xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 text-sm font-medium mb-6">
              <Users className="w-4 h-4" />
              White Label Agency Partner Program
            </div>

            <h1 className="text-4xl lg:text-6xl font-black leading-tight mb-6">
              We Build It.{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-cyan-400">
                You Brand It.
              </span>
            </h1>

            <p className="text-xl text-zinc-400 max-w-2xl mx-auto mb-8">
              Scale your agency with an NDA-protected remote engineering and SEO execution arm based in Mohali, serving digital marketing agencies across India. Your client stays yours at every step.
            </p>

            <a
              href="https://wa.me/916284925684?text=Hi%20SAGEDO%2C%20I%20run%20an%20agency%20and%20want%20to%20discuss%20white-label%20partnership."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block max-w-full"
            >
              <Button size="lg" variant="whatsapp" className="w-full sm:w-auto max-w-full h-auto min-h-14 py-3.5 px-5 sm:px-8 text-base sm:text-lg font-semibold rounded-xl gap-2 whitespace-normal text-center leading-snug">
                <WhatsAppIcon className="w-5 h-5 text-white shrink-0" />
                <span>Discuss White-Label Partnership on WhatsApp</span>
                <ArrowRight className="w-5 h-5 shrink-0" />
              </Button>
            </a>
          </div>

          {/* How It Works & Timelines */}
          <div className="mb-16">
            <h2 className="text-3xl font-bold text-center mb-10">How the White-Label Partnership Works</h2>
            <div className="grid md:grid-cols-3 gap-8">
              <div className="p-8 rounded-2xl bg-zinc-900 border border-zinc-800">
                <div className="w-12 h-12 rounded-2xl bg-blue-500/10 flex items-center justify-center mb-4">
                  <MessageCircle className="w-6 h-6 text-blue-400" />
                </div>
                <h3 className="text-xl font-bold mb-3">1. NDA and Brief Handover</h3>
                <p className="text-zinc-400 text-sm leading-relaxed">
                  Share your client scope via WhatsApp or email after signing our mutual NDA. Tell us the target business type, pages or workflows required, and deadline so we lock a fixed INR build quote upfront.
                </p>
              </div>

              <div className="p-8 rounded-2xl bg-zinc-900 border border-zinc-800">
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 flex items-center justify-center mb-4">
                  <Zap className="w-6 h-6 text-cyan-400" />
                </div>
                <h3 className="text-xl font-bold mb-3">2. Fast Remote Execution</h3>
                <p className="text-zinc-400 text-sm leading-relaxed">
                  Our Mohali AI + human team delivers SEO fixes in 48 hours, Google Business Profile setup in 48 hours, custom business websites in 7 to 10 days, WhatsApp bots in 5 to 7 days, and mobile apps in 21 to 45 days.
                </p>
              </div>

              <div className="p-8 rounded-2xl bg-zinc-900 border border-zinc-800">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center mb-4">
                  <Layers className="w-6 h-6 text-emerald-400" />
                </div>
                <h3 className="text-xl font-bold mb-3">3. Clean White-Label Delivery</h3>
                <p className="text-zinc-400 text-sm leading-relaxed">
                  Receive neutral staging previews, clean source repositories, and unbranded QA reports ready to present under your agency name. Set your own retail pricing while keeping every client relationship in-house.
                </p>
              </div>
            </div>
          </div>

          {/* What We Need & Transparent Benchmarks */}
          <div className="grid md:grid-cols-2 gap-8 mb-16">
            <div className="p-8 rounded-2xl bg-zinc-900/60 border border-zinc-800">
              <h2 className="text-2xl font-bold mb-4">What We Need from Your Agency to Start</h2>
              <ul className="space-y-3 text-sm text-zinc-300">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-1" />
                  <span>One-page client brief covering target city, core offer, and desired pages or integrations.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-1" />
                  <span>Brand assets (logo files, color palette, photos) and approved service copy if available.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-1" />
                  <span>Domain DNS or hosting/store access at launch time, or neutral preview deployment first.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-1" />
                  <span>One agency point of contact for fast feedback on WhatsApp so approvals stay moving.</span>
                </li>
              </ul>
            </div>

            <div className="p-8 rounded-2xl bg-zinc-900/60 border border-zinc-800">
              <h2 className="text-2xl font-bold mb-4">Partner Standards and Published Scope</h2>
              <div className="space-y-4 text-sm text-zinc-300">
                <div className="flex gap-3">
                  <Lock className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                  <p><strong>Zero Client Poaching:</strong> SAGEDO operates strictly behind your brand and never contacts your end client directly.</p>
                </div>
                <div className="flex gap-3">
                  <Clock className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                  <p><strong>Clear Fixed INR Scope:</strong> Published public benchmarks range from SEO Fix (Rs 499) and GBP Setup (Rs 2,999) to Custom Websites (Rs 10,000), LaunchPad Builds (Rs 15,000 to Rs 50,000), and Mobile Apps (Rs 75,000).</p>
                </div>
                <div className="flex gap-3">
                  <Shield className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <p><strong>Refund Protection:</strong> Backed by SAGEDO milestone quality checks and our published refund policy before final sign-off.</p>
                </div>
              </div>
            </div>
          </div>

          {/* What We Build */}
          <div className="mb-16">
            <h2 className="text-3xl font-bold text-center mb-10">White-Label Services We Build for Your Clients</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 max-w-5xl mx-auto">
              {[
                "SEO, AEO & GEO Fixes",
                "Google Business Profile Setup",
                "Custom Business Websites",
                "WhatsApp Auto-Reply & Bots",
                "React Native Mobile Apps",
                "Zero-Seat Custom CRMs",
                "Landing Pages & Funnels",
                "Monthly Site & SEO Care"
              ].map((service) => (
                <div key={service} className="flex items-center gap-3 p-4 rounded-xl bg-zinc-900 border border-zinc-800">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span className="font-medium text-sm">{service}</span>
                </div>
              ))}
            </div>
          </div>

          {/* FAQ */}
          <div className="mb-16 max-w-4xl mx-auto">
            <h2 className="text-3xl font-bold text-center mb-8">Frequently Asked Questions</h2>
            <div className="space-y-4">
              {WHITE_LABEL_FAQS.map((item) => (
                <div key={item.q} className="p-6 rounded-2xl bg-zinc-900/70 border border-zinc-800">
                  <h3 className="text-lg font-bold mb-2 text-white">{item.q}</h3>
                  <p className="text-sm text-zinc-400 leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          </div>

        </div>
      </main>
    </>
  );
}

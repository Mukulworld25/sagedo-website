import React, { Suspense, useState } from "react";
import { Link } from "wouter";
import { Mail, Phone, MessageSquare } from "lucide-react";
import { WhatsAppIcon, InstagramIcon, LinkedInIcon, YouTubeIcon, GooglePlayIcon } from "@/components/icons/PlatformIcons";
import { CONTACT } from "@shared/contact";

const LazyFeedbackDialog = React.lazy(() =>
  import("./FeedbackDialog").then((m) => ({ default: m.FeedbackDialog }))
);

export default function Footer() {
  const [loadFeedback, setLoadFeedback] = useState(false);

  return (
    <footer className="mt-20 border-t border-border/20 bg-neutral-900 relative overflow-hidden text-white">
      {/* Background Subtle Logo Watermark */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="absolute w-64 h-64 bg-primary/20 rounded-full blur-[120px]" />
        <img
          src="/sagedo_logo_sm.webp"
          alt=""
          width={320}
          height={320}
          loading="lazy"
          decoding="async"
          className="relative w-[320px] h-[320px] object-contain opacity-[0.05]"
          style={{ filter: 'contrast(1.2)' }}
        />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8 relative z-10">
        {/* Main 4-Column Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 mb-10">

          {/* Column 1: Brand & Credibility */}
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <img
                src="/sagedo_logo_sm.webp"
                alt="SAGEDO"
                width={36}
                height={36}
                loading="lazy"
                decoding="async"
                className="w-9 h-9 rounded-full object-cover border border-neutral-800 shadow-sm"
              />
              <span className="text-xl font-bold tracking-tight text-white">SAGEDO</span>
            </div>

            <p className="text-sm text-neutral-400 leading-relaxed">
              India's Sovereign Revenue &amp; AI Execution Partner. We build, verify, and automate your end-to-end growth infrastructure.
            </p>

            {/* Compact Trustpilot Link */}
            <div className="pt-1">
              <a
                href="https://www.trustpilot.com/review/sagedo.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 sm:min-h-0 sm:px-3 sm:py-1 rounded-full bg-neutral-950/80 hover:bg-neutral-950 border border-neutral-800 text-xs text-neutral-300 hover:text-white transition-all group"
                aria-label="Review SAGEDO on Trustpilot"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="#00b67a" aria-hidden="true" className="shrink-0">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
                <span className="text-neutral-400 group-hover:text-neutral-300 transition-colors">Review us on Trustpilot</span>
              </a>
            </div>

            <div className="text-xs text-neutral-400/90 space-y-1 leading-relaxed">
              <p><strong className="text-neutral-300">Office:</strong> {CONTACT.address}</p>
              <p className="flex flex-wrap items-center gap-1 pt-0.5">
                <span className="text-neutral-300 font-medium">MSME (Udyam) Reg:</span>{' '}
                <a
                  href="https://udyamregistration.gov.in/Udyam_Verify.aspx"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center min-h-[44px] py-2 sm:min-h-0 sm:py-0 text-emerald-400 hover:text-emerald-300 font-mono transition-colors"
                  title="Verify Udyam Registration on Government Portal"
                >
                  UDYAM-HP-04-0042175
                </a>
              </p>
            </div>

            {/* Monochrome Social & Contact Icons - 44px on mobile */}
            <div className="flex items-center gap-2 sm:gap-1.5 pt-1 flex-wrap">
              <a
                href={`mailto:${CONTACT.email}`}
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 p-3 sm:p-1.5 flex items-center justify-center rounded-xl sm:rounded-lg bg-neutral-800/80 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-700/40 hover:border-neutral-600 transition-colors"
                title={`Email ${CONTACT.email}`}
              >
                <Mail className="w-4 h-4" />
              </a>
              <a
                href={CONTACT.telHref}
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 p-3 sm:p-1.5 flex items-center justify-center rounded-xl sm:rounded-lg bg-neutral-800/80 hover:bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-700/40 hover:border-neutral-600 transition-colors"
                title={`Phone ${CONTACT.phone}`}
              >
                <Phone className="w-4 h-4" />
              </a>
              <a
                href={CONTACT.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="WhatsApp Direct"
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 p-3 sm:p-1.5 flex items-center justify-center rounded-xl sm:rounded-lg bg-neutral-800/80 hover:bg-[#25D366]/10 text-neutral-400 hover:text-[#25D366] border border-neutral-700/40 hover:border-[#25D366]/40 transition-colors"
              >
                <WhatsAppIcon className="w-4 h-4" />
              </a>
              <a
                href="https://www.linkedin.com/company/sagedo-in/"
                target="_blank"
                rel="noopener noreferrer"
                title="LinkedIn"
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 p-3 sm:p-1.5 flex items-center justify-center rounded-xl sm:rounded-lg bg-neutral-800/80 hover:bg-[#0A66C2]/10 text-neutral-400 hover:text-[#0A66C2] border border-neutral-700/40 hover:border-[#0A66C2]/40 transition-colors"
              >
                <LinkedInIcon className="w-4 h-4" />
              </a>
              <a
                href="https://www.youtube.com/@SageDo-Ai"
                target="_blank"
                rel="noopener noreferrer"
                title="YouTube"
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 p-3 sm:p-1.5 flex items-center justify-center rounded-xl sm:rounded-lg bg-neutral-800/80 hover:bg-[#FF0000]/10 text-neutral-400 hover:text-[#FF0000] border border-neutral-700/40 hover:border-[#FF0000]/40 transition-colors"
              >
                <YouTubeIcon className="w-4 h-4" />
              </a>
              <a
                href="https://www.instagram.com/sagedoai00/"
                target="_blank"
                rel="noopener noreferrer"
                title="Instagram"
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 p-3 sm:p-1.5 flex items-center justify-center rounded-xl sm:rounded-lg bg-neutral-800/80 hover:bg-[#E1306C]/10 text-neutral-400 hover:text-[#E1306C] border border-neutral-700/40 hover:border-[#E1306C]/40 transition-colors"
              >
                <InstagramIcon className="w-4 h-4" />
              </a>
              <a
                href="https://play.google.com/store/apps/details?id=com.sagedo.app"
                target="_blank"
                rel="noopener noreferrer"
                title="Google Play Store"
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 p-3 sm:p-1.5 flex items-center justify-center rounded-xl sm:rounded-lg bg-neutral-800/80 hover:bg-[#00E676]/10 text-neutral-400 hover:text-[#00E676] border border-neutral-700/40 hover:border-[#00E676]/40 transition-colors"
              >
                <GooglePlayIcon className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Column 2: Solutions */}
          <div>
            <h4 className="font-semibold text-white mb-4 tracking-wide text-sm uppercase text-neutral-300">Solutions</h4>
            <ul className="footer-link-list space-y-2.5 text-sm">
              <li>
                <a href="/google-business-profile-setup.html">
                  <span className="text-neutral-400 hover:text-white transition-colors cursor-pointer">SEO / GEO / AEO Optimization</span>
                </a>
              </li>
              <li>
                <a href="/website-development-india.html">
                  <span className="text-neutral-400 hover:text-white transition-colors cursor-pointer">Business Website Development</span>
                </a>
              </li>
              <li>
                <Link href="/custom-crm-development-chandigarh">
                  <span className="text-neutral-400 hover:text-white transition-colors cursor-pointer">Custom Zero-Seat CRM</span>
                </Link>
              </li>
              <li>
                <Link href="/services#packages">
                  <span className="text-neutral-400 hover:text-white transition-colors cursor-pointer">Sovereign Revenue Engine™</span>
                </Link>
              </li>
              <li>
                <Link href="/free-demo">
                  <span className="text-neutral-400 hover:text-white transition-colors cursor-pointer">Get Your Free Preview</span>
                </Link>
              </li>
              <li>
                <Link href="/partners">
                  <span className="text-neutral-400 hover:text-white transition-colors cursor-pointer">Partner Network (CAs, Firms &amp; Providers)</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Company */}
          <div>
            <h4 className="font-semibold text-white mb-4 tracking-wide text-sm uppercase text-neutral-300">Company</h4>
            <ul className="footer-link-list space-y-2.5 text-sm">
              <li>
                <Link href="/about">
                  <span className="text-neutral-400 hover:text-white transition-colors cursor-pointer">About Us</span>
                </Link>
              </li>
              <li>
                <Link href="/book-call">
                  <span className="text-neutral-400 hover:text-white transition-colors cursor-pointer">Book a Strategy Call</span>
                </Link>
              </li>
              <li>
                <Link href="/login">
                  <span className="text-neutral-400 hover:text-white transition-colors cursor-pointer">Client &amp; Partner Portal</span>
                </Link>
              </li>
              <li>
                <Link href="/careers">
                  <span className="text-neutral-400 hover:text-white transition-colors cursor-pointer">Careers</span>
                </Link>
              </li>
              <li>
                <Link href="/contact">
                  <span className="text-neutral-400 hover:text-white transition-colors cursor-pointer">Contact</span>
                </Link>
              </li>
              <li className="pt-1">
                {loadFeedback ? (
                  <Suspense fallback={null}>
                    <LazyFeedbackDialog defaultOpen />
                  </Suspense>
                ) : (
                  <button
                    type="button"
                    onClick={() => setLoadFeedback(true)}
                    className="inline-flex items-center px-3 py-1.5 rounded-md text-xs font-medium text-muted-foreground hover:text-primary min-h-[44px] sm:min-h-0 transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4 mr-2" />
                    Give Feedback
                  </button>
                )}
              </li>
            </ul>
          </div>

          {/* Column 4: Legal & Locations */}
          <div>
            <h4 className="font-semibold text-white mb-4 tracking-wide text-sm uppercase text-neutral-300">Legal &amp; Coverage</h4>
            <ul className="footer-link-list space-y-2.5 text-sm">
              <li>
                <Link href="/privacy-policy">
                  <span className="text-neutral-400 hover:text-white transition-colors cursor-pointer">Privacy Policy</span>
                </Link>
              </li>
              <li>
                <Link href="/terms-of-service">
                  <span className="text-neutral-400 hover:text-white transition-colors cursor-pointer">Terms of Service</span>
                </Link>
              </li>
              <li>
                <Link href="/refund-policy">
                  <span className="text-neutral-400 hover:text-white transition-colors cursor-pointer">Refund, Cancellation &amp; Delivery Policy</span>
                </Link>
              </li>
              <li>
                <Link href="/grievance-officer">
                  <span className="text-neutral-400 hover:text-white transition-colors cursor-pointer">Grievance Officer</span>
                </Link>
              </li>
              <li className="pt-1">
                <Link href="/locations">
                  <span className="text-emerald-400/90 hover:text-emerald-300 font-medium transition-colors cursor-pointer flex items-center gap-1">
                    <span>Regional Locations &amp; Hubs</span>
                    <span>→</span>
                  </span>
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Resource & Guide Links (zero orphan coverage) */}
        <div className="pt-6 pb-5 border-t border-border/20 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-neutral-400">
          <Link href="/build-my-site"><span className="hover:text-white transition-colors cursor-pointer">Build Website Draft</span></Link>
          <Link href="/wall-of-fame"><span className="hover:text-white transition-colors cursor-pointer">Wall of Fame</span></Link>
          <Link href="/feedback"><span className="hover:text-white transition-colors cursor-pointer">Share Feedback</span></Link>
          <Link href="/visibility"><span className="hover:text-white transition-colors cursor-pointer">Maps &amp; AI Visibility</span></Link>
          <Link href="/about-founder"><span className="hover:text-white transition-colors cursor-pointer">Founder: Mukul Dhiman</span></Link>
          <Link href="/faq"><span className="hover:text-white transition-colors cursor-pointer">FAQ</span></Link>
          <Link href="/blog"><span className="hover:text-white transition-colors cursor-pointer">Blog &amp; Case Studies</span></Link>
          <Link href="/tools/ai-readiness-check"><span className="hover:text-white transition-colors cursor-pointer">AI Readiness Check</span></Link>
          <Link href="/agency-partner"><span className="hover:text-white transition-colors cursor-pointer">White-Label Partners</span></Link>
          <Link href="/industries/coaching-institutes"><span className="hover:text-white transition-colors cursor-pointer">Coaching Institutes</span></Link>
          <Link href="/industries/clinics"><span className="hover:text-white transition-colors cursor-pointer">Clinics</span></Link>
          <Link href="/industries/advisory-firms"><span className="hover:text-white transition-colors cursor-pointer">Advisory &amp; CA Firms</span></Link>
          <Link href="/industries/boutiques-retail"><span className="hover:text-white transition-colors cursor-pointer">Shops &amp; Boutiques</span></Link>
          <Link href="/industries/manufacturers-wholesalers"><span className="hover:text-white transition-colors cursor-pointer">Factories &amp; Wholesalers</span></Link>
          <a href="/new-business-setup-india.html" className="hover:text-white transition-colors">New Business Setup</a>
          <a href="/llm-info.html" className="hover:text-white transition-colors">AI Dossier</a>
          <a href="/llms.txt" className="hover:text-white transition-colors">llms.txt</a>
        </div>

        {/* Sleek Bottom Bar */}
        <div className="pt-6 border-t border-border/20">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-neutral-400">
            <div className="flex items-center gap-2 flex-wrap text-center md:text-left">
              <span>© 2026 SAGEDO. All rights reserved.</span>
              <span className="hidden sm:inline opacity-30">•</span>
              <span className="text-neutral-400/80">Speed of AI. Precision of Humans.</span>
            </div>

            <div className="flex items-center gap-4 flex-wrap justify-center">
              <span>Made with ❤️ in India 🇮🇳</span>
              <span className="opacity-30">•</span>
              <span className="text-neutral-400/70">
                🔒 Payments secured by Razorpay (RBI Authorized)
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

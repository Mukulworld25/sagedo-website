import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Menu, X, Sparkles, ExternalLink, Settings, MessageSquare, ArrowRight } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/PlatformIcons";
import { useState, useEffect } from "react";
import { trackWhatsAppClick } from "@/hooks/useAnalytics";
import { useAuth } from "@/hooks/useAuth";

interface NavItem {
  href: string;
  label: string;
  subtitle: string;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/get-found", label: "Get Found", subtitle: "Visibility" },
  { href: "/get-customers", label: "Get Customers", subtitle: "Selling" },
  { href: "/run-smoothly", label: "Run Smoothly", subtitle: "Operations and CRM" },
  { href: "/be-remembered", label: "Be Remembered", subtitle: "Brand" },
  { href: "/stop-the-leaks", label: "Stop the Leaks", subtitle: "Leaks" },
  { href: "/wall-of-fame", label: "Wall of Fame", subtitle: "Proof" },
  { href: "/about", label: "About", subtitle: "About" },
  { href: "/partners", label: "Partners", subtitle: "Partnerships" },
  { href: "/careers", label: "Careers", subtitle: "Careers" },
];

export default function Navigation() {
  const [location] = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const { isAuthenticated, isLoading, user } = useAuth();

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch (e) {
      console.warn('Logout API call failed:', e);
    }
    localStorage.removeItem('sagedo_auth_user');
    sessionStorage.removeItem('sagedo_onboarding_skipped');
    window.location.href = '/';
  };

  // Scroll detection for dynamic glassmorphic backdrop
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location]);

  // AI Templates link - only shown to logged in users
  const AI_TEMPLATES_LINK = "https://chatgpt.com/g/g-690c95a9e7dc8191b0338671195897a2-prompt-generator";

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 h-16">
      {/* Background logo watermark */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 opacity-[0.02]">
          <img
            src="/sagedo_logo_sm.webp"
            alt=""
            width={128}
            height={128}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-contain"
          />
        </div>
      </div>

      {/* Dynamic Glass navbar: fixed h-16 height so zero CLS */}
      <div
        className={`relative h-16 transition-colors duration-300 ${
          isScrolled
            ? "backdrop-blur-xl bg-neutral-950/85 border-b border-white/[0.08] shadow-[0_8px_30px_rgba(0,0,0,0.55)]"
            : "bg-[#09090b]/95 border-b border-neutral-800/60 shadow-md"
        }`}
      >
        {/* Subtle accent highlight line at top */}
        <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-primary/40 to-transparent" />

        <div className="max-w-[1440px] mx-auto px-2.5 sm:px-4 h-full">
          <div className="flex items-center justify-between gap-1.5 h-16">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-1.5 group min-h-[44px] py-1 shrink-0">
              <div className="relative">
                <span className="text-xl font-black tracking-tight">
                  <span className="bg-gradient-to-r from-neutral-100 via-primary to-neutral-200 bg-clip-text text-transparent bg-[length:200%_auto] animate-shimmer">
                    SAGE
                  </span>
                  <span className="text-foreground">DO</span>
                </span>
              </div>
              <span className="text-[10px] text-muted-foreground font-semibold tracking-wider hidden 2xl:inline-block opacity-80 px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-800">
                AI
              </span>
            </Link>

            {/* Desktop Navigation (9 required items with hover original-word subtitle pill) */}
            <div className="hidden xl:flex items-center gap-0.5 bg-neutral-900/50 p-1 rounded-xl border border-white/[0.05] backdrop-blur-sm">
              {NAV_ITEMS.map((link) => {
                const isActive = location === link.href;
                return (
                  <Link key={link.href} href={link.href}>
                    <div
                      data-testid={`nav-${link.label.toLowerCase().replace(/\s+/g, '-')}`}
                      className={`group relative text-[11px] font-medium px-1.5 2xl:px-2.5 py-1.5 rounded-lg transition-colors duration-200 cursor-pointer select-none whitespace-nowrap ${
                        isActive
                          ? "text-white bg-neutral-800/90 border border-neutral-700/60 font-semibold"
                          : "text-neutral-300 hover:text-white hover:bg-white/[0.06]"
                      }`}
                    >
                      <span>{link.label}</span>
                      <span
                        className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-1/2 -translate-x-1/2 top-[calc(100%+6px)] px-2 py-0.5 rounded bg-neutral-950 border border-white/15 text-[10px] font-mono text-amber-300 shadow-lg whitespace-nowrap z-50"
                      >
                        {link.subtitle}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>

            {/* Desktop Right-Side Actions & Primary CTA */}
            <div className="hidden xl:flex items-center gap-1.5 shrink-0">
              <Link href="/build-my-site">
                <button
                  type="button"
                  data-testid="button-nav-build-site"
                  title="Generate a free instant draft website preview"
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/40 hover:bg-amber-500/25 text-amber-300 hover:text-amber-200 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                  <span>Site Draft</span>
                </button>
              </Link>
              <Link href="/feedback">
                <button
                  type="button"
                  data-testid="button-nav-feedback"
                  title="Share your review or tell us why you didn't buy"
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-full bg-neutral-900/90 border border-neutral-800 hover:border-amber-500/40 text-neutral-300 hover:text-amber-400 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>Feedback</span>
                </button>
              </Link>

              <a
                href="https://wa.me/916284925684?text=Hi%20Mukul!%20I%20visited%20SAGEDO%20and%20I'm%20interested%20in%20your%20services."
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackWhatsAppClick('navbar_desktop_cta')}
                className="inline-block"
              >
                <Button
                  size="sm"
                  variant="whatsapp"
                  data-testid="button-signup"
                  className="rounded-full px-2.5 py-1 h-8 bg-[#25D366] hover:bg-[#20ba5a] text-white font-semibold text-[11px] border border-[#25D366]/40 cursor-pointer whitespace-nowrap"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5 mr-1 shrink-0" />
                  <span>WhatsApp</span>
                </Button>
              </a>

              <Link href="/orders?package=seo_fix">
                <Button
                  size="sm"
                  data-testid="nav-primary-cta"
                  className="rounded-full px-2.5 2xl:px-3.5 py-1 h-8 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-[11px] whitespace-nowrap cursor-pointer"
                >
                  <span>Fix my SEO, from Rs 499</span>
                  <ArrowRight className="w-3 h-3 ml-1 hidden 2xl:inline-block" />
                </Button>
              </Link>

              {!isLoading && isAuthenticated && (
                <>
                  <Link href="/dashboard">
                    <Button
                      size="sm"
                      variant="outline"
                      data-testid="button-dashboard"
                      className="h-8 text-[11px] border-neutral-800 hover:border-neutral-700 bg-neutral-900/50 rounded-lg px-2.5"
                    >
                      Dashboard
                    </Button>
                  </Link>
                  <Button
                    size="sm"
                    variant="default"
                    data-testid="button-logout"
                    onClick={handleLogout}
                    className="h-8 text-[11px] bg-neutral-800 hover:bg-neutral-700 rounded-lg px-2.5"
                  >
                    Logout
                  </Button>
                </>
              )}
            </div>

            {/* Mobile & Tablet Actions + Hamburger Button */}
            <div className="flex items-center gap-2 xl:hidden">
              <Link href="/orders?package=seo_fix" className="hidden sm:inline-block">
                <Button
                  size="sm"
                  data-testid="nav-tablet-cta"
                  className="rounded-full px-3 h-9 bg-gradient-to-r from-red-600 to-rose-600 text-white font-bold text-xs whitespace-nowrap"
                >
                  Fix my SEO, from Rs 499
                </Button>
              </Link>
              <Link href="/feedback">
                <button
                  type="button"
                  data-testid="button-currency-toggle-mobile"
                  aria-label="Share Feedback or Reviews"
                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-full bg-neutral-900/90 border border-neutral-800 text-neutral-300 text-xs font-semibold"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-amber-500" />
                  <span className="text-[11px]">Feedback</span>
                </button>
              </Link>
              <button
                type="button"
                data-testid="button-mobile-menu"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={isMobileMenuOpen}
                className="p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-neutral-300 hover:text-white hover:bg-neutral-800/60 border border-transparent hover:border-neutral-700/50 transition-colors"
              >
                {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu (pure CSS, zero framer-motion) */}
      {isMobileMenuOpen && (
        <div className="xl:hidden max-h-[calc(100vh-4rem)] overflow-y-auto backdrop-blur-2xl bg-neutral-950/95 border-b border-white/[0.08] shadow-2xl">
          <div className="px-4 pt-3 pb-5 space-y-1.5">
            {NAV_ITEMS.map((link) => {
              const isActive = location === link.href;
              return (
                <Link key={link.href} href={link.href}>
                  <div
                    data-testid={`nav-mobile-${link.label.toLowerCase().replace(/\s+/g, '-')}`}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center justify-between w-full px-4 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      isActive
                        ? "text-white bg-white/[0.08] border border-white/[0.08]"
                        : "text-neutral-300 hover:text-white hover:bg-white/[0.04]"
                    }`}
                  >
                    <span>{link.label}</span>
                    <span className="text-[11px] font-mono text-neutral-400">{link.subtitle}</span>
                  </div>
                </Link>
              );
            })}

            <div className="pt-3 mt-2 space-y-2.5 border-t border-neutral-800/80">
              <Link href="/build-my-site">
                <Button
                  size="sm"
                  variant="outline"
                  data-testid="button-mobile-build-site"
                  className="w-full rounded-xl h-10 border-amber-500/40 text-amber-300 hover:text-amber-200 hover:bg-amber-500/10 font-semibold"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  <span>Build My Site Draft (Free)</span>
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              </Link>
              <Link href="/orders?package=seo_fix">
                <Button
                  size="sm"
                  data-testid="button-mobile-seo-cta"
                  className="w-full rounded-xl h-10 bg-gradient-to-r from-red-600 to-rose-600 text-white font-bold"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  <span>Fix my SEO, from Rs 499</span>
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              </Link>

              <a
                href="https://wa.me/916284925684?text=Hi%20Mukul!%20I%20visited%20SAGEDO%20and%20I'm%20interested%20in%20your%20services."
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackWhatsAppClick('navbar_mobile_cta');
                  setIsMobileMenuOpen(false);
                }}
              >
                <Button
                  size="sm"
                  variant="whatsapp"
                  data-testid="button-mobile-signup"
                  className="w-full rounded-xl h-10 bg-[#25D366] hover:bg-[#20ba5a] text-white font-semibold border border-[#25D366]/40"
                >
                  <WhatsAppIcon className="w-4 h-4 mr-1.5" />
                  <span>WhatsApp Us</span>
                </Button>
              </a>

              {!isLoading && isAuthenticated && (
                <>
                  <a
                    href={AI_TEMPLATES_LINK}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary font-medium text-sm border border-primary/20"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    <Sparkles className="w-4 h-4" />
                    Access AI Templates
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <div className="grid grid-cols-2 gap-2">
                    <Link href="/dashboard">
                      <Button
                        size="sm"
                        variant="outline"
                        data-testid="button-mobile-dashboard"
                        className="w-full rounded-xl border-neutral-800 bg-neutral-900/50"
                        onClick={() => setIsMobileMenuOpen(false)}
                      >
                        Dashboard
                      </Button>
                    </Link>
                    <Link href="/settings">
                      <Button
                        size="sm"
                        variant="outline"
                        data-testid="button-mobile-settings"
                        className="w-full rounded-xl border-neutral-800 bg-neutral-900/50"
                        onClick={() => setIsMobileMenuOpen(false)}
                      >
                        <Settings className="w-4 h-4 mr-1.5 text-neutral-400" />
                        Settings
                      </Button>
                    </Link>
                  </div>
                  <Button
                    size="sm"
                    variant="default"
                    data-testid="button-mobile-logout"
                    className="w-full rounded-xl bg-neutral-800 hover:bg-neutral-700"
                    onClick={handleLogout}
                  >
                    Logout
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}

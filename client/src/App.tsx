import React, { Suspense } from "react";
import { Switch, Route, Redirect, useLocation } from "wouter";
import { HelmetProvider } from 'react-helmet-async';
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/components/ThemeProvider";
import { LanguageProvider } from "@/components/LanguageProvider";
import { CurrencyProvider } from "@/contexts/CurrencyContext";

const Home = React.lazy(() => import("@/pages/Home"));
const Services = React.lazy(() => import("@/pages/Services"));
const WallOfFame = React.lazy(() => import("@/pages/WallOfFame"));
const About = React.lazy(() => import("@/pages/About"));
const Orders = React.lazy(() => import("@/pages/Orders"));
const Dashboard = React.lazy(() => import("@/pages/Dashboard"));
const Admin = React.lazy(() => import("@/pages/Admin"));
const OrderDetails = React.lazy(() => import("@/pages/OrderDetails"));
const OrderSuccess = React.lazy(() => import("@/pages/OrderSuccess"));
const Login = React.lazy(() => import("@/pages/Login"));
const ForgotPassword = React.lazy(() => import("@/pages/ForgotPassword"));
const ResetPassword = React.lazy(() => import("@/pages/ResetPassword"));
const PrivacyPolicy = React.lazy(() => import("@/pages/PrivacyPolicy"));
const TermsOfService = React.lazy(() => import("@/pages/TermsOfService"));
const RefundPolicy = React.lazy(() => import("@/pages/RefundPolicy"));
const GrievanceOfficer = React.lazy(() => import("@/pages/GrievanceOfficer"));
const Contact = React.lazy(() => import("@/pages/Contact"));
const FAQ = React.lazy(() => import("@/pages/FAQ"));
const VerifyEmail = React.lazy(() => import("@/pages/verify-email"));
const Settings = React.lazy(() => import("@/pages/Settings"));
const Pay = React.lazy(() => import("@/pages/Pay"));
const FreeDemo = React.lazy(() => import("@/pages/FreeDemo"));
const FreeAudit = React.lazy(() => import("@/pages/FreeAudit"));
const FreeDemoThanks = React.lazy(() => import("@/pages/FreeDemoThanks"));
const Feedback = React.lazy(() => import("@/pages/Feedback"));

const AboutFounder = React.lazy(() => import("@/pages/AboutFounder"));
const Blog = React.lazy(() => import("@/pages/Blog"));
const BlogPost = React.lazy(() => import("@/pages/BlogPost"));
const AIReadinessCheck = React.lazy(() => import("@/pages/AIReadinessCheck"));
const AgencyPartner = React.lazy(() => import("@/pages/AgencyPartner"));
const BookCall = React.lazy(() => import("@/pages/BookCall"));
const Careers = React.lazy(() => import("@/pages/Careers"));
const Locations = React.lazy(() => import("@/pages/Locations"));
const PillarPage = React.lazy(() => import("@/pages/PillarPage"));
const Visibility = React.lazy(() => import("@/pages/visibility"));
const GetFound = React.lazy(() => import("@/pages/GetFound"));
const GetCustomers = React.lazy(() => import("@/pages/GetCustomers"));
const RunSmoothly = React.lazy(() => import("@/pages/RunSmoothly"));
const BeRemembered = React.lazy(() => import("@/pages/BeRemembered"));
const StopTheLeaks = React.lazy(() => import("@/pages/StopTheLeaks"));
const Partners = React.lazy(() => import("@/pages/Partners"));
const BuildMySite = React.lazy(() => import("@/pages/BuildMySite"));
const VerticalPage = React.lazy(() => import("@/pages/VerticalPage"));
const NotFound = React.lazy(() => import("@/pages/not-found"));

// Non-critical chrome & heavy /app WebView bundle are lazy-loaded to keep initial JS fast
const MobileAppEntry = React.lazy(() => import("./MobileAppEntry"));
const ChatWidget = React.lazy(() => import("@/components/ChatWidget"));
const OnboardingSurvey = React.lazy(() => import("@/components/OnboardingSurvey"));
const ExitIntentPopup = React.lazy(() => import("@/components/ExitIntentPopup"));
const Toaster = React.lazy(() =>
  import("@/components/ui/toaster").then((m) => ({ default: m.Toaster }))
);

function DeferredChrome() {
  const { user } = useAuth();
  const [loadExitPopup, setLoadExitPopup] = React.useState(false);
  const [loadToaster, setLoadToaster] = React.useState(false);

  React.useEffect(() => {
    const enableToaster = () => setLoadToaster(true);
    window.addEventListener("sagedo:toast", enableToaster, { once: true });
    window.addEventListener("pointerdown", enableToaster, { passive: true, once: true });
    window.addEventListener("touchstart", enableToaster, { passive: true, once: true });
    window.addEventListener("keydown", enableToaster, { passive: true, once: true });
    const tExit = window.setTimeout(() => setLoadExitPopup(true), 15000);
    return () => {
      window.removeEventListener("sagedo:toast", enableToaster);
      window.removeEventListener("pointerdown", enableToaster);
      window.removeEventListener("touchstart", enableToaster);
      window.removeEventListener("keydown", enableToaster);
      window.clearTimeout(tExit);
    };
  }, []);

  return (
    <>
      {loadToaster && (
        <Suspense fallback={null}>
          <Toaster />
        </Suspense>
      )}
      {user && !user.isOnboardingCompleted && (
        <Suspense fallback={null}>
          <OnboardingSurvey />
        </Suspense>
      )}
      {loadExitPopup && (
        <Suspense fallback={null}>
          <ExitIntentPopup />
        </Suspense>
      )}
    </>
  );
}

function DeferredBrunoMount() {
  const [shouldLoad, setShouldLoad] = React.useState(false);

  React.useEffect(() => {
    try {
      if (sessionStorage.getItem("sagedo_bruno_popup_dismissed") === "1") {
        return;
      }
    } catch {}

    const enable = () => setShouldLoad(true);
    const openExplicit = () => setShouldLoad(true);
    window.addEventListener("sagedo:open-bruno", openExplicit);
    window.addEventListener("scroll", enable, { passive: true, once: true });
    window.addEventListener("pointerdown", enable, { passive: true, once: true });
    window.addEventListener("touchstart", enable, { passive: true, once: true });
    window.addEventListener("keydown", enable, { passive: true, once: true });
    const timer = window.setTimeout(enable, 9000);

    return () => {
      window.removeEventListener("sagedo:open-bruno", openExplicit);
      window.removeEventListener("scroll", enable);
      window.removeEventListener("pointerdown", enable);
      window.removeEventListener("touchstart", enable);
      window.removeEventListener("keydown", enable);
      window.clearTimeout(timer);
    };
  }, []);

  if (!shouldLoad) return null;

  return (
    <Suspense fallback={null}>
      <ChatWidget />
    </Suspense>
  );
}

import Navigation from "@/components/Navigation";
import CookieConsent from "@/components/CookieConsent";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import ScrollToTop from "@/components/ScrollToTop";
import { useAnalytics } from "@/hooks/useAnalytics";
import LazyBelowFold from "@/components/LazyBelowFold";
const Footer = React.lazy(() => import("@/components/Footer"));

function LoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#04060A]">
      <div className="flex flex-col items-center gap-3">
        <div className="h-7 w-7 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-zinc-500 font-medium">Loading SAGEDO…</p>
      </div>
    </div>
  );
}

function Router() {
  useAnalytics();
  const [location] = useLocation();
  if (location.startsWith("/app")) {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <MobileAppEntry />
      </Suspense>
    );
  }
  return (
    <>
      <ScrollToTop />
      <Navigation />
      {/* Keep Footer inside the route Suspense boundary so Footer renders strictly after route content with zero CLS */}
      <Suspense fallback={<LoadingFallback />}>
        <div className="min-h-screen flex flex-col">
          <div className="flex-1">
            <Switch>
              <Route path="/" component={Home} />
              <Route path="/services" component={Services} />
              <Route path="/wall-of-fame" component={WallOfFame} />
              <Route path="/about" component={About} />
              <Route path="/orders" component={Orders} />
              <Route path="/login" component={Login} />
              <Route path="/forgot-password" component={ForgotPassword} />
              <Route path="/reset-password" component={ResetPassword} />
              <Route path="/dashboard" component={Dashboard} />
              <Route path="/admin" component={Admin} />
              <Route path="/admin/orders/:id" component={OrderDetails} />
              <Route path="/privacy-policy" component={PrivacyPolicy} />
              <Route path="/terms-of-service" component={TermsOfService} />
              <Route path="/refund-policy" component={RefundPolicy} />
              <Route path="/shipping-policy"><Redirect to="/refund-policy" /></Route>
              <Route path="/grievance-officer" component={GrievanceOfficer} />
              <Route path="/contact" component={Contact} />
              <Route path="/verify-email" component={VerifyEmail} />
              <Route path="/settings" component={Settings} />
              <Route path="/faq" component={FAQ} />
              <Route path="/order-success" component={OrderSuccess} />
              <Route path="/pay" component={Pay} />
              <Route path="/free-demo" component={FreeDemo} />
              <Route path="/free-demo/thanks" component={FreeDemoThanks} />
              <Route path="/feedback" component={Feedback} />
              <Route path="/share-your-experience"><Redirect to="/feedback" /></Route>
              <Route path="/free-audit" component={FreeAudit} />
              <Route path="/about-founder" component={AboutFounder} />
              <Route path="/blog" component={Blog} />
              <Route path="/blog/:slug" component={BlogPost} />
              <Route path="/tools/ai-readiness-check" component={AIReadinessCheck} />
              <Route path="/alternatives/agency-alternative"><Redirect to="/services" /></Route>
              <Route path="/alternatives/freelancer-alternative"><Redirect to="/services" /></Route>
              <Route path="/alternatives/diy-ai-alternative"><Redirect to="/services" /></Route>
              <Route path="/refer"><Redirect to="/partners" /></Route>
              <Route path="/agency-partner" component={AgencyPartner} />
              <Route path="/partnerships"><Redirect to="/partners" /></Route>
              <Route path="/partner"><Redirect to="/partners" /></Route>
              <Route path="/industries/:slug" component={VerticalPage} />
              <Route path="/book-call" component={BookCall} />
              <Route path="/careers" component={Careers} />
              <Route path="/locations" component={Locations} />
              <Route path="/visibility" component={Visibility} />
              <Route path="/get-found" component={GetFound} />
              <Route path="/get-customers" component={GetCustomers} />
              <Route path="/run-smoothly" component={RunSmoothly} />
              <Route path="/be-remembered" component={BeRemembered} />
              <Route path="/stop-the-leaks" component={StopTheLeaks} />
              <Route path="/partners" component={Partners} />
              <Route path="/build-my-site" component={BuildMySite} />
              <Route path="/build-my-site/d/:id" component={BuildMySite} />

              {/* AEO / GEO Pillar & City Routes (Tasks B & C) */}
              <Route path="/ai-automation-agency-india">{() => <PillarPage slug="ai-automation-agency-india" />}</Route>
              <Route path="/b2b-lead-generation-systems">{() => <PillarPage slug="b2b-lead-generation-systems" />}</Route>
              <Route path="/custom-crm-development-chandigarh">{() => <PillarPage slug="custom-crm-development-chandigarh" />}</Route>
              <Route path="/custom-crm-development-ludhiana">{() => <PillarPage slug="custom-crm-development-ludhiana" />}</Route>
              <Route path="/custom-crm-development-panchkula">{() => <PillarPage slug="custom-crm-development-panchkula" />}</Route>
              <Route path="/ai-automation-agency-zirakpur">{() => <PillarPage slug="ai-automation-agency-zirakpur" />}</Route>

              <Route component={NotFound} />
            </Switch>
          </div>
          <LazyBelowFold minHeight={480} rootMargin="600px">
            <Footer />
          </LazyBelowFold>
        </div>
      </Suspense>
      <CookieConsent />
      <DeferredBrunoMount />
      <DeferredChrome />
    </>
  );
}

export default function App() {
  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <LanguageProvider>
            <CurrencyProvider>
              <ErrorBoundary>
                <AuthProvider>
                  <Router />
                </AuthProvider>
              </ErrorBoundary>
            </CurrencyProvider>
          </LanguageProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </HelmetProvider>
  );
}

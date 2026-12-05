import { useEffect } from "react";
import { useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";

declare global {
  interface Window {
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
    __sagedoGtagLoaded?: boolean;
  }
}

const GA_MEASUREMENT_ID = "G-YHNDTN14K7";
const GOOGLE_ADS_ID = "AW-17699709927";
export const COOKIE_CONSENT_KEY = "cookie-consent";
export const CONSENT_CHANGE_EVENT = "sagedo-consent-change";

export function hasAnalyticsConsent(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(COOKIE_CONSENT_KEY) === "accepted";
  } catch {
    return false;
  }
}

function ensureGtagStub(): void {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    window.gtag = function gtag() {
      window.dataLayer!.push(arguments);
    };
  }
}

export function enableConsentAndLoadTracking(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (!hasAnalyticsConsent()) return;

  ensureGtagStub();

  window.gtag!("consent", "update", {
    ad_storage: "granted",
    ad_user_data: "granted",
    ad_personalization: "granted",
    analytics_storage: "granted",
  });

  const existing = document.querySelector('script[data-sagedo-gtag="true"]');
  if (!existing && !window.__sagedoGtagLoaded) {
    window.__sagedoGtagLoaded = true;
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
    script.setAttribute("data-sagedo-gtag", "true");
    document.head.appendChild(script);

    window.gtag!("js", new Date());
    window.gtag!("config", GA_MEASUREMENT_ID, {
      page_path: window.location.pathname,
    });
    window.gtag!("config", GOOGLE_ADS_ID);
  }
}

export function revokeConsentTracking(): void {
  if (typeof window === "undefined") return;
  ensureGtagStub();
  window.gtag!("consent", "update", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
  });
}

export function useAnalytics() {
  const [location] = useLocation();

  useEffect(() => {
    let cancelled = false;
    let idleTimer: number | undefined;

    const runTracking = async () => {
      if (cancelled || !hasAnalyticsConsent()) return;

      enableConsentAndLoadTracking();

      if (typeof window.gtag === "function") {
        window.gtag("config", GA_MEASUREMENT_ID, {
          page_path: location,
        });
      }

      try {
        await apiRequest("POST", "/api/track-visit", { path: location });
      } catch (error) {
        console.error("Analytics error:", error);
      }
    };

    const scheduleAfterLoad = () => {
      if (!hasAnalyticsConsent()) return;
      idleTimer = window.setTimeout(() => {
        if ("requestIdleCallback" in window) {
          (window as any).requestIdleCallback(() => runTracking(), { timeout: 2000 });
        } else {
          runTracking();
        }
      }, 250);
    };

    if (document.readyState === "complete") {
      scheduleAfterLoad();
    } else {
      window.addEventListener("load", scheduleAfterLoad, { once: true });
    }

    const onConsentChange = () => {
      runTracking();
    };
    window.addEventListener(CONSENT_CHANGE_EVENT, onConsentChange);
    return () => {
      cancelled = true;
      if (idleTimer !== undefined) window.clearTimeout(idleTimer);
      window.removeEventListener("load", scheduleAfterLoad);
      window.removeEventListener(CONSENT_CHANGE_EVENT, onConsentChange);
    };
  }, [location]);

  // Global listener to capture WhatsApp clicks strictly when consented
  useEffect(() => {
    const handleGlobalClick = (event: MouseEvent) => {
      if (!hasAnalyticsConsent()) return;

      const target = (event.target as HTMLElement)?.closest("a, button");
      if (!target) return;

      const href = target instanceof HTMLAnchorElement ? target.href : "";
      const isWhatsApp =
        href.includes("wa.me") ||
        href.includes("whatsapp.com") ||
        target.getAttribute("data-whatsapp") === "true" ||
        target.getAttribute("aria-label")?.toLowerCase().includes("whatsapp");

      if (isWhatsApp) {
        const label =
          target.getAttribute("data-whatsapp-source") ||
          target.textContent?.trim() ||
          "whatsapp_link";
        trackWhatsAppClick(label);
      }
    };

    document.addEventListener("click", handleGlobalClick, { capture: true });
    return () => {
      document.removeEventListener("click", handleGlobalClick, { capture: true });
    };
  }, []);
}

export function trackEvent(eventName: string, params?: Record<string, any>) {
  if (!hasAnalyticsConsent()) return;
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    window.gtag("event", eventName, params);
  }
}

function trackGoogleAdsConversion(params?: Record<string, any>) {
  if (!hasAnalyticsConsent()) return;
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    window.gtag("event", "conversion", {
      send_to: GOOGLE_ADS_ID,
      ...params,
    });
  }
}

/**
 * Real Conversion #1: Free Demo submitted & saved successfully.
 */
export function trackDemoFormSubmit(params?: Record<string, any>) {
  if (!hasAnalyticsConsent()) return;
  trackEvent("demo_form_submit", {
    event_category: "Conversion",
    event_label: "Free Preview Request",
    ...params,
  });
  trackGoogleAdsConversion({
    event_category: "Conversion",
    event_label: "Free Preview Request",
    ...params,
  });
}

/**
 * Real Conversion #2: Book-a-call lead saved successfully.
 */
export function trackBookCallSuccess(params?: Record<string, any>) {
  if (!hasAnalyticsConsent()) return;
  trackEvent("book_call_success", {
    event_category: "Conversion",
    event_label: "Strategy Call Booked",
    ...params,
  });
  trackGoogleAdsConversion({
    event_category: "Conversion",
    event_label: "Strategy Call Booked",
    ...params,
  });
}

/**
 * Real Conversion #3: Order verified paid cleanly via /api/payment/verify.
 */
export function trackOrderPaid(params: {
  orderId: string;
  value?: number;
  serviceName?: string;
}) {
  if (!hasAnalyticsConsent()) return;
  trackEvent("purchase", {
    event_category: "Ecommerce",
    transaction_id: params.orderId,
    currency: "INR",
    value: params.value,
    item_name: params.serviceName,
  });
  trackGoogleAdsConversion({
    transaction_id: params.orderId,
    currency: "INR",
    value: params.value,
    event_category: "Conversion",
    event_label: "Order Paid",
  });
}

/**
 * Client review submission event in GA4.
 */
export function trackReviewSubmit(params?: Record<string, any>) {
  if (!hasAnalyticsConsent()) return;
  trackEvent("review_submit", {
    event_category: "Engagement",
    event_label: "Client Review Submission",
    ...params,
  });
}

/**
 * WhatsApp click tracking for all WhatsApp buttons and links.
 */
export function trackWhatsAppClick(source: string, extra?: Record<string, any>) {
  if (!hasAnalyticsConsent()) return;
  trackEvent("whatsapp_click", {
    event_category: "Lead",
    event_label: source,
    source,
    ...extra,
  });
}

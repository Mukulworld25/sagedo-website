import { useState, useEffect } from 'react';
import { Link } from 'wouter';
import { Cookie } from 'lucide-react';
import {
  COOKIE_CONSENT_KEY,
  CONSENT_CHANGE_EVENT,
  enableConsentAndLoadTracking,
  revokeConsentTracking,
} from '@/hooks/useAnalytics';

export default function CookieConsent() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!consent) {
      setShow(true);
      document.body.classList.add('has-cookie-banner');
    } else if (consent === 'accepted') {
      enableConsentAndLoadTracking();
    }
    return () => {
      document.body.classList.remove('has-cookie-banner');
    };
  }, []);

  const acceptCookies = () => {
    localStorage.setItem(COOKIE_CONSENT_KEY, 'accepted');
    document.body.classList.remove('has-cookie-banner');
    setShow(false);
    enableConsentAndLoadTracking();
    window.dispatchEvent(new Event(CONSENT_CHANGE_EVENT));
  };

  const rejectCookies = () => {
    localStorage.setItem(COOKIE_CONSENT_KEY, 'rejected');
    document.body.classList.remove('has-cookie-banner');
    setShow(false);
    revokeConsentTracking();
  };

  if (!show) return null;

  return (
    <div
      data-testid="cookie-consent-banner"
      className="fixed bottom-0 left-0 right-0 z-[60] px-3 py-3 sm:px-6 sm:py-4 bg-neutral-950/95 backdrop-blur-xl border-t border-neutral-800 shadow-[0_-8px_30px_rgba(0,0,0,0.5)]"
    >
      <div className="max-w-7xl mx-auto pr-16 sm:pr-24 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
          <Cookie className="w-4 h-4 sm:w-5 sm:h-5 text-primary shrink-0 mt-0.5 sm:mt-0" />
          <p className="text-xs sm:text-sm text-neutral-300 leading-snug">
            <span className="font-semibold text-white">Your cookie choice:</span>{' '}
            Essential cookies keep the site working. After you click Accept, Microsoft Clarity records anonymous clicks and scrolls (with all form inputs and the Bruno chat masked) and Google Analytics/Ads measure visits. Common Bruno questions are saved without contact details to improve answers.{' '}
            <Link href="/privacy-policy">
              <span className="text-primary hover:underline cursor-pointer font-medium">Privacy Policy</span>
            </Link>
          </p>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 w-full sm:w-auto justify-end">
          <button
            type="button"
            onClick={rejectCookies}
            data-testid="button-cookie-reject"
            className="flex-1 sm:flex-initial min-w-[100px] min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs sm:text-sm font-bold text-white bg-neutral-800 hover:bg-neutral-700 border border-neutral-600 rounded-lg transition-colors cursor-pointer"
          >
            Reject
          </button>
          <button
            type="button"
            onClick={acceptCookies}
            data-testid="button-cookie-accept"
            className="flex-1 sm:flex-initial min-w-[100px] min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs sm:text-sm font-bold text-white bg-primary hover:opacity-90 border border-primary rounded-lg transition-all cursor-pointer"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}

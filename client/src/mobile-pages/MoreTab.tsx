import React, { useEffect, useState } from "react";
import { Link } from "wouter";
import {
  Calendar,
  ExternalLink,
  LogIn,
  LogOut,
  Phone,
  Shield,
  Star,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/PlatformIcons";
import { useAuth } from "@/contexts/AuthContext";
import { queryClient } from "@/lib/queryClient";
import { CONTACT } from "@shared/contact";
import type { MobileTab } from "../mobile-types";

interface WallEntry {
  id: string;
  name: string;
  role?: string | null;
  business?: string | null;
  city?: string | null;
  rating: number;
  shortText: string;
}

interface MoreTabProps {
  onNavigate: (tab: MobileTab) => void;
}

export const MoreTab: React.FC<MoreTabProps> = ({ onNavigate }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const [entries, setEntries] = useState<WallEntry[]>([]);
  const [loadingWall, setLoadingWall] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/wall-of-fame", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { entries: [] }))
      .then((data) => {
        if (active && Array.isArray(data?.entries)) {
          setEntries(data.entries);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingWall(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      queryClient.removeQueries({ queryKey: ["/api/dashboard/orders"] });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="px-4 pt-5 pb-32 space-y-6" data-testid="mobile-more-tab">
      {/* About SAGEDO in 4 lines */}
      <section className="rounded-2xl bg-[#0C1018] border border-white/10 p-4 space-y-2">
        <h1 className="text-lg font-black text-white">About {CONTACT.brandName}</h1>
        <p className="text-xs text-neutral-300 leading-relaxed">
          SAGEDO is India&apos;s AI + human execution studio for small and mid-sized businesses.
          <br />
          We combine smart automation with senior engineers to ship websites, SEO fixes, and WhatsApp bots fast.
          <br />
          Every order has transparent milestone tracking and fixed Indian Rupee pricing.
          <br />
          Built in Chandigarh for founders across India.
        </p>
      </section>

      {/* Wall of Fame */}
      <section className="space-y-3" data-testid="more-wall-of-fame">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-400">
            Wall of Fame
          </h2>
          <Link
            href="/feedback"
            data-testid="more-feedback-link"
            className="text-xs font-semibold text-red-400 hover:text-red-300 inline-flex items-center gap-1"
          >
            Share feedback
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>

        {loadingWall ? (
          <div className="h-24 rounded-2xl bg-white/[0.04] animate-pulse" />
        ) : entries.length === 0 ? (
          <div className="rounded-2xl bg-[#0C1018] border border-white/10 p-4 space-y-2 text-center">
            <p className="text-sm font-bold text-white">No approved reviews yet</p>
            <p className="text-xs text-neutral-400 leading-relaxed">
              We never seed fake testimonials. Real feedback appears here only after a client submits
              a review, grants public consent, and our team approves it.
            </p>
            <Link
              href="/feedback"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-red-400 hover:text-red-300 pt-1"
            >
              Write the first review →
            </Link>
          </div>
        ) : (
          <div className="space-y-2.5">
            {entries.slice(0, 4).map((entry) => (
              <div
                key={entry.id}
                className="rounded-2xl bg-[#0C1018] border border-white/10 p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{entry.name}</p>
                    <p className="text-[11px] text-neutral-400 truncate">
                      {[entry.business, entry.city].filter(Boolean).join(" • ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5 text-amber-400 shrink-0">
                    {Array.from({ length: Math.min(5, Math.max(1, entry.rating || 5)) }).map(
                      (_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-amber-400" />
                      )
                    )}
                  </div>
                </div>
                <p className="text-xs text-neutral-200 leading-relaxed">&ldquo;{entry.shortText}&rdquo;</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Contact section from shared/contact.ts */}
      <section className="space-y-2.5" data-testid="more-contact-section">
        <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-400">
          Contact
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          <a
            href={CONTACT.telHref}
            data-testid="more-call-link"
            className="min-h-[48px] rounded-xl bg-[#0C1018] hover:bg-[#111724] border border-white/10 px-3 py-2.5 flex items-center justify-center gap-2 text-xs font-bold text-white"
          >
            <Phone className="w-4 h-4 text-red-400 shrink-0" />
            Call {CONTACT.phone.replace("+91 ", "")}
          </a>
          <a
            href={CONTACT.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="more-whatsapp-link"
            className="min-h-[48px] rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/35 px-3 py-2.5 flex items-center justify-center gap-2 text-xs font-bold text-emerald-200"
          >
            <WhatsAppIcon className="w-4 h-4 shrink-0" />
            WhatsApp
          </a>
        </div>
        <Link
          href="/book-call"
          data-testid="more-book-call-link"
          className="w-full min-h-[46px] rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 px-4 flex items-center justify-center gap-2 text-xs font-bold text-white"
        >
          <Calendar className="w-4 h-4 text-amber-400" />
          Book a call
        </Link>
      </section>

      {/* Policies */}
      <section className="space-y-2" data-testid="more-legal-links">
        <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-400">
          Policies & terms
        </h2>
        <div className="rounded-2xl bg-[#0C1018] border border-white/10 divide-y divide-white/[0.08]">
          <Link
            href="/refund-policy"
            className="flex items-center justify-between px-4 py-3 text-xs font-semibold text-neutral-200 hover:bg-white/[0.03]"
          >
            <span>Refund policy</span>
            <Shield className="w-3.5 h-3.5 text-neutral-500" />
          </Link>
          <Link
            href="/privacy-policy"
            className="flex items-center justify-between px-4 py-3 text-xs font-semibold text-neutral-200 hover:bg-white/[0.03]"
          >
            <span>Privacy policy</span>
            <Shield className="w-3.5 h-3.5 text-neutral-500" />
          </Link>
          <Link
            href="/terms-of-service"
            className="flex items-center justify-between px-4 py-3 text-xs font-semibold text-neutral-200 hover:bg-white/[0.03]"
          >
            <span>Terms of service</span>
            <Shield className="w-3.5 h-3.5 text-neutral-500" />
          </Link>
        </div>
      </section>

      {/* Account Login / Logout */}
      <section className="space-y-2.5">
        {isAuthenticated ? (
          <div className="rounded-2xl bg-[#0C1018] border border-white/10 p-4 space-y-3">
            <div>
              <p className="text-[11px] text-neutral-400">Signed in as</p>
              <p className="text-sm font-bold text-white truncate">{user?.email || user?.name}</p>
            </div>
            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogout}
              data-testid="more-logout-btn"
              className="w-full min-h-[46px] rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/35 text-xs font-bold text-red-200 flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              {loggingOut ? "Signing out..." : "Log out"}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate("orders")}
            data-testid="more-login-btn"
            className="w-full min-h-[48px] rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white flex items-center justify-center gap-2"
          >
            <LogIn className="w-4 h-4" />
            Log in to track orders
          </button>
        )}

        <p className="text-center text-[11px] text-neutral-500 pt-1">
          SAGEDO App v1.0.1
        </p>
      </section>
    </div>
  );
};

export default MoreTab;

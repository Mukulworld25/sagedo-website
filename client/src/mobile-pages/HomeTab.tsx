import React from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Globe,
  MessageSquare,
  Package,
  Search,
  Sparkles,
  Zap,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { MICRO_FUNNEL_PACKAGES, type PricingPackage } from "@shared/pricing";
import type { MobileTab } from "../mobile-types";

interface HomeOrderSummary {
  id: string;
  serviceId: string;
  serviceName: string;
  status: string;
  amountPaid: number;
  paymentStatus?: string;
  createdAt?: string;
}

interface HomeTabProps {
  onOrder: (pkg: PricingPackage) => void;
  onNavigate: (tab: MobileTab) => void;
  onOpenOrderDetail: (orderId: string) => void;
}

function getPackageBadgeIcon(id: string) {
  if (id === "whatsapp_autoreply") return MessageSquare;
  if (id === "full_visibility_fix") return Search;
  return Zap;
}

function formatStatusLabel(status: string): string {
  const s = (status || "").toLowerCase();
  if (s === "completed") return "Completed";
  if (s === "in_progress") return "In Progress";
  if (s === "cancelled") return "Cancelled";
  return "Pending";
}

function getStatusPillClass(status: string): string {
  const s = (status || "").toLowerCase();
  if (s === "completed") return "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
  if (s === "in_progress") return "bg-amber-500/15 text-amber-300 border-amber-500/30";
  if (s === "cancelled") return "bg-neutral-700/40 text-neutral-300 border-white/10";
  return "bg-red-500/15 text-red-300 border-red-500/30";
}

export const HomeTab: React.FC<HomeTabProps> = ({
  onOrder,
  onNavigate,
  onOpenOrderDetail,
}) => {
  const { isAuthenticated, user } = useAuth();

  const { data: orders = [] } = useQuery<HomeOrderSummary[]>({
    queryKey: ["/api/dashboard/orders"],
    enabled: isAuthenticated,
    staleTime: 30_000,
  });

  const latestOrder = orders.length > 0 ? orders[0] : null;

  return (
    <div className="px-4 pt-5 pb-32 space-y-6" data-testid="mobile-home-tab">
      {/* Short hero line */}
      <section className="space-y-2.5">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/10 border border-red-500/25 text-[11px] font-semibold text-red-300">
          <Sparkles className="w-3 h-3" />
          24–72 hour execution for Indian SMBs
        </span>
        <h1 className="text-2xl font-black tracking-tight text-white leading-tight">
          More leads, less manual work.
        </h1>
        <p className="text-sm text-neutral-400 leading-relaxed">
          Start with a fixed-price 48-hour fix, or preview your own website draft first.
        </p>
      </section>

      {/* Latest order status card (logged-in users only) */}
      {isAuthenticated && latestOrder && (
        <section
          data-testid="home-latest-order-card"
          className="rounded-2xl bg-gradient-to-br from-[#101624] to-[#0B0F17] border border-white/10 p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-red-500/15 border border-red-500/25 flex items-center justify-center shrink-0">
                <Package className="w-4 h-4 text-red-400" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider font-semibold text-neutral-400">
                  Latest order{user?.name ? ` • ${user.name.split(" ")[0]}` : ""}
                </p>
                <p className="text-sm font-bold text-white truncate">{latestOrder.serviceName}</p>
              </div>
            </div>
            <span
              className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${getStatusPillClass(
                latestOrder.status
              )}`}
            >
              {formatStatusLabel(latestOrder.status)}
            </span>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <span className="text-xs text-neutral-400">
              Amount:{" "}
              <strong className="text-neutral-200">
                ₹{Number(latestOrder.amountPaid || 0).toLocaleString("en-IN")}
              </strong>
              {latestOrder.paymentStatus === "paid" ? " (Paid)" : " (Payment pending)"}
            </span>
            <button
              type="button"
              onClick={() => onOpenOrderDetail(latestOrder.id)}
              data-testid="home-latest-order-open"
              className="inline-flex items-center gap-1 text-xs font-bold text-red-400 hover:text-red-300 py-1 px-1.5"
            >
              View timeline
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* 3 Offer cards from shared/pricing.ts */}
      <section className="space-y-3" aria-label="Quick-start packages">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-400">
            Quick 48-hour fixes
          </h2>
          <button
            type="button"
            onClick={() => onNavigate("services")}
            className="text-xs font-semibold text-red-400 hover:text-red-300"
          >
            All services
          </button>
        </div>

        <div className="space-y-3">
          {MICRO_FUNNEL_PACKAGES.map((pkg) => {
            const Icon = getPackageBadgeIcon(pkg.id);
            return (
              <button
                key={pkg.id}
                type="button"
                onClick={() => onOrder(pkg)}
                data-testid={`home-offer-${pkg.id}`}
                className={`w-full text-left rounded-2xl p-4 border transition-all active:scale-[0.99] ${
                  pkg.isPopular
                    ? "bg-gradient-to-br from-[#170C10] via-[#0F131D] to-[#0B0E14] border-red-500/40"
                    : "bg-[#0C1018] border-white/10 hover:border-white/20"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                        pkg.isPopular
                          ? "bg-red-500/15 border-red-500/30 text-red-400"
                          : "bg-white/[0.04] border-white/10 text-neutral-200"
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-extrabold text-white leading-snug break-words">
                          {pkg.name}
                        </h3>
                        {pkg.isPopular && (
                          <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 text-[10px] font-bold shrink-0">
                            Most picked
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-neutral-400 mt-1 line-clamp-2">{pkg.tagline}</p>
                      <p className="text-[11px] text-neutral-400 inline-flex items-center gap-1 mt-1.5">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>{pkg.deliverySLA}</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 pl-2">
                    <span className="text-lg font-black text-white whitespace-nowrap">
                      {pkg.displayPrice}
                    </span>
                  </div>
                </div>

                {pkg.features.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-white/[0.08] flex flex-col gap-1.5">
                    {pkg.features.slice(0, 2).map((feat) => (
                      <div
                        key={feat}
                        className="flex items-start gap-2 text-xs text-neutral-300"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between text-xs font-bold text-red-400">
                  <span>Tap to order</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Free website draft CTA linking to /build-my-site */}
      <section>
        <Link
          href="/build-my-site"
          data-testid="home-draft-site-link"
          className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 p-4 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white">See a draft of my website</p>
              <p className="text-xs text-neutral-400 mt-0.5">
                Preview a custom layout for your business in 60 seconds.
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-neutral-300 shrink-0" />
        </Link>
      </section>

      {/* Quick Bruno prompt card */}
      <section className="rounded-2xl bg-[#0C1018] border border-white/10 p-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-white">Not sure what to pick?</p>
          <p className="text-xs text-neutral-400 mt-0.5">
            Ask Bruno in plain English or try voice mode.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("bruno")}
          data-testid="home-ask-bruno-btn"
          className="shrink-0 min-h-[40px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white transition-colors"
        >
          Ask Bruno
        </button>
      </section>
    </div>
  );
};

export default HomeTab;

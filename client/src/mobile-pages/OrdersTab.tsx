import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Loader2,
  Package,
  RefreshCw,
  RotateCcw,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { queryClient } from "@/lib/queryClient";
import { getPricingPackage, type PricingPackage } from "@shared/pricing";
import { getOrderStatusMeta } from "@shared/orderWorkflow";
import MobileLoginWall from "./MobileLoginWall";
import { launchRazorpayInApp } from "../mobile-lib/razorpayCheckout";

export interface MobileOrderItem {
  id: string;
  userId?: string;
  serviceId: string;
  serviceName: string;
  customerEmail?: string;
  customerName?: string;
  requirements?: string;
  status: string;
  amountPaid: number;
  paymentId?: string | null;
  paymentStatus?: string;
  deliveryFileUrls?: string[] | null;
  deliveryNotes?: string | null;
  createdAt?: string;
}

interface OrderActivityItem {
  id: string;
  orderId: string;
  type: string;
  title: string;
  message: string;
  isRead?: boolean;
  createdBy?: string;
  createdAt: string;
}

interface OrdersTabProps {
  selectedOrderId: string | null;
  onSelectOrderId: (orderId: string | null) => void;
  onOrderAgain: (pkg: PricingPackage, initialRequirements?: string) => void;
  onModalChange: (open: boolean) => void;
}

function formatDateTime(iso?: string): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function getStatusBadge(status: string, paymentStatus?: string) {
  const meta = getOrderStatusMeta(status);
  if (meta.key === "delivered") {
    return { label: meta.label, cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" };
  }
  if (meta.key === "in_progress") {
    return { label: meta.label, cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" };
  }
  if (meta.key === "cancelled") {
    return { label: meta.label, cls: "bg-neutral-700/40 text-neutral-300 border-white/10" };
  }
  if (paymentStatus !== "paid") {
    return { label: "Payment Pending", cls: "bg-red-500/15 text-red-300 border-red-500/30" };
  }
  return { label: meta.label, cls: "bg-blue-500/15 text-blue-300 border-blue-500/30" };
}

function buildFallbackPackage(order: MobileOrderItem): PricingPackage {
  const existing = getPricingPackage(order.serviceId);
  if (existing) return existing;
  const price = Math.max(499, Number(order.amountPaid) || 499);
  const formattedPrice = `₹${price.toLocaleString("en-IN")}`;
  return {
    id: order.serviceId || "seo_fix",
    sku: `REORDER_${order.serviceId || "CUSTOM"}`,
    track: price <= 1500 ? "micro" : "smb",
    tier: 1,
    name: order.serviceName,
    tagline: "Reorder previous SAGEDO service",
    price,
    displayPrice: formattedPrice,
    priceDisplay: formattedPrice,
    deliverySLA: "48 hours",
    slaPrototype: "48 hours",
    slaProduction: "48 hours",
    features: ["Same package scope as your earlier order"],
  };
}

export const OrdersTab: React.FC<OrdersTabProps> = ({
  selectedOrderId,
  onSelectOrderId,
  onOrderAgain,
  onModalChange,
}) => {
  const { isAuthenticated, isLoading: authLoading, user } = useAuth();
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);
  const [payNotice, setPayNotice] = useState<string | null>(null);
  const [payError, setPayError] = useState<string | null>(null);

  const {
    data: orders = [],
    isLoading: ordersLoading,
    refetch: refetchOrders,
  } = useQuery<MobileOrderItem[]>({
    queryKey: ["/api/dashboard/orders"],
    enabled: isAuthenticated,
    staleTime: 15_000,
  });

  const activeOrder = orders.find((o) => o.id === selectedOrderId) || null;

  const {
    data: activities = [],
    isLoading: activitiesLoading,
    refetch: refetchActivities,
  } = useQuery<OrderActivityItem[]>({
    queryKey: ["/api/orders", activeOrder?.id, "activities"],
    queryFn: async () => {
      const res = await fetch(`/api/orders/${encodeURIComponent(activeOrder!.id)}/activities`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error("Could not load timeline");
      }
      return res.json();
    },
    enabled: Boolean(isAuthenticated && activeOrder?.id),
    staleTime: 10_000,
  });

  useEffect(() => {
    onModalChange(Boolean(activeOrder));
  }, [activeOrder, onModalChange]);

  const handlePayNow = async (order: MobileOrderItem) => {
    setPayError(null);
    setPayNotice(null);
    setPayingOrderId(order.id);

    try {
      await launchRazorpayInApp({
        orderId: order.id,
        serviceName: order.serviceName,
        customerName: user?.name || order.customerName,
        customerEmail: user?.email || order.customerEmail,
        onModalOpened: () => {
          setPayingOrderId(null);
        },
        onSuccess: async () => {
          setPayingOrderId(null);
          setPayNotice("Payment received! Updating your order timeline...");
          await queryClient.invalidateQueries({ queryKey: ["/api/dashboard/orders"] });
          await refetchOrders();
          await refetchActivities();
        },
        onDismiss: () => {
          setPayingOrderId(null);
          setPayNotice("Checkout closed. Your order is saved so you can pay anytime.");
        },
        onError: (msg) => {
          setPayingOrderId(null);
          setPayError(msg);
        },
      });
    } catch (err: any) {
      setPayingOrderId(null);
      setPayError((prev) => prev || err?.message || "Could not start payment");
    }
  };

  if (authLoading) {
    return (
      <div className="px-4 py-12 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-red-400" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="pb-28" data-testid="mobile-orders-login-wall">
        <MobileLoginWall onSuccess={() => refetchOrders()} />
      </div>
    );
  }

  return (
    <div className="px-4 pt-5 pb-28 space-y-4" data-testid="mobile-orders-tab">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-black text-white">Your orders</h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            Track timeline updates, pay pending orders, or reorder in one tap.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetchOrders()}
          aria-label="Refresh orders"
          className="min-w-[40px] min-h-[40px] rounded-xl bg-white/[0.06] border border-white/10 flex items-center justify-center text-neutral-300 hover:text-white"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {ordersLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-white/[0.04] animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl bg-[#0C1018] border border-white/10 p-6 text-center space-y-2">
          <Package className="w-8 h-8 text-neutral-500 mx-auto" />
          <p className="text-sm font-bold text-white">No orders yet</p>
          <p className="text-xs text-neutral-400">
            Pick a quick fix on Home or choose a service to start your first order.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const badge = getStatusBadge(order.status, order.paymentStatus);
            return (
              <button
                key={order.id}
                type="button"
                onClick={() => {
                  setPayError(null);
                  setPayNotice(null);
                  onSelectOrderId(order.id);
                }}
                data-testid={`order-card-${order.id}`}
                className="w-full text-left rounded-2xl bg-[#0C1018] hover:bg-[#101622] border border-white/10 p-4 space-y-2.5 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{order.serviceName}</p>
                    <p className="text-[11px] text-neutral-400 mt-0.5">
                      Order #{order.id.slice(-8).toUpperCase()} • {formatDateTime(order.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/[0.07] text-xs">
                  <span className="font-bold text-neutral-200">
                    ₹{Number(order.amountPaid || 0).toLocaleString("en-IN")}
                  </span>
                  <span className="text-red-400 font-semibold">Open detail & timeline →</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Order detail + activity timeline sheet */}
      {activeOrder && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          data-testid="order-detail-sheet"
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#0B0F17] border border-white/15 p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider font-semibold text-red-400">
                  Order #{activeOrder.id.slice(-8).toUpperCase()}
                </p>
                <h2 className="text-lg font-extrabold text-white mt-0.5">
                  {activeOrder.serviceName}
                </h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  ₹{Number(activeOrder.amountPaid || 0).toLocaleString("en-IN")} •{" "}
                  {getStatusBadge(activeOrder.status, activeOrder.paymentStatus).label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectOrderId(null)}
                aria-label="Close order details"
                data-testid="order-detail-close-btn"
                className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-neutral-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeOrder.requirements && (
              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3 space-y-1">
                <p className="text-[11px] uppercase tracking-wider font-semibold text-neutral-400">
                  Submitted brief
                </p>
                <p className="text-xs text-neutral-200 whitespace-pre-wrap break-words">
                  {activeOrder.requirements}
                </p>
              </div>
            )}

            {/* Status timeline */}
            <div className="space-y-2.5" data-testid="order-timeline">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                Status timeline
              </h3>

              {activitiesLoading ? (
                <div className="flex items-center gap-2 text-xs text-neutral-400 py-2">
                  <Loader2 className="w-4 h-4 animate-spin text-red-400" />
                  Loading timeline...
                </div>
              ) : activities.length === 0 ? (
                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3 flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-white">Order received</p>
                    <p className="text-[11px] text-neutral-400 mt-0.5">
                      Created on {formatDateTime(activeOrder.createdAt)}. Updates appear here as our
                      team works on your request.
                    </p>
                  </div>
                </div>
              ) : (
                <ol className="space-y-2.5 border-l border-white/15 pl-3.5 ml-1.5">
                  {[...activities].reverse().map((act) => (
                    <li key={act.id} className="relative" data-testid="order-timeline-item">
                      <span className="w-2 h-2 rounded-full bg-red-400 absolute -left-[18px] top-1.5" />
                      <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-white">{act.title}</p>
                          <span className="text-[10px] text-neutral-400 shrink-0">
                            {formatDateTime(act.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-300 mt-1 whitespace-pre-wrap break-words">
                          {act.message}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {/* Delivery files if completed */}
            {(activeOrder.deliveryNotes ||
              (activeOrder.deliveryFileUrls && activeOrder.deliveryFileUrls.length > 0)) && (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" />
                  Delivery notes & files
                </div>
                {activeOrder.deliveryNotes && (
                  <p className="text-xs text-neutral-200">{activeOrder.deliveryNotes}</p>
                )}
                {activeOrder.deliveryFileUrls?.map((url, idx) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 underline mr-3"
                  >
                    File {idx + 1}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
            )}

            {payNotice && (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 text-xs text-emerald-200">
                {payNotice}
              </div>
            )}
            {payError && (
              <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-3 py-2 text-xs text-red-200">
                {payError}
              </div>
            )}

            {/* Action buttons: Pay now (when pending & unpaid) + Order again */}
            <div className="space-y-2 pt-1">
              {!["cancelled", "completed", "delivered"].includes((activeOrder.status || "").toLowerCase()) &&
                activeOrder.paymentStatus !== "paid" && (
                  <button
                    type="button"
                    disabled={payingOrderId === activeOrder.id}
                    onClick={() => handlePayNow(activeOrder)}
                    data-testid="order-pay-now-btn"
                    className="w-full min-h-[48px] rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2"
                  >
                    {payingOrderId === activeOrder.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <CreditCard className="w-4 h-4" />
                        Pay now (₹{Number(activeOrder.amountPaid || 0).toLocaleString("en-IN")})
                      </>
                    )}
                  </button>
                )}

              <button
                type="button"
                onClick={() => {
                  const pkg = buildFallbackPackage(activeOrder);
                  const reqText = activeOrder.requirements || "";
                  onSelectOrderId(null);
                  onOrderAgain(pkg, reqText);
                }}
                data-testid="order-again-btn"
                className="w-full min-h-[46px] rounded-xl bg-white/[0.07] hover:bg-white/10 border border-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Order again
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrdersTab;

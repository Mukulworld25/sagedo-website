import React, { useState, useEffect } from "react";
import { X, CheckCircle2, CreditCard, Loader2, ShieldCheck, Clock } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { queryClient } from "@/lib/queryClient";
import {
  calculateDueToday,
  type PaymentPlanType,
  type PricingPackage,
} from "@shared/pricing";
import { launchRazorpayInApp } from "../mobile-lib/razorpayCheckout";

interface MobileOrderSheetProps {
  pkg: PricingPackage;
  initialRequirements?: string;
  onClose: () => void;
  onOrderCreated?: (order: any) => void;
  onPaymentSuccess?: (order: any) => void;
  onOpenOrders?: () => void;
}

const PLATFORMS = ["WordPress", "Shopify", "Wix", "Custom", "Other"] as const;

export const MobileOrderSheet: React.FC<MobileOrderSheetProps> = ({
  pkg,
  initialRequirements = "",
  onClose,
  onOrderCreated,
  onPaymentSuccess,
  onOpenOrders,
}) => {
  const { user, isAuthenticated } = useAuth();
  const isMicro = pkg.track === "micro";
  const isSeoMicro = pkg.id === "seo_fix" || pkg.id === "full_visibility_fix";
  const isWaMicro = pkg.id === "whatsapp_autoreply";

  const canSplitHalf = !isMicro && (!pkg.allowedPlans || pkg.allowedPlans.includes("half")) && pkg.price >= 5000;
  const canSplit3x = !isMicro && (!pkg.allowedPlans || pkg.allowedPlans.includes("installment_3x")) && pkg.price >= 15000;

  const [email, setEmail] = useState(user?.email || "");
  const [name, setName] = useState(user?.name || "");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [platform, setPlatform] = useState<string>("WordPress");
  const [waNumber, setWaNumber] = useState("");
  const [businessType, setBusinessType] = useState("");
  const [requirements, setRequirements] = useState(initialRequirements);
  const [paymentPlan, setPaymentPlan] = useState<PaymentPlanType>("full");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [savedOrder, setSavedOrder] = useState<any | null>(null);
  const [paidSuccess, setPaidSuccess] = useState(false);

  useEffect(() => {
    if (user?.email && !email) setEmail(user.email);
    if (user?.name && !name) setName(user.name);
  }, [user, email, name]);

  const dueToday = calculateDueToday(pkg.price, isMicro ? "full" : paymentPlan);

  const buildRequirementsText = (): { ok: boolean; text?: string; error?: string } => {
    if (isSeoMicro && !initialRequirements) {
      const trimmedUrl = websiteUrl.trim();
      if (!trimmedUrl) {
        return { ok: false, error: "Please enter your website URL." };
      }
      const normalized = /^https?:\/\//i.test(trimmedUrl) ? trimmedUrl : `https://${trimmedUrl}`;
      try {
        const parsed = new URL(normalized);
        if (!parsed.hostname.includes(".")) throw new Error("Invalid host");
      } catch {
        return { ok: false, error: "Please enter a valid website URL (for example yourbusiness.in)." };
      }
      return { ok: true, text: `Website URL: ${normalized}\nPlatform: ${platform}` };
    }

    if (isWaMicro && !initialRequirements) {
      const cleanWa = waNumber.replace(/[\s\-()]/g, "");
      if (!/^\+?\d{10,15}$/.test(cleanWa)) {
        return { ok: false, error: "Please enter a valid 10 to 15 digit WhatsApp number." };
      }
      if (!businessType.trim()) {
        return { ok: false, error: "Please enter your business type." };
      }
      return {
        ok: true,
        text: `Business WhatsApp Number: ${waNumber.trim()}\nBusiness Type: ${businessType.trim()}`,
      };
    }

    const reqText = requirements.trim();
    if (!isMicro && reqText.length < 5) {
      return { ok: false, error: "Please add a short note about what you need." };
    }
    return { ok: true, text: reqText || initialRequirements || `${pkg.name} order` };
  };

  const startRazorpayForOrder = async (order: any) => {
    await launchRazorpayInApp({
      orderId: order.id,
      serviceName: pkg.name,
      customerName: name.trim() || user?.name || undefined,
      customerEmail: email.trim(),
      onSuccess: () => {
        setPaidSuccess(true);
        setStatusNotice(null);
        if (isAuthenticated) {
          void queryClient.invalidateQueries({ queryKey: ["/api/dashboard/orders"] });
        }
        onPaymentSuccess?.(order);
      },
      onDismiss: () => {
        setStatusNotice("Payment cancelled. Your order is saved and you can pay anytime.");
      },
      onError: (msg) => {
        setErrorMsg(msg);
      },
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/\S+@\S+\.\S+/.test(trimmedEmail)) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    const reqResult = buildRequirementsText();
    if (!reqResult.ok) {
      setErrorMsg(reqResult.error || "Please complete the required details.");
      return;
    }

    setSubmitting(true);
    try {
      let order = savedOrder;
      if (!order) {
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            customerName: name.trim() || undefined,
            customerEmail: trimmedEmail,
            packageId: pkg.id,
            serviceId: pkg.id,
            serviceName: pkg.name,
            requirements: reqResult.text,
            deliveryPreference: "email",
            paymentPlan: isMicro ? "full" : paymentPlan,
            isFreeOrder: false,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || "Could not create order.");
        }
        order = data;
        setSavedOrder(data);
        onOrderCreated?.(data);
        if (isAuthenticated) {
          void queryClient.invalidateQueries({ queryKey: ["/api/dashboard/orders"] });
        }
      }

      if (dueToday <= 0) {
        setPaidSuccess(true);
        return;
      }

      await startRazorpayForOrder(order);
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not start checkout. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Order ${pkg.name}`}
      data-testid="mobile-order-sheet"
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-end justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] bg-[#0B0F17] border-t border-white/15 rounded-t-3xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold text-red-400 uppercase tracking-wider">
              {pkg.sku}
            </span>
            <h2 className="text-lg font-bold text-white leading-snug">{pkg.name}</h2>
            <div className="flex items-center gap-2 mt-1 text-xs text-neutral-400">
              <span className="font-bold text-white">{pkg.displayPrice}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-emerald-400" />
                {pkg.slaProduction || pkg.deliverySLA}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order sheet"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-white/5 text-neutral-300 hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {paidSuccess ? (
          <div className="p-6 text-center space-y-4 overflow-y-auto">
            <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-bold text-white">Order Confirmed</h3>
            <p className="text-sm text-neutral-300">
              Your order #{String(savedOrder?.id || "").slice(0, 8)} is received and queued for our team.
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              {onOpenOrders && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOrders();
                  }}
                  className="w-full min-h-[48px] rounded-xl bg-red-600 text-white font-bold text-sm"
                >
                  View in Orders
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[44px] rounded-xl bg-white/10 text-white font-semibold text-sm"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {!isMicro && (
                <div>
                  <label htmlFor="sheet-name" className="block text-xs font-semibold text-neutral-300 mb-1.5">
                    Your Name
                  </label>
                  <input
                    id="sheet-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Rohan Verma"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#04060A] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-400"
                  />
                </div>
              )}

              <div>
                <label htmlFor="sheet-email" className="block text-xs font-semibold text-neutral-300 mb-1.5">
                  Email Address *
                </label>
                <input
                  id="sheet-email"
                  data-testid="order-sheet-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@business.in"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#04060A] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-400"
                />
              </div>

              {isSeoMicro && !initialRequirements ? (
                <>
                  <div>
                    <label htmlFor="sheet-website" className="block text-xs font-semibold text-neutral-300 mb-1.5">
                      Website URL *
                    </label>
                    <input
                      id="sheet-website"
                      data-testid="order-sheet-website"
                      type="text"
                      required
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      placeholder="https://yourbusiness.in"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#04060A] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-400"
                    />
                  </div>
                  <div>
                    <label htmlFor="sheet-platform" className="block text-xs font-semibold text-neutral-300 mb-1.5">
                      Website Platform
                    </label>
                    <select
                      id="sheet-platform"
                      value={platform}
                      onChange={(e) => setPlatform(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#04060A] border border-white/15 text-sm text-white focus:outline-none focus:border-red-400"
                    >
                      {PLATFORMS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              ) : isWaMicro && !initialRequirements ? (
                <>
                  <div>
                    <label htmlFor="sheet-wa" className="block text-xs font-semibold text-neutral-300 mb-1.5">
                      Business WhatsApp Number *
                    </label>
                    <input
                      id="sheet-wa"
                      data-testid="order-sheet-whatsapp"
                      type="tel"
                      required
                      value={waNumber}
                      onChange={(e) => setWaNumber(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#04060A] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-400"
                    />
                  </div>
                  <div>
                    <label htmlFor="sheet-biz" className="block text-xs font-semibold text-neutral-300 mb-1.5">
                      Business Type *
                    </label>
                    <input
                      id="sheet-biz"
                      data-testid="order-sheet-business-type"
                      type="text"
                      required
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value)}
                      placeholder="Dental clinic, retail shop, institute..."
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#04060A] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-400"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label htmlFor="sheet-req" className="block text-xs font-semibold text-neutral-300 mb-1.5">
                    What do you need? *
                  </label>
                  <textarea
                    id="sheet-req"
                    data-testid="order-sheet-requirements"
                    rows={3}
                    value={requirements}
                    onChange={(e) => setRequirements(e.target.value)}
                    placeholder="Share your website or business details..."
                    className="w-full p-3.5 rounded-xl bg-[#04060A] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-red-400"
                  />
                </div>
              )}

              {(canSplitHalf || canSplit3x) && (
                <div>
                  <p className="text-xs font-semibold text-neutral-300 mb-1.5">Payment Option</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentPlan("full")}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold ${
                        paymentPlan === "full"
                          ? "bg-red-500/15 border-red-400 text-white"
                          : "bg-[#04060A] border-white/10 text-neutral-400"
                      }`}
                    >
                      Pay Full (₹{pkg.price.toLocaleString("en-IN")})
                    </button>
                    {canSplitHalf && (
                      <button
                        type="button"
                        onClick={() => setPaymentPlan("half")}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold ${
                          paymentPlan === "half"
                            ? "bg-red-500/15 border-red-400 text-white"
                            : "bg-[#04060A] border-white/10 text-neutral-400"
                        }`}
                      >
                        50% Now (₹{calculateDueToday(pkg.price, "half").toLocaleString("en-IN")})
                      </button>
                    )}
                  </div>
                </div>
              )}

              {errorMsg && (
                <div role="alert" className="p-3 rounded-xl bg-red-500/15 border border-red-500/35 text-xs text-red-200">
                  {errorMsg}
                </div>
              )}

              {statusNotice && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200 space-y-2">
                  <p>{statusNotice}</p>
                  {savedOrder && onOpenOrders && isAuthenticated && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenOrders();
                      }}
                      className="underline font-semibold text-amber-300"
                    >
                      Go to Orders
                    </button>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2 text-[11px] text-neutral-400 pt-1">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Secure payment by Razorpay · GST invoice emailed</span>
              </div>
            </div>

            <div className="px-5 py-4 border-t border-white/10 bg-[#070A10] shrink-0 pb-safe">
              <button
                type="submit"
                disabled={submitting}
                data-testid="order-sheet-submit"
                className="w-full min-h-[48px] rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Starting Checkout...</span>
                  </>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4" />
                    <span>
                      {savedOrder ? `Retry Pay ₹${dueToday.toLocaleString("en-IN")}` : `Pay ₹${dueToday.toLocaleString("en-IN")}`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default MobileOrderSheet;

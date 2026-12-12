declare global {
  interface Window {
    Razorpay: any;
  }
}

export interface RazorpayCheckoutCallbacks {
  orderId: string;
  serviceName: string;
  customerName?: string;
  customerEmail?: string;
  onModalOpened?: () => void;
  onSuccess?: (verifyData: any) => void;
  onDismiss?: () => void;
  onError?: (message: string) => void;
}

/**
 * Lazy-loads Razorpay Checkout SDK only when payment is initiated, keeping /app initial JS fast.
 */
export function ensureRazorpayLoaded(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

/**
 * Creates a Razorpay order via /api/payment/create-order and opens the checkout modal inside /app.
 */
export async function launchRazorpayInApp({
  orderId,
  serviceName,
  customerName,
  customerEmail,
  onModalOpened,
  onSuccess,
  onDismiss,
  onError,
}: RazorpayCheckoutCallbacks): Promise<void> {
  const loaded = await ensureRazorpayLoaded();
  const RazorpayCtor = typeof window !== "undefined" ? window.Razorpay : undefined;
  if (!loaded && !RazorpayCtor) {
    onError?.("Payment window could not load. Check your connection and try again.");
    return;
  }

  const res = await fetch("/api/payment/create-order", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ orderId }),
  });

  const paymentOrder = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = paymentOrder.message || paymentOrder.error || "Could not start payment";
    onError?.(msg);
    throw new Error(msg);
  }

  const options = {
    key: paymentOrder.keyId || paymentOrder.key_id,
    amount: paymentOrder.amount_paise ?? paymentOrder.amount,
    currency: paymentOrder.currency || "INR",
    name: "SAGEDO",
    description: serviceName || paymentOrder.serviceName || "SAGEDO Service",
    order_id: paymentOrder.razorpayOrderId || paymentOrder.razorpay_order_id || paymentOrder.id,
    handler: async (rpResponse: any) => {
      try {
        const verifyRes = await fetch("/api/payment/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            razorpayOrderId: rpResponse.razorpay_order_id,
            razorpayPaymentId: rpResponse.razorpay_payment_id,
            razorpaySignature: rpResponse.razorpay_signature,
            orderId,
          }),
        });
        const verifyData = await verifyRes.json().catch(() => ({}));
        if (!verifyRes.ok) {
          onError?.(verifyData.message || "Payment verification failed. Please contact support.");
          return;
        }
        onSuccess?.(verifyData);
      } catch {
        onError?.("Payment verification failed. Please contact support.");
      }
    },
    prefill: {
      name: customerName || undefined,
      email: customerEmail || undefined,
    },
    theme: {
      color: "#dc2626",
    },
    modal: {
      ondismiss: () => {
        fetch("/api/payment/abandoned", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          keepalive: true,
          body: JSON.stringify({ orderId }),
        }).catch(() => {});
        onDismiss?.();
      },
    },
  };

  const rzp = new RazorpayCtor(options);
  if (typeof rzp.on === "function") {
    rzp.on("payment.failed", (failedEvent: any) => {
      const paymentId = failedEvent?.error?.metadata?.payment_id || "";
      const reason = failedEvent?.error?.description || failedEvent?.error?.reason || "Payment failed";
      fetch("/api/payment/failed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        keepalive: true,
        body: JSON.stringify({ orderId, paymentId, reason }),
      }).catch(() => {});
      onError?.("Payment was not completed. Your order is saved so you can retry anytime.");
    });
  }

  rzp.open();
  onModalOpened?.();
}

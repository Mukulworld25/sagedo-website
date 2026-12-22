import { Card } from "@/components/ui/card";
import { SeoHead } from "@/components/SeoHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { Upload, CheckCircle2, CreditCard, Sparkles, Plus, X, Star, LogIn, Loader2, Clock, Zap, Shield, ArrowRight, CalendarClock, Banknote, Award, TrendingUp, ShieldCheck, MessageCircle } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useSearch, Link, useLocation } from "wouter";
import { allServices } from "@/data/serviceData";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import RevealOnScroll from "@/components/ui/RevealOnScroll";
import OrderActivityFeed from "@/components/OrderActivityFeed";
import { getOrderStatusMeta } from "@shared/orderWorkflow";
import { AvailabilityBadge } from "@/components/AvailabilityBadge";
import { getPricingPackage, PricingPackage, ALL_PACKAGES, MICRO_FUNNEL_PACKAGES, SMB_LAUNCHPAD_PACKAGES, ENTERPRISE_SOVEREIGN_SUITES, calculateDueToday } from "@/config/pricing";
import { trackOrderPaid } from "@/hooks/useAnalytics";
import { getStoredVisitorContext } from "@/lib/visitorSignals";

// Declare Razorpay on window
declare global {
  interface Window {
    Razorpay: any;
  }
}

export default function Orders() {
  const { toast } = useToast();
  const searchString = useSearch();
  const [, navigate] = useLocation();
  const { isAuthenticated, isLoading } = useAuth();
  const [files, setFiles] = useState<File[]>([]);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    service: "",
    requirements: "",
    deliveryPreference: "platform" as "platform" | "email" | "whatsapp",
    whatsappNumber: "",
  });
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [selectedPackage, setSelectedPackage] = useState<PricingPackage | null>(null);
  const [activeTrack, setActiveTrack] = useState<'micro' | 'smb' | 'enterprise'>('micro');
  const [microWebsiteUrl, setMicroWebsiteUrl] = useState("");
  const [microPlatform, setMicroPlatform] = useState<"WordPress" | "Wix" | "Shopify" | "Webflow" | "custom" | "other">("WordPress");
  const [microWhatsappNumber, setMicroWhatsappNumber] = useState("");
  const [microBusinessType, setMicroBusinessType] = useState("");
  const [microBusinessHours, setMicroBusinessHours] = useState("");
  const [microGreetingMessage, setMicroGreetingMessage] = useState("");
  const [microAwayMessage, setMicroAwayMessage] = useState("");
  const [microFaqs, setMicroFaqs] = useState("");
  const [microQuickReplies, setMicroQuickReplies] = useState("");
  const [orderAmount, setOrderAmount] = useState(0); // Default 0
  const [isRazorpayLoaded, setIsRazorpayLoaded] = useState(false);
  const [isServiceLocked, setIsServiceLocked] = useState(false);
  const [paymentPlan, setPaymentPlan] = useState<'full' | 'half' | 'installment_3x'>('full');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [expandedTimelineOrderId, setExpandedTimelineOrderId] = useState<string | null>(null);

  const { data: myOrders = [] } = useQuery<any[]>({
    queryKey: ["/api/dashboard/orders"],
    enabled: isAuthenticated,
    staleTime: 15_000,
  });

  useEffect(() => {
    if (isAuthenticated && myOrders.length > 0 && !expandedTimelineOrderId) {
      setExpandedTimelineOrderId(myOrders[0].id);
    }
  }, [isAuthenticated, myOrders, expandedTimelineOrderId]);

  // Multi-service cart (up to 3 services)
  interface CartItem {
    id: string;
    name: string;
    price: number;
    isGoldenEligible: boolean;
  }
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isGoldenService, setIsGoldenService] = useState(false);

  // Calculate total from cart or selected package
  const cartTotal = cart.reduce((sum, item) => sum + (item.isGoldenEligible ? 0 : item.price), 0);
  const hasOnlyFreeServices = cart.length > 0 && cart.every(item => item.isGoldenEligible);

  // Calculate the actual amount due today based on payment plan
  const totalOrderValue = selectedPackage ? selectedPackage.price : (cartTotal > 0 ? cartTotal : orderAmount);
  const dueToday = (isGoldenService || hasOnlyFreeServices || totalOrderValue === 0)
    ? 0
    : calculateDueToday(totalOrderValue, paymentPlan);
  const remainingBalance = totalOrderValue - dueToday;
  const canUseInstallments = selectedPackage?.track !== 'micro' && totalOrderValue >= 15000;
  const canUseHalf = selectedPackage?.track !== 'micro' && totalOrderValue >= 5000;
  const isMicroPackage = selectedPackage?.track === 'micro';
  const isMicroSeoPackage = selectedPackage?.id === 'seo_fix' || selectedPackage?.id === 'full_visibility_fix';
  const isMicroWhatsappPackage = selectedPackage?.id === 'whatsapp_autoreply';
  const isBriefComplete = isMicroPackage
    ? (isMicroSeoPackage
        ? Boolean(microWebsiteUrl.trim())
        : Boolean(
            microWhatsappNumber.trim() &&
            microBusinessType.trim() &&
            microBusinessHours.trim() &&
            microGreetingMessage.trim() &&
            microAwayMessage.trim() &&
            microFaqs.trim() &&
            microQuickReplies.trim()
          ))
    : formData.requirements.trim().length > 10;

  // Resolve selected service details for the preview panel
  const selectedServiceDetails = (() => {
    if (cart.length > 0) {
      return allServices.find(s => s.id === cart[0].id) || null;
    }
    if (formData.service) {
      return allServices.find(s => s.name === formData.service) || null;
    }
    return null;
  })();

  // Read URL params and pre-fill form
  useEffect(() => {
    const params = new URLSearchParams(searchString);
    const serviceName = params.get('service');
    // SECURITY (CWE-472): Never trust ?price= query parameter. Lookup strictly via canonical SKU ID.
    const packageQueryId = params.get('package_id') || params.get('package') || params.get('id') || params.get('sku');
    const goldenTicketMode = params.get('useGoldenTicket');

    // Golden Ticket mode - show info toast
    if (goldenTicketMode === 'true') {
      setTimeout(() => {
        toast({
          title: "🎟️ Starter Credit Mode!",
          description: "Select any eligible service below and it will be FREE!",
        });
      }, 500);
    }

    // Resolve package via canonical pricing catalog
    let resolvedPkg: PricingPackage | undefined = undefined;
    if (packageQueryId) {
      resolvedPkg = getPricingPackage(packageQueryId);
    }
    if (!resolvedPkg && serviceName) {
      resolvedPkg = getPricingPackage(serviceName) || ALL_PACKAGES.find(p => p.name.toLowerCase() === serviceName.toLowerCase());
    }

    if (resolvedPkg?.id === 'consult_0') {
      navigate(`/book-call?service=${encodeURIComponent(resolvedPkg.name)}`);
      return;
    }

    if (resolvedPkg) {
      setSelectedPackage(resolvedPkg);
      if (resolvedPkg.track === 'micro' || resolvedPkg.allowedPlans?.length === 1) {
        setPaymentPlan('full');
      }
      if (resolvedPkg.track === 'micro' || resolvedPkg.track === 'smb' || resolvedPkg.track === 'enterprise') {
        setActiveTrack(resolvedPkg.track);
      }
      setFormData(prev => ({ ...prev, service: resolvedPkg.name }));
      setIsServiceLocked(true);
      setIsGoldenService(false);
      setOrderAmount(resolvedPkg.price);
      setCart([{
        id: resolvedPkg.id,
        name: resolvedPkg.name,
        price: resolvedPkg.price,
        isGoldenEligible: false,
      }]);
    } else if (serviceName) {
      // Legacy service fallback
      const legacyService = allServices.find(s => s.name === serviceName || s.id === packageQueryId);
      if (legacyService) {
        const isGolden = legacyService.isGoldenEligible;
        setIsGoldenService(isGolden);
        setFormData(prev => ({ ...prev, service: legacyService.name }));
        setIsServiceLocked(true);
        setCart([{
          id: legacyService.id,
          name: legacyService.name,
          price: legacyService.price,
          isGoldenEligible: isGolden,
        }]);
        setOrderAmount(isGolden ? 0 : legacyService.price);
      } else {
        setSelectedPackage(null);
        setFormData(prev => ({ ...prev, service: "" }));
        setOrderAmount(0);
        setCart([]);
        setIsServiceLocked(false);
        setIsGoldenService(false);
      }
    } else {
      // Direct visit - Clean slate, require package selection before submit
      setSelectedPackage(null);
      setFormData(prev => ({ ...prev, service: "" }));
      setOrderAmount(0);
      setCart([]);
      setIsServiceLocked(false);
      setIsGoldenService(false);
    }
  }, [searchString]);

  // Lazy-load Razorpay SDK only when needed (interaction or payment initiation) so initial page load is fast
  const ensureRazorpayLoaded = (): Promise<boolean> => {
    if (typeof window === 'undefined') return Promise.resolve(false);
    if ((window as any).Razorpay) {
      if (!isRazorpayLoaded) setIsRazorpayLoaded(true);
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      const existing = document.querySelector<HTMLScriptElement>('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
      if (existing) {
        if ((window as any).Razorpay) {
          setIsRazorpayLoaded(true);
          resolve(true);
          return;
        }
        existing.addEventListener('load', () => {
          setIsRazorpayLoaded(true);
          resolve(true);
        }, { once: true });
        existing.addEventListener('error', () => resolve(false), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => {
        setIsRazorpayLoaded(true);
        resolve(true);
      };
      script.onerror = () => {
        console.warn("Razorpay SDK could not be loaded.");
        setIsRazorpayLoaded(false);
        resolve(false);
      };
      document.body.appendChild(script);
    });
  };

  const uploadMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const response = await fetch(`/api/upload`, {
        method: "POST",
        body: data,
        credentials: "include",
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Upload failed");
      }
      return response.json();
    },
  });

  const launchRazorpayCheckout = async (
    orderId: string,
    customerName: string,
    customerEmail: string,
    serviceDescription: string
  ) => {
    const loaded = await ensureRazorpayLoaded();
    const RazorpayCtor = (window as any).Razorpay;
    if (!loaded && !RazorpayCtor) {
      toast({
        title: "Payment Gateway Loading",
        description: "Razorpay checkout could not load. Please check your connection and try again.",
        variant: "destructive",
      });
      return;
    }

    try {
      const visitorCtx = getStoredVisitorContext();
      const res = await fetch('/api/payment/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          orderId,
          track: visitorCtx.track,
          ageBand: visitorCtx.ageBand,
          workStyle: visitorCtx.workStyle,
        }),
      });

      const paymentOrder = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(paymentOrder.message || paymentOrder.error || 'Failed to create payment order');
      }

      const options = {
        key: paymentOrder.keyId || paymentOrder.key_id,
        amount: paymentOrder.amount_paise ?? paymentOrder.amount,
        currency: paymentOrder.currency || 'INR',
        name: 'SAGEDO',
        description: serviceDescription || paymentOrder.serviceName || 'SAGEDO Service',
        order_id: paymentOrder.razorpayOrderId || paymentOrder.razorpay_order_id || paymentOrder.id,
        handler: async function (rpResponse: any) {
          try {
            const verifyResponse = await fetch('/api/payment/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({
                razorpayOrderId: rpResponse.razorpay_order_id,
                razorpayPaymentId: rpResponse.razorpay_payment_id,
                razorpaySignature: rpResponse.razorpay_signature,
                orderId,
              }),
            });

            if (verifyResponse.ok) {
              trackOrderPaid({
                orderId,
                value: dueToday,
                serviceName: serviceDescription || paymentOrder.serviceName || 'SAGEDO Service',
              });
              navigate(`/order-success?orderId=${encodeURIComponent(orderId)}`);
            } else {
              const verifyErr = await verifyResponse.json().catch(() => ({}));
              throw new Error(verifyErr.message || 'Payment verification failed');
            }
          } catch (error: any) {
            toast({
              title: "Payment Verification Failed",
              description: error?.message || "Please contact support.",
              variant: "destructive",
            });
          }
        },
        prefill: {
          name: customerName || undefined,
          email: customerEmail,
        },
        theme: {
          color: '#3399cc',
        },
        modal: {
          ondismiss: function () {
            fetch('/api/payment/abandoned', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              keepalive: true,
              body: JSON.stringify({ orderId }),
            }).catch(() => {});
            toast({
              title: "Payment Cancelled",
              description: "Your order is saved. You can complete payment anytime.",
            });
          },
        },
      };

      const razorpay = new (RazorpayCtor || window.Razorpay)(options);
      if (typeof razorpay.on === 'function') {
        razorpay.on('payment.failed', (failedEvent: any) => {
          const paymentId = failedEvent?.error?.metadata?.payment_id || '';
          const reason = failedEvent?.error?.description || failedEvent?.error?.reason || 'Payment failed';
          fetch('/api/payment/failed', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            keepalive: true,
            body: JSON.stringify({ orderId, paymentId, reason }),
          }).catch(() => {});
          toast({
            title: "Payment Not Completed",
            description: "Your order is saved. You can retry payment or contact us on WhatsApp.",
            variant: "destructive",
          });
        });
      }
      razorpay.open();
    } catch (error: any) {
      console.error('Payment initiation error:', error);
      setOrderError(error?.message || "Could not initiate payment. Please try again.");
      toast({
        title: "Payment Error",
        description: error?.message || "Could not initiate payment. Please try again.",
        variant: "destructive",
      });
    }
  };

  const orderMutation = useMutation({
    mutationFn: async (orderData: any) => {
      const response = await apiRequest("POST", "/api/orders", orderData);
      return response;
    },
    onSuccess: async (response: Response) => {
      const data = await response.json();
      const orderId = data.id;
      setCreatedOrderId(orderId);

      // If it's a FREE Golden Ticket service, skip payment and show success
      if (isGoldenService || hasOnlyFreeServices || totalOrderValue === 0) {
        navigate(`/order-success?orderId=${encodeURIComponent(orderId)}`);
        return;
      }

      const serviceLabel = selectedPackage ? selectedPackage.name : (formData.service || 'SAGEDO Service');
      await launchRazorpayCheckout(orderId, formData.name, formData.email, serviceLabel);
    },
    onError: (error: Error) => {
      setOrderError(error.message || "Could not submit your order. Please try again.");
      toast({
        title: "Order Submission Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
  const MACRO_EXTENSIONS = ['.doc', '.zip'];
  const ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.zip', '.txt'];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const selectedFiles = Array.from(e.target.files);

    for (const file of selectedFiles) {
      if (file.size > MAX_FILE_SIZE) {
        toast({
          title: "File Exceeds 5MB Limit",
          description: `"${file.name}" is ${(file.size / 1024 / 1024).toFixed(2)} MB. Maximum allowed size is 5MB.`,
          variant: "destructive",
        });
        e.target.value = "";
        return;
      }

      const ext = '.' + file.name.split('.').pop()?.toLowerCase();
      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        toast({
          title: "Unsupported File Format",
          description: `"${file.name}" is not an allowed file type. Allowed: PDF, DOC, DOCX, JPG, PNG, ZIP, TXT.`,
          variant: "destructive",
        });
        e.target.value = "";
        return;
      }

      if (MACRO_EXTENSIONS.includes(ext) && !isAuthenticated) {
        toast({
          title: "Authentication Required",
          description: `Uploading macro-capable or archive files (${ext}) requires logging in first for malware screening.`,
          variant: "destructive",
        });
        e.target.value = "";
        return;
      }
    }

    setFiles(selectedFiles);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedPackage && !isGoldenService) {
      toast({
        title: "No Package Selected",
        description: "Please select a valid package before submitting your order.",
        variant: "destructive",
      });
      return;
    }

    if (!formData.email) {
      toast({
        title: "Missing Information",
        description: "Please enter your email address.",
        variant: "destructive",
      });
      return;
    }

    // Micro SKU minimal intake validation & serialization into existing requirements field
    let finalRequirements = formData.requirements;
    let finalDeliveryPreference = formData.deliveryPreference;
    const cleanPhone = formData.whatsappNumber.replace(/[\s\-]/g, '');

    if (isMicroPackage) {
      finalDeliveryPreference = 'email';
      if (isMicroSeoPackage) {
        const trimmedUrl = microWebsiteUrl.trim();
        if (!trimmedUrl) {
          toast({
            title: "Website URL Required",
            description: "Please enter the website URL you want us to audit and fix.",
            variant: "destructive",
          });
          return;
        }
        const normalizedUrl = /^https?:\/\//i.test(trimmedUrl) ? trimmedUrl : `https://${trimmedUrl}`;
        try {
          const parsedUrl = new URL(normalizedUrl);
          if (!parsedUrl.hostname.includes('.')) {
            throw new Error("Invalid domain");
          }
        } catch {
          toast({
            title: "Invalid Website URL",
            description: "Please enter a valid website URL (for example https://yourbusiness.in).",
            variant: "destructive",
          });
          return;
        }
        finalRequirements = `Website URL: ${normalizedUrl}\nPlatform: ${microPlatform}`;
      } else if (isMicroWhatsappPackage) {
        const cleanMicroWa = microWhatsappNumber.replace(/[\s\-()]/g, '');
        if (!cleanMicroWa || !/^\+?\d{10,15}$/.test(cleanMicroWa)) {
          toast({
            title: "Invalid Business WhatsApp Number",
            description: "Please enter a valid 10 to 15 digit WhatsApp number (for example +91 98765 43210).",
            variant: "destructive",
          });
          return;
        }
        if (!microBusinessType.trim()) {
          toast({
            title: "Business Type Required",
            description: "Please enter your business type (for example dental clinic, clothing store, manufacturer).",
            variant: "destructive",
          });
          return;
        }
        if (!microBusinessHours.trim()) {
          toast({
            title: "Business Hours Required",
            description: "Please enter your working days and hours (for example Mon to Sat, 10 AM to 7 PM).",
            variant: "destructive",
          });
          return;
        }
        if (!microGreetingMessage.trim()) {
          toast({
            title: "Greeting Message Required",
            description: "Please enter the welcome greeting customers should receive first.",
            variant: "destructive",
          });
          return;
        }
        if (!microAwayMessage.trim()) {
          toast({
            title: "Away Message Required",
            description: "Please enter the reply customers should receive after business hours.",
            variant: "destructive",
          });
          return;
        }
        if (!microFaqs.trim()) {
          toast({
            title: "FAQs Required",
            description: "Please list the common questions and answers your customers ask.",
            variant: "destructive",
          });
          return;
        }
        if (!microQuickReplies.trim()) {
          toast({
            title: "Quick Replies Required",
            description: "Please enter short quick-reply options (for example Price list, Location, Book call).",
            variant: "destructive",
          });
          return;
        }
        finalRequirements = [
          `Business WhatsApp Number: ${microWhatsappNumber.trim()}`,
          `Business Type: ${microBusinessType.trim()}`,
          `Business Hours: ${microBusinessHours.trim()}`,
          `Greeting Message: ${microGreetingMessage.trim()}`,
          `Away Message: ${microAwayMessage.trim()}`,
          `FAQs:\n${microFaqs.trim()}`,
          `Quick Replies:\n${microQuickReplies.trim()}`,
        ].join("\n\n");
      }
    } else if (formData.deliveryPreference === 'whatsapp') {
      const INDIAN_PHONE_REGEX = /^(?:\+91|0)?[6-9]\d{9}$/;
      if (!cleanPhone || !INDIAN_PHONE_REGEX.test(cleanPhone)) {
        toast({
          title: "Invalid WhatsApp Number",
          description: "Please enter a valid Indian mobile number (e.g. +91 98765 43210 or 9876543210) for WhatsApp delivery.",
          variant: "destructive",
        });
        return;
      }
    }

    let fileUrls: string[] = [];

    if (!isMicroPackage && files.length > 0) {
      const uploadFormData = new FormData();
      files.forEach((file) => {
        uploadFormData.append("files", file);
      });

      try {
        const uploadResult = await uploadMutation.mutateAsync(uploadFormData);
        fileUrls = uploadResult.urls;
      } catch (error: any) {
        toast({
          title: "File Upload Failed",
          description: error?.message || "Please try again or proceed without files.",
          variant: "destructive",
        });
        return;
      }
    }

    // Build payment plan details to append to requirements
    const isFree = isGoldenService || hasOnlyFreeServices;
    let paymentPlanText = '';
    if (!isFree && paymentPlan !== 'full') {
      const planName = paymentPlan === 'half' ? '50/50 Split' : '3-Part Installments';
      paymentPlanText = `\n\n--- PAYMENT PLAN ---\nPlan: ${planName}\nTotal Contract: ₹${totalOrderValue.toLocaleString('en-IN')}\nDue Today: ₹${dueToday.toLocaleString('en-IN')}\nRemaining: ₹${remainingBalance.toLocaleString('en-IN')}${paymentPlan === 'half' ? ' (due on delivery)' : ` (₹${Math.ceil(totalOrderValue / 3).toLocaleString('en-IN')} at milestone + ₹${(totalOrderValue - Math.ceil(totalOrderValue / 3) * 2).toLocaleString('en-IN')} on delivery)`}\n90% Money-Back Guarantee Acknowledged: Yes\n---`;
    }

    let deliveryNote = '';
    if (!isMicroPackage && finalDeliveryPreference === 'whatsapp') {
      deliveryNote = `\n\n--- DELIVERY PREFERENCE: WhatsApp (${cleanPhone}) ---`;
    }

    const pkgId = selectedPackage?.id || (isGoldenService ? 'starter_credit' : '');
    const pkgName = selectedPackage?.name || formData.service || 'SAGEDO Service';
    const effectivePlan = isMicroPackage ? 'full' : paymentPlan;
    setOrderError(null);

    const visitorCtx = getStoredVisitorContext();
    orderMutation.mutate({
      customerName: isMicroPackage ? undefined : formData.name,
      customerEmail: formData.email,
      packageId: pkgId,
      serviceId: pkgId,
      serviceName: pkgName,
      requirements: (finalRequirements || '') + paymentPlanText + deliveryNote,
      fileUrls,
      deliveryPreference: finalDeliveryPreference,
      whatsappNumber: !isMicroPackage && finalDeliveryPreference === 'whatsapp' ? cleanPhone : undefined,
      paymentPlan: effectivePlan,
      isFreeOrder: isFree,
      track: visitorCtx.track,
      ageBand: visitorCtx.ageBand,
      workStyle: visitorCtx.workStyle,
    });
  };

  const handlePayment = async () => {
    if (!createdOrderId) return;
    const serviceLabel = selectedPackage ? selectedPackage.name : (formData.service || 'SAGEDO Service');
    await launchRazorpayCheckout(createdOrderId, formData.name, formData.email, serviceLabel);
  };



  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 lg:px-8 relative overflow-hidden" style={{ backgroundColor: '#08080a' }}>
      <SeoHead
        path="/orders"
        title="Order Services & Checkout | SAGEDO India"
        description="Start your SAGEDO order from Rs 499, choose LaunchPad or Enterprise tiers, and pay securely via Razorpay with GST invoicing."
      />
      {/* Task W: Visible Atmospheric Hero Background (Crimson Radial Glow + Tech Grid) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true" data-testid="orders-atmospheric-bg">
        {/* 1. Tech Grid Matrix with radial fade mask */}
        <div 
          className="absolute inset-0"
          style={{
            backgroundImage: `linear-gradient(to right, rgba(255, 255, 255, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.08) 1px, transparent 1px)`,
            backgroundSize: '40px 40px',
            maskImage: 'radial-gradient(ellipse 80% 60% at 50% 25%, #000 35%, transparent 85%)',
            WebkitMaskImage: 'radial-gradient(ellipse 80% 60% at 50% 25%, #000 35%, transparent 85%)'
          }}
        />

        {/* 2. Primary Crimson Core Glow behind hero title and stat cards */}
        <div 
          className="absolute -top-12 left-1/2 -translate-x-1/2 w-[850px] h-[550px]"
          style={{
            background: 'radial-gradient(circle 420px at 50% 45%, rgba(220, 38, 38, 0.25) 0%, rgba(185, 28, 28, 0.12) 45%, transparent 70%)',
            filter: 'blur(35px)',
          }}
        />

        {/* 3. Secondary subtle right-side ambient crimson glow */}
        <div 
          className="absolute top-28 right-[5%] w-[450px] h-[450px]"
          style={{
            background: 'radial-gradient(circle 260px at 50% 50%, rgba(220, 38, 38, 0.14) 0%, transparent 70%)',
            filter: 'blur(45px)',
          }}
        />
      </div>

      <div className="max-w-7xl mx-auto relative z-10">
        {isAuthenticated && myOrders.length > 0 && (
          <Card className="glass p-5 sm:p-6 mb-8 border border-border/50" data-testid="orders-page-timeline-card">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-xl font-bold text-foreground">Your Orders &amp; Status Timeline</h2>
                <p className="text-xs text-muted-foreground">
                  Live status updates match your /app Orders tab.
                </p>
              </div>
              <Badge variant="outline" className="w-fit text-xs">
                {myOrders.length} {myOrders.length === 1 ? "Order" : "Orders"}
              </Badge>
            </div>
            <div className="space-y-3">
              {myOrders.map((ord: any) => {
                const meta = getOrderStatusMeta(ord.status);
                const isExpanded = expandedTimelineOrderId === ord.id;
                return (
                  <div
                    key={ord.id}
                    data-testid={`customer-order-row-${ord.id}`}
                    className="rounded-xl border border-border/50 bg-card/40 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-foreground text-sm">{ord.serviceName}</p>
                        <p className="text-xs text-muted-foreground">
                          #{String(ord.id).slice(-8).toUpperCase()} · ₹{Number(ord.amountPaid || 0).toLocaleString("en-IN")} · {ord.createdAt ? new Date(ord.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={meta.key === "delivered" ? "default" : "secondary"}
                          data-testid={`customer-order-status-${ord.id}`}
                        >
                          {meta.label}
                        </Badge>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          data-testid={`customer-order-timeline-toggle-${ord.id}`}
                          onClick={() => setExpandedTimelineOrderId(isExpanded ? null : ord.id)}
                          className="h-8 text-xs"
                        >
                          {isExpanded ? "Hide Timeline" : "View Timeline"}
                        </Button>
                      </div>
                    </div>
                    {isExpanded && (
                      <div className="pt-3 border-t border-border/40" data-testid={`customer-order-timeline-${ord.id}`}>
                        <OrderActivityFeed orderId={ord.id} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {/* Split Layout Container - increased gap */}
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-16">

          {/* Left Side - Form Content (Rendered first on mobile and desktop) */}
          <div className="flex-1 lg:max-w-xl lg:pr-8 order-1 lg:order-1">
            <div className="text-center lg:text-left mb-6">
              <h1 className="text-4xl md:text-5xl font-black text-foreground mb-3">
                Place Your Order
              </h1>
              <p className="text-base sm:text-lg text-muted-foreground">
                Tell us what you need. Micro SEO fixes deliver in 48 hours; website and CRM builds follow each package window below.
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-1.5" data-testid="orders-availability-strip">
                <AvailabilityBadge bucket="short" compact />
                <AvailabilityBadge bucket="build" />
              </div>
            </div>

            {/* Results Wall — Real Outcomes from Case Studies */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-6">
              <div className="p-3 rounded-xl bg-card/60 border border-border/40 flex flex-col h-full">
                <div className="flex items-center gap-1.5 text-primary text-xs font-semibold mb-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Genesis</span>
                </div>
                <span className="text-lg sm:text-xl font-black text-foreground">1,400+</span>
                <span className="text-[11px] text-muted-foreground leading-tight">Waitlist Signups</span>
              </div>
              <div className="p-3 rounded-xl bg-card/60 border border-border/40 flex flex-col h-full">
                <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-semibold mb-1">
                  <Zap className="w-3.5 h-3.5" />
                  <span>Elevate</span>
                </div>
                <span className="text-lg sm:text-xl font-black text-emerald-400">+400%</span>
                <span className="text-[11px] text-muted-foreground leading-tight">Booking Surge</span>
              </div>
              <div className="p-3 rounded-xl bg-card/60 border border-border/40 flex flex-col h-full">
                <div className="flex items-center gap-1.5 text-blue-400 text-xs font-semibold mb-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Speed</span>
                </div>
                <span className="text-lg sm:text-xl font-black text-blue-400">24–48h</span>
                <span className="text-[11px] text-muted-foreground leading-tight">First Prototype</span>
              </div>
              <div className="p-3 rounded-xl bg-card/60 border border-border/40 flex flex-col h-full">
                <div className="flex items-center gap-1.5 text-amber-400 text-xs font-semibold mb-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Quality</span>
                </div>
                <span className="text-lg sm:text-xl font-black text-amber-400">100%</span>
                <span className="text-[11px] text-muted-foreground leading-tight">Human-Reviewed</span>
              </div>
            </div>

            {/* Cart / Selected Services Banner */}
            {cart.length > 0 && (
              <Card className={`glass p-6 mb-8 border-2 ${isGoldenService || hasOnlyFreeServices ? 'border-yellow-500/50 bg-gradient-to-r from-yellow-500/10 to-amber-500/10' : 'border-primary/50 bg-gradient-to-r from-primary/10 to-destructive/10'}`}>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-foreground flex items-center gap-2">
                      {isGoldenService || hasOnlyFreeServices ? (
                        <>
                          <Star className="w-5 h-5 text-yellow-500 fill-yellow-500" />
                          Starter Credit Service - FREE!
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-5 h-5 text-green-500" />
                          Your Order ({cart.length}/3 services)
                        </>
                      )}
                    </h3>
                    {cart.length < 3 && !hasOnlyFreeServices && !isServiceLocked && (
                      <Link href="/services">
                        <Button variant="outline" className="h-11 lg:h-8 px-3 text-xs gap-1">
                          <Plus className="w-4 h-4" /> Add More
                        </Button>
                      </Link>
                    )}
                  </div>

                  {/* Cart Items */}
                  {cart.map((item) => (
                    <div key={item.id} className="flex items-center justify-between p-3 rounded-lg bg-background/50">
                      <div className="flex items-center gap-3">
                        <span className="font-medium text-foreground">{item.name}</span>
                        {item.isGoldenEligible && (
                          <Badge className="bg-gradient-to-r from-yellow-400 to-amber-600 text-black text-xs">
                            FREE
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        {item.isGoldenEligible ? (
                          <span className="text-green-500 font-bold">₹0</span>
                        ) : (
                          <span className="text-primary font-bold">₹{item.price}</span>
                        )}
                        <button
                          type="button"
                          onClick={() => setCart(cart.filter(c => c.id !== item.id))}
                          className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-muted-foreground hover:text-destructive transition-colors"
                          aria-label="Remove item"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* Total */}
                  <div className="flex items-center justify-between pt-3 border-t border-border/30">
                    <span className="text-muted-foreground">Total</span>
                    {hasOnlyFreeServices ? (
                      <span className="text-2xl font-black text-green-500">FREE</span>
                    ) : (
                      <span className="text-2xl font-black text-primary">₹{cartTotal}</span>
                    )}
                  </div>
                </div>
              </Card>
            )}

            <Card className="glass p-8">
              {/* 3-Step Execution Checklist / Progress Indicator */}
              {/* Step Progress Indicator - Mobile-responsive no-truncation */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2 p-1.5 rounded-xl bg-neutral-900/80 border border-neutral-800/80 text-[11px] sm:text-xs mb-6">
                <div className={`flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 sm:px-2 rounded-lg font-medium transition-all ${
                  formData.email ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/50' : 'bg-neutral-800/50 text-neutral-300'
                }`}>
                  {formData.email ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> : <span className="w-4 h-4 rounded-full bg-neutral-700 text-[10px] flex items-center justify-center text-white font-bold shrink-0">1</span>}
                  <span className="whitespace-nowrap"><span className="hidden sm:inline">01 </span>Details</span>
                </div>
                <div className={`flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 sm:px-2 rounded-lg font-medium transition-all ${
                  isBriefComplete ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/50' : 'bg-neutral-800/50 text-neutral-300'
                }`}>
                  {isBriefComplete ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> : <span className="w-4 h-4 rounded-full bg-neutral-700 text-[10px] flex items-center justify-center text-white font-bold shrink-0">2</span>}
                  <span className="whitespace-nowrap"><span className="hidden sm:inline">02 </span>Brief</span>
                </div>
                <div className={`flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 sm:px-2 rounded-lg font-medium transition-all ${
                  termsAccepted ? 'bg-primary/20 text-primary border border-primary/40' : 'bg-neutral-800/50 text-neutral-400'
                }`}>
                  <span className="w-4 h-4 rounded-full bg-primary/30 text-[10px] flex items-center justify-center text-primary font-bold shrink-0">3</span>
                  <span className="whitespace-nowrap"><span className="hidden sm:inline">03 </span>Confirm</span>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Name / Company Name (omitted on quick micro SKUs to keep checkout minimal) */}
                {!isMicroPackage && (
                  <div className="space-y-2">
                    <Label htmlFor="name" className="text-foreground">
                      Name / Company Name
                    </Label>
                    <Input
                      id="name"
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="E.g., Jane Doe or Acme Corp"
                      className="glass border-border/50"
                    />
                  </div>
                )}

                {/* Email - Primary field */}
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-foreground">
                    Email Address <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="your@email.com"
                    data-testid="input-email"
                    required
                    className="glass border-border/50"
                  />
                  <p className="text-xs text-muted-foreground">
                    {isMicroPackage
                      ? "We only use this to send your human-signed report and GST invoice."
                      : "We'll send order updates to this email"}
                  </p>
                </div>

                {/* Package / Service Tier Selection (P0 Security: Lock Orders to Server-Validated SKUs) */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-foreground font-semibold text-sm">
                      Package / Service Tier <span className="text-destructive">*</span>
                    </Label>
                    {selectedPackage && !isServiceLocked && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedPackage(null);
                          setOrderAmount(0);
                          setCart([]);
                          setFormData(prev => ({ ...prev, service: "" }));
                        }}
                        className="h-7 text-xs text-primary hover:text-primary/80"
                      >
                        Change Package
                      </Button>
                    )}
                  </div>

                  {selectedPackage ? (
                    <div className="p-4 rounded-xl border-2 border-primary/50 bg-gradient-to-r from-primary/10 via-background to-primary/5 flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="outline" className="text-xs uppercase font-mono tracking-wider border-primary/40 text-primary">
                            {selectedPackage.sku}
                          </Badge>
                          <span className="font-bold text-foreground text-base">{selectedPackage.name}</span>
                          {selectedPackage.isPopular && (
                            <Badge className="bg-primary/20 text-primary border-primary/30 text-[10px]">
                              Popular
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1.5">{selectedPackage.tagline}</p>
                        <div className="flex items-center gap-1.5 mt-2.5 text-xs text-emerald-400 font-medium">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>{selectedPackage.deliverySLA}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-xl font-black text-primary">{selectedPackage.priceDisplay}</span>
                        <p className="text-[10px] text-muted-foreground">Fixed Sovereign Price</p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {/* Track Selector Tabs */}
                      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-neutral-900 border border-neutral-800">
                        <button
                          type="button"
                          onClick={() => setActiveTrack('micro')}
                          className={`py-2 px-2.5 rounded-lg text-xs font-semibold transition-all ${
                            activeTrack === 'micro'
                              ? 'bg-primary text-white shadow-sm'
                              : 'text-neutral-400 hover:text-white'
                          }`}
                        >
                          Quick Fixes (₹499 to ₹1,500)
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTrack('smb')}
                          className={`py-2 px-2.5 rounded-lg text-xs font-semibold transition-all ${
                            activeTrack === 'smb'
                              ? 'bg-primary text-white shadow-sm'
                              : 'text-neutral-400 hover:text-white'
                          }`}
                        >
                          SMB LaunchPad (₹15k to ₹50k)
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTrack('enterprise')}
                          className={`py-2 px-2.5 rounded-lg text-xs font-semibold transition-all ${
                            activeTrack === 'enterprise'
                              ? 'bg-primary text-white shadow-sm'
                              : 'text-neutral-400 hover:text-white'
                          }`}
                        >
                          Enterprise (₹45k to ₹3.5L)
                        </button>
                      </div>

                      {/* Packages Grid */}
                      <div className="grid grid-cols-1 gap-2.5">
                        {(activeTrack === 'micro'
                          ? MICRO_FUNNEL_PACKAGES
                          : activeTrack === 'smb'
                            ? SMB_LAUNCHPAD_PACKAGES
                            : ENTERPRISE_SOVEREIGN_SUITES
                        ).map((pkg) => (
                          <div
                            key={pkg.id}
                            onClick={() => {
                              setSelectedPackage(pkg);
                              if (pkg.track === 'micro') {
                                setPaymentPlan('full');
                              }
                              setOrderAmount(pkg.price);
                              setFormData(prev => ({ ...prev, service: pkg.name }));
                              setCart([{
                                id: pkg.id,
                                name: pkg.name,
                                price: pkg.price,
                                isGoldenEligible: false,
                              }]);
                            }}
                            className="p-3.5 rounded-xl border border-border/60 hover:border-primary/60 bg-neutral-900/60 hover:bg-primary/5 cursor-pointer transition-all flex items-center justify-between gap-3 group"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm text-foreground group-hover:text-primary transition-colors">
                                  {pkg.name}
                                </span>
                                {pkg.isPopular && (
                                  <Badge className="bg-primary/20 text-primary border-primary/30 text-[10px] py-0">
                                    Popular
                                  </Badge>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground line-clamp-1">{pkg.tagline}</p>
                              <p className="text-[11px] text-emerald-400/90 flex items-center gap-1">
                                <Clock className="w-3 h-3" /> {pkg.deliverySLA}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-base font-black text-foreground group-hover:text-primary transition-colors">
                                {pkg.priceDisplay}
                              </span>
                              <p className="text-[10px] text-muted-foreground">{pkg.sku}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                      <p className="text-xs text-amber-400/90 flex items-center gap-1.5 pt-1">
                        <Shield className="w-3.5 h-3.5 shrink-0" />
                        Select a package above to continue. All orders backed by 48-Hour Functional Prototype Guarantee.
                      </p>
                    </div>
                  )}
                </div>

                {/* Requirements: targeted micro intake OR full custom project brief */}
                {isMicroPackage ? (
                  <div className="space-y-4">
                    {isMicroSeoPackage && (
                      <>
                        <div className="space-y-2">
                          <Label htmlFor="micro-website-url" className="text-foreground">
                            Website URL <span className="text-destructive">*</span>
                          </Label>
                          <Input
                            id="micro-website-url"
                            type="url"
                            value={microWebsiteUrl}
                            onChange={(e) => setMicroWebsiteUrl(e.target.value)}
                            placeholder="https://yourbusiness.in"
                            required
                            data-testid="input-micro-website-url"
                            className="glass border-border/50"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="micro-platform" className="text-foreground">
                            Website Platform <span className="text-destructive">*</span>
                          </Label>
                          <select
                            id="micro-platform"
                            value={microPlatform}
                            onChange={(e) => setMicroPlatform(e.target.value as any)}
                            data-testid="select-micro-platform"
                            className="flex h-10 w-full rounded-md border border-border/50 bg-neutral-900 px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                          >
                            <option value="WordPress">WordPress</option>
                            <option value="Wix">Wix</option>
                            <option value="Shopify">Shopify</option>
                            <option value="Webflow">Webflow</option>
                            <option value="custom">custom</option>
                            <option value="other">other</option>
                          </select>
                        </div>
                      </>
                    )}

                    {isMicroWhatsappPackage && (
                      <>
                        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-2" data-testid="wa-what-we-need-list">
                          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                            What we need from you
                          </p>
                          <ul className="space-y-1 text-xs text-neutral-200 list-disc pl-4">
                            <li>Business WhatsApp number and business type</li>
                            <li>Business hours (open days and timings)</li>
                            <li>Greeting message for new chats</li>
                            <li>Away message for after-hours messages</li>
                            <li>Top customer FAQs with short answers</li>
                            <li>Quick replies (button or shortcut replies)</li>
                          </ul>
                          <p className="text-[11px] text-neutral-400 pt-1">
                            No automated WhatsApp Cloud API or calling runs at checkout. Go-live depends on Meta WhatsApp Business verification approval and our team handles the paperwork with you.
                          </p>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="micro-whatsapp-number" className="text-foreground">
                            Business WhatsApp Number <span className="text-destructive">*</span>
                          </Label>
                          <Input
                            id="micro-whatsapp-number"
                            type="tel"
                            value={microWhatsappNumber}
                            onChange={(e) => setMicroWhatsappNumber(e.target.value)}
                            placeholder="+91 98765 43210"
                            required
                            data-testid="input-micro-whatsapp"
                            className="glass border-border/50"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="micro-business-type" className="text-foreground">
                            Business Type <span className="text-destructive">*</span>
                          </Label>
                          <Input
                            id="micro-business-type"
                            type="text"
                            value={microBusinessType}
                            onChange={(e) => setMicroBusinessType(e.target.value)}
                            placeholder="For example: Dental clinic, retail store, B2B supplier"
                            required
                            data-testid="input-micro-business-type"
                            className="glass border-border/50"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="micro-business-hours" className="text-foreground">
                            Business Hours <span className="text-destructive">*</span>
                          </Label>
                          <Input
                            id="micro-business-hours"
                            type="text"
                            value={microBusinessHours}
                            onChange={(e) => setMicroBusinessHours(e.target.value)}
                            placeholder="For example: Mon to Sat, 10:00 AM to 7:00 PM IST"
                            required
                            data-testid="input-micro-business-hours"
                            className="glass border-border/50"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="micro-greeting-message" className="text-foreground">
                            Greeting Message <span className="text-destructive">*</span>
                          </Label>
                          <Textarea
                            id="micro-greeting-message"
                            value={microGreetingMessage}
                            onChange={(e) => setMicroGreetingMessage(e.target.value)}
                            placeholder="For example: Hello! Thanks for messaging us. How can we help you today?"
                            rows={2}
                            required
                            data-testid="input-micro-greeting"
                            className="glass border-border/50"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="micro-away-message" className="text-foreground">
                            Away Message <span className="text-destructive">*</span>
                          </Label>
                          <Textarea
                            id="micro-away-message"
                            value={microAwayMessage}
                            onChange={(e) => setMicroAwayMessage(e.target.value)}
                            placeholder="For example: We are closed right now. Leave your message and we will reply when we open."
                            rows={2}
                            required
                            data-testid="input-micro-away"
                            className="glass border-border/50"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="micro-faqs" className="text-foreground">
                            FAQs (Questions and Answers) <span className="text-destructive">*</span>
                          </Label>
                          <Textarea
                            id="micro-faqs"
                            value={microFaqs}
                            onChange={(e) => setMicroFaqs(e.target.value)}
                            placeholder="List 3 to 5 common questions and your short answers."
                            rows={3}
                            required
                            data-testid="input-micro-faqs"
                            className="glass border-border/50"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="micro-quick-replies" className="text-foreground">
                            Quick Replies <span className="text-destructive">*</span>
                          </Label>
                          <Textarea
                            id="micro-quick-replies"
                            value={microQuickReplies}
                            onChange={(e) => setMicroQuickReplies(e.target.value)}
                            placeholder="For example: Price list, Location map, Book appointment, Talk to team"
                            rows={2}
                            required
                            data-testid="input-micro-quick-replies"
                            className="glass border-border/50"
                          />
                        </div>
                      </>
                    )}

                    {/* 4-Step What Happens Next */}
                    <div className="p-4 rounded-xl bg-neutral-900/70 border border-border/60 space-y-2.5" data-testid="micro-what-happens-next">
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                        What happens next
                      </p>
                      <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-neutral-300">
                        <li className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-primary/20 text-primary font-bold flex items-center justify-center shrink-0">1</span>
                          <span><strong>You pay:</strong> Complete full payment securely with Razorpay.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-primary/20 text-primary font-bold flex items-center justify-center shrink-0">2</span>
                          <span><strong>AI audits:</strong> Automated scan checks your setup right away.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-primary/20 text-primary font-bold flex items-center justify-center shrink-0">3</span>
                          <span><strong>A human fixes:</strong> A SAGEDO specialist resolves priority issues.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-primary/20 text-primary font-bold flex items-center justify-center shrink-0">4</span>
                          <span><strong>A human signs off and sends your report:</strong> Final check and email delivery.</span>
                        </li>
                      </ol>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Label htmlFor="requirements" className="text-foreground">
                      Requirements & Details <span className="text-destructive">*</span>
                    </Label>
                    <Textarea
                      id="requirements"
                      value={formData.requirements}
                      onChange={(e) => setFormData({ ...formData, requirements: e.target.value })}
                      placeholder="Please describe your requirements in detail..."
                      rows={6}
                      required
                      data-testid="textarea-requirements"
                      className="glass border-border/50"
                    />
                  </div>
                )}

                {!isMicroPackage && (
                <>
                {/* File Upload (P0 Security: 5MB limit & macro authentication) */}
                <div className="space-y-2">
                  <Label htmlFor="files" className="text-foreground">
                    Upload Files (Optional)
                  </Label>
                  <div className="border-2 border-dashed border-border/50 rounded-lg p-8 text-center glass hover-elevate">
                    <input
                      id="files"
                      type="file"
                      multiple
                      accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.zip,.txt"
                      onChange={handleFileChange}
                      data-testid="input-files"
                      className="hidden"
                    />
                    <label
                      htmlFor="files"
                      className="cursor-pointer flex flex-col items-center gap-3"
                    >
                      <Upload className="w-12 h-12 text-muted-foreground" />
                      <div>
                        <p className="text-foreground font-medium">
                          Click to upload or drag and drop
                        </p>
                        <p className="text-sm text-muted-foreground mt-1">
                          PDF, DOC, DOCX, ZIP, Images, TXT (Max 5MB each). Login required for .doc and .zip files.
                        </p>
                      </div>
                    </label>
                  </div>
                  {files.length > 0 && (
                    <div className="mt-3 space-y-2">
                      <p className="text-sm text-foreground font-medium">
                        Selected files: ({files.length})
                      </p>
                      <ul className="space-y-1">
                        {files.map((file, index) => (
                          <li
                            key={index}
                            className="text-sm text-muted-foreground flex items-center gap-2"
                          >
                            <CheckCircle2 className="w-4 h-4 text-green-500" />
                            {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Delivery Preference */}
                <div className="space-y-3">
                  <Label className="text-foreground">
                    How would you like to receive your delivery? <span className="text-destructive">*</span>
                  </Label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                    <label
                      className={`flex items-center gap-3 p-3.5 sm:p-4 rounded-xl border-2 cursor-pointer transition-all min-h-[52px] ${formData.deliveryPreference === 'platform'
                        ? 'border-primary bg-primary/10'
                        : 'border-border/50 hover:border-primary/30'
                        }`}
                    >
                      <input
                        type="radio"
                        name="deliveryPreference"
                        value="platform"
                        checked={formData.deliveryPreference === 'platform'}
                        onChange={() => setFormData({ ...formData, deliveryPreference: 'platform' })}
                        className="sr-only"
                      />
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${formData.deliveryPreference === 'platform'
                        ? 'border-primary bg-primary'
                        : 'border-muted-foreground'
                        }`}>
                        {formData.deliveryPreference === 'platform' && (
                          <div className="w-2 h-2 rounded-full bg-white" />
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-sm text-foreground">Dashboard</p>
                        <p className="text-xs text-muted-foreground">Download from your dashboard</p>
                      </div>
                    </label>
                    <label
                      className={`flex items-center gap-3 p-3.5 sm:p-4 rounded-xl border-2 cursor-pointer transition-all min-h-[52px] ${formData.deliveryPreference === 'email'
                        ? 'border-primary bg-primary/10'
                        : 'border-border/50 hover:border-primary/30'
                        }`}
                    >
                      <input
                        type="radio"
                        name="deliveryPreference"
                        value="email"
                        checked={formData.deliveryPreference === 'email'}
                        onChange={() => setFormData({ ...formData, deliveryPreference: 'email' })}
                        className="sr-only"
                      />
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${formData.deliveryPreference === 'email'
                        ? 'border-primary bg-primary'
                        : 'border-muted-foreground'
                        }`}>
                        {formData.deliveryPreference === 'email' && (
                          <div className="w-2 h-2 rounded-full bg-white" />
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-sm text-foreground">Email</p>
                        <p className="text-xs text-muted-foreground">Receive download link via email</p>
                      </div>
                    </label>
                    <label
                      className={`flex items-center gap-3 p-3.5 sm:p-4 rounded-xl border-2 cursor-pointer transition-all min-h-[52px] ${formData.deliveryPreference === 'whatsapp'
                        ? 'border-primary bg-primary/10'
                        : 'border-border/50 hover:border-primary/30'
                        }`}
                    >
                      <input
                        type="radio"
                        name="deliveryPreference"
                        value="whatsapp"
                        checked={formData.deliveryPreference === 'whatsapp'}
                        onChange={() => setFormData({ ...formData, deliveryPreference: 'whatsapp' })}
                        className="sr-only"
                      />
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${formData.deliveryPreference === 'whatsapp'
                        ? 'border-primary bg-primary'
                        : 'border-muted-foreground'
                        }`}>
                        {formData.deliveryPreference === 'whatsapp' && (
                          <div className="w-2 h-2 rounded-full bg-white" />
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-sm text-foreground">WhatsApp</p>
                        <p className="text-xs text-muted-foreground">Get update on WhatsApp</p>
                      </div>
                    </label>
                  </div>

                  {/* Dynamic WhatsApp Phone Input Field */}
                  {formData.deliveryPreference === 'whatsapp' && (
                    <div className="space-y-2 mt-4 p-4 rounded-xl bg-primary/5 border border-primary/20 animate-in fade-in duration-200">
                      <Label htmlFor="whatsapp" className="text-foreground flex items-center gap-1.5 font-semibold text-sm">
                        <MessageCircle className="w-4 h-4 text-emerald-400" />
                        Phone / WhatsApp Number <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        id="whatsapp"
                        type="tel"
                        value={formData.whatsappNumber}
                        onChange={(e) => setFormData({ ...formData, whatsappNumber: e.target.value })}
                        placeholder="+91 98765 43210 or 9876543210"
                        required
                        data-testid="input-whatsapp"
                        className="glass border-border/50 text-base"
                      />
                      <p className="text-xs text-muted-foreground">
                        Required for WhatsApp delivery. We dispatch private milestone previews and deliverables to this number.
                      </p>
                    </div>
                  )}
                </div>
                </>
                )}

                {/* Payment Plan Selector - Only for non-micro paid orders */}
                {!isGoldenService && !hasOnlyFreeServices && !isMicroPackage && totalOrderValue > 0 && (
                  <div className="space-y-3">
                    <Label className="text-foreground flex items-center gap-2">
                      <CalendarClock className="w-4 h-4 text-primary" />
                      Payment Plan
                    </Label>
                    <div className="space-y-3">
                      {/* Full Payment */}
                      <label
                        className={`flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${paymentPlan === 'full'
                          ? 'border-primary bg-primary/10'
                          : 'border-border/50 hover:border-primary/30'
                        }`}
                      >
                        <input
                          type="radio"
                          name="paymentPlan"
                          value="full"
                          checked={paymentPlan === 'full'}
                          onChange={() => setPaymentPlan('full')}
                          className="sr-only"
                        />
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${paymentPlan === 'full'
                          ? 'border-primary bg-primary'
                          : 'border-muted-foreground'
                        }`}>
                          {paymentPlan === 'full' && <div className="w-2 h-2 rounded-full bg-white" />}
                        </div>
                        <div className="flex-1">
                          <p className="font-bold text-foreground">💳 Pay Full Amount</p>
                          <p className="text-xs text-muted-foreground">₹{totalOrderValue.toLocaleString('en-IN')} today</p>
                        </div>
                      </label>

                      {/* 50/50 Split */}
                      {canUseHalf && (
                        <label
                          className={`flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${paymentPlan === 'half'
                            ? 'border-green-500 bg-green-500/10'
                            : 'border-border/50 hover:border-green-500/30'
                          }`}
                        >
                          <input
                            type="radio"
                            name="paymentPlan"
                            value="half"
                            checked={paymentPlan === 'half'}
                            onChange={() => setPaymentPlan('half')}
                            className="sr-only"
                          />
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${paymentPlan === 'half'
                            ? 'border-green-500 bg-green-500'
                            : 'border-muted-foreground'
                          }`}>
                            {paymentPlan === 'half' && <div className="w-2 h-2 rounded-full bg-white" />}
                          </div>
                          <div className="flex-1">
                            <p className="font-bold text-foreground">🏗️ 50% Upfront, 50% on Delivery</p>
                            <p className="text-xs text-muted-foreground">₹{Math.ceil(totalOrderValue / 2).toLocaleString('en-IN')} today · ₹{(totalOrderValue - Math.ceil(totalOrderValue / 2)).toLocaleString('en-IN')} on delivery</p>
                          </div>
                          <Badge variant="secondary" className="shrink-0 bg-green-500/20 text-green-400 border-green-500/30 text-xs">Popular</Badge>
                        </label>
                      )}

                      {/* 3x Installments */}
                      {canUseInstallments && (
                        <label
                          className={`flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${paymentPlan === 'installment_3x'
                            ? 'border-purple-500 bg-purple-500/10'
                            : 'border-border/50 hover:border-purple-500/30'
                          }`}
                        >
                          <input
                            type="radio"
                            name="paymentPlan"
                            value="installment_3x"
                            checked={paymentPlan === 'installment_3x'}
                            onChange={() => setPaymentPlan('installment_3x')}
                            className="sr-only"
                          />
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${paymentPlan === 'installment_3x'
                            ? 'border-purple-500 bg-purple-500'
                            : 'border-muted-foreground'
                          }`}>
                            {paymentPlan === 'installment_3x' && <div className="w-2 h-2 rounded-full bg-white" />}
                          </div>
                          <div className="flex-1">
                            <p className="font-bold text-foreground">📅 3 Interest-Free Installments</p>
                            <p className="text-xs text-muted-foreground">₹{Math.ceil(totalOrderValue / 3).toLocaleString('en-IN')} × 3, first payment today</p>
                          </div>
                          <Badge variant="secondary" className="shrink-0 bg-purple-500/20 text-purple-400 border-purple-500/30 text-xs">0% Interest</Badge>
                        </label>
                      )}
                    </div>

                    {/* Billing Summary */}
                    {paymentPlan !== 'full' && (
                      <div className="mt-4 p-4 rounded-xl bg-gradient-to-r from-primary/5 to-transparent border border-primary/20 space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Total Contract</span>
                          <span className="text-foreground font-medium">₹{totalOrderValue.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-green-400 font-semibold">Due Today</span>
                          <span className="text-green-400 font-bold text-lg">₹{dueToday.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Remaining Balance</span>
                          <span className="text-muted-foreground">₹{remainingBalance.toLocaleString('en-IN')}</span>
                        </div>
                        <p className="text-xs text-muted-foreground pt-2 border-t border-border/20">
                          {paymentPlan === 'half'
                            ? 'Remaining balance due upon project delivery. Deliverables released after full payment.'
                            : 'Installment 2 due at milestone approval. Installment 3 due on final delivery.'}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* 90% Money-Back Guarantee Alert */}
                {!isGoldenService && !hasOnlyFreeServices && totalOrderValue > 0 && (
                  <div className="p-4 rounded-xl bg-gradient-to-r from-green-500/10 to-emerald-500/5 border border-green-500/20 flex items-start gap-3">
                    <Shield className="w-5 h-5 text-green-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold text-green-400">90% Money-Back Guarantee</p>
                      <p className="text-xs text-muted-foreground mt-1">If an agreed milestone is missed or does not match scope after revisions, request a 90% refund within 7 days of delivery. 10% covers third-party API, hosting, and setup costs. <a href="/refund-policy" className="text-primary hover:underline">Full policy</a></p>
                    </div>
                  </div>
                )}

                {/* Terms & Refund Policy Checkbox - 44px touch target */}
                <label htmlFor="terms-acceptance" className="flex items-start gap-3 p-2 -ml-2 rounded-xl cursor-pointer hover:bg-neutral-900/50 min-h-[44px] transition-colors">
                  <input
                    type="checkbox"
                    id="terms-acceptance"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-1 w-5 h-5 rounded border-border accent-primary cursor-pointer shrink-0"
                  />
                  <span className="text-xs text-muted-foreground leading-relaxed">
                    {isMicroPackage ? (
                      <>
                        We collect your email and {isMicroSeoPackage ? "website details" : "WhatsApp business details"} only to run your audit, complete the setup or fixes, send your human-signed report, and issue a GST invoice. I agree to the <a href="/terms-of-service" className="text-primary hover:underline py-1 inline-block">Terms of Service</a> and <a href="/refund-policy" className="text-primary hover:underline py-1 inline-block">Refund Policy</a>.
                      </>
                    ) : (
                      <>
                        I agree to the <a href="/terms-of-service" className="text-primary hover:underline py-1 inline-block">Terms of Service</a> and <a href="/refund-policy" className="text-primary hover:underline py-1 inline-block">Refund Policy</a>, including the 90% money-back guarantee and milestone-gated delivery terms.
                      </>
                    )}
                  </span>
                </label>

                {/* Reassurance Micro-Copy Block */}
                {!isMicroPackage && (
                <div className="p-4 rounded-xl bg-gradient-to-r from-primary/10 via-neutral-900/90 to-background border border-primary/25 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-primary uppercase tracking-wider">
                    <Zap className="w-4 h-4 text-primary shrink-0" />
                    <span>You're one step from your Execution Vault</span>
                  </div>
                  <p className="text-xs text-neutral-300 leading-relaxed">
                    Once submitted, your dedicated tracker activates immediately. Mukul &amp; the engineering team review your brief the same business day, and the hybrid AI-human pipeline begins building your deliverables with guaranteed 24 to 48h milestone speed.
                  </p>
                </div>
                )}

                {orderError && (
                  <div
                    role="alert"
                    data-testid="order-submit-error"
                    className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-xs sm:text-sm text-red-200"
                  >
                    {orderError}
                  </div>
                )}

                {/* Submit Button (P0 Security: Block Pay ₹0 & Submit tampering state) */}
                {!createdOrderId ? (
                  <Button
                    type="submit"
                    size="lg"
                    disabled={orderMutation.isPending || uploadMutation.isPending || !termsAccepted || (!selectedPackage && !isGoldenService)}
                    data-testid="button-submit-order"
                    className={`w-full text-lg py-6 ${isGoldenService || hasOnlyFreeServices
                      ? 'bg-gradient-to-r from-yellow-500 to-amber-600 hover:opacity-90'
                      : !termsAccepted || (!selectedPackage && !isGoldenService)
                        ? 'bg-muted text-muted-foreground cursor-not-allowed'
                        : 'bg-gradient-to-r from-primary to-destructive hover:opacity-90'
                      }`}
                  >
                    {orderMutation.isPending || uploadMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Submitting...
                      </>
                    ) : !selectedPackage && !isGoldenService ? (
                      "Select a Package to Continue"
                    ) : isGoldenService || hasOnlyFreeServices
                      ? "Submit FREE Order"
                      : paymentPlan === 'full'
                        ? `Pay ₹${totalOrderValue.toLocaleString('en-IN')} & Submit`
                        : `Pay ₹${dueToday.toLocaleString('en-IN')} & Submit`}
                  </Button>
                ) : (
                  <div className="space-y-4">
                    <div className="p-4 rounded-lg border border-green-500/50 bg-green-500/10">
                      <p className="text-sm text-green-400 font-semibold">Order Created Successfully!</p>
                      <p className="text-xs text-muted-foreground mt-1">Order ID: {createdOrderId.slice(0, 8)}...</p>
                    </div>

                    <Button
                      type="button"
                      size="lg"
                      onClick={handlePayment}
                      data-testid="button-pay-now"
                      className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:opacity-90 text-lg py-6 flex items-center justify-center gap-2"
                    >
                      <CreditCard className="w-5 h-5" />
                      Pay ₹{dueToday.toLocaleString('en-IN')} Now
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setFormData({ name: "", email: "", service: "", requirements: "", deliveryPreference: "platform", whatsappNumber: "" });
                        setMicroWebsiteUrl("");
                        setMicroPlatform("WordPress");
                        setMicroWhatsappNumber("");
                        setMicroBusinessType("");
                        setSelectedPackage(null);
                        setOrderAmount(0);
                        setPaymentPlan('full');
                        setTermsAccepted(false);
                        setFiles([]);
                        setCreatedOrderId(null);
                      }}
                      className="w-full"
                    >
                      Create New Order
                    </Button>
                  </div>
                )}
              </form>

              {/* Trust Badges & Credibility Markers */}
              <div className="mt-6 pt-6 border-t border-border/30 space-y-4">
                {/* Verified Trust Badges */}
                <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs">
                  {/* Trustpilot */}
                  <a
                    href="https://www.trustpilot.com/review/sagedo.in"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-full bg-neutral-900/90 border border-neutral-800 hover:border-neutral-700 text-neutral-300 transition-colors"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="#00b67a" className="shrink-0">
                      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                    </svg>
                    <span className="text-neutral-400">Review us on Trustpilot</span>
                  </a>

                  {/* MSME Udyam */}
                  <a
                    href="https://udyamregistration.gov.in/Udyam_Verify.aspx"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-full bg-neutral-900/90 border border-neutral-800 hover:border-emerald-500/30 text-neutral-300 transition-colors"
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                    <span className="text-neutral-400 font-medium">MSME:</span>
                    <span className="text-emerald-400 font-mono text-[11px]">UDYAM-HP-04-0042175</span>
                  </a>

                  {/* 90% Guarantee */}
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-900/90 border border-neutral-800 text-neutral-300">
                    <Shield className="w-3.5 h-3.5 text-green-400 shrink-0" />
                    <span>90% Money-Back SLA</span>
                  </div>
                </div>

                {/* Payment Security */}
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-green-500 shrink-0" />
                    <span>RBI-Authorized Payment via Razorpay</span>
                  </span>
                  <span>•</span>
                  <span>256-Bit SSL Encrypted</span>
                  <span>•</span>
                  <span>UPI, Cards &amp; Netbanking</span>
                </div>
              </div>
            </Card>
          </div>

          {/* Right Side - Service Detail / Package Preview Panel */}
          <div className="flex flex-col lg:w-5/12 lg:sticky lg:top-24 lg:self-start order-2 lg:order-2 mb-8 lg:mb-0">
            {selectedPackage ? (
              <div className="space-y-6">
                {/* Package Header Card */}
                <div className="relative rounded-2xl overflow-hidden border border-primary/30 bg-gradient-to-br from-background via-background to-primary/10 p-8 shadow-2xl shadow-primary/10">
                  {/* Glow accent */}
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary via-destructive to-primary" />

                  <div className="flex items-start gap-4 mb-6">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/20 to-destructive/20 flex items-center justify-center shrink-0 border border-primary/30">
                      <Sparkles className="w-7 h-7 text-primary" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs uppercase font-mono tracking-wider border-primary/40 text-primary">
                          {selectedPackage.sku}
                        </Badge>
                        <span className="text-xs text-muted-foreground uppercase">
                          {selectedPackage.track === 'enterprise' ? 'Enterprise Sovereign' : selectedPackage.track === 'micro' ? 'Quick Fix (Full Payment)' : 'SMB LaunchPad'}
                        </span>
                      </div>
                      <h3 className="text-xl font-black text-foreground leading-tight mt-1">
                        {selectedPackage.name}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1">{selectedPackage.tagline}</p>
                    </div>
                  </div>

                  {/* Price & Delivery SLA */}
                  <div className="grid grid-cols-2 gap-4 mb-6">
                    <div className="p-4 rounded-xl bg-background/60 border border-border/30">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Fixed Contract</p>
                      <p className="text-xl font-black text-primary">{selectedPackage.priceDisplay}</p>
                      <p className="text-[10px] text-muted-foreground">Zero hidden fees</p>
                    </div>
                    <div className="p-4 rounded-xl bg-background/60 border border-border/30">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Delivery SLA</p>
                      <p className="text-sm font-bold text-foreground flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-primary shrink-0" />
                        <span>{selectedPackage.deliverySLA}</span>
                      </p>
                      <p className="text-[10px] text-emerald-400">
                        {selectedPackage.track === 'micro' ? 'Human-Verified Report' : '48h Functional Prototype'}
                      </p>
                    </div>
                  </div>

                  {/* Features List */}
                  <div className="mb-5">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Architectural Deliverables</p>
                    <div className="space-y-2.5">
                      {selectedPackage.features.map((feature, i) => (
                        <div key={i} className="flex items-start gap-3">
                          <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                          <span className="text-sm text-foreground leading-snug">{feature}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Sovereign Ownership Guarantee */}
                  <div className="p-3.5 rounded-xl bg-primary/10 border border-primary/20 text-xs text-neutral-300 flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                    <span>Full source code, IP rights, and sovereign infrastructure handover on final milestone payment.</span>
                  </div>
                </div>

                {/* Trust & Guarantee Card */}
                <RevealOnScroll delay={100}>
                  <div className="rounded-2xl border border-border/20 bg-background/40 backdrop-blur-sm p-6 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center">
                        <Shield className="w-5 h-5 text-green-500" />
                      </div>
                      <div>
                        <p className="font-bold text-foreground text-sm">90% Money-Back Guarantee</p>
                        <p className="text-xs text-muted-foreground">90% refund within 7 days of delivery</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                        <Zap className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-bold text-foreground text-sm">AI + Human Excellence</p>
                        <p className="text-xs text-muted-foreground">Every deliverable is human-verified</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
                        <CheckCircle2 className="w-5 h-5 text-amber-500" />
                      </div>
                      <div>
                        <p className="font-bold text-foreground text-sm">Secure Payment via Razorpay</p>
                        <p className="text-xs text-muted-foreground">SSL encrypted · UPI · Cards · Netbanking</p>
                      </div>
                    </div>
                  </div>
                </RevealOnScroll>
              </div>
            ) : selectedServiceDetails ? (
              <div className="space-y-6">
                {/* Service Header Card */}
                <div className="relative rounded-2xl overflow-hidden border border-primary/20 bg-gradient-to-br from-background via-background to-primary/5 p-8 shadow-2xl shadow-primary/5">
                  {/* Glow accent */}
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary via-destructive to-primary" />

                  <div className="flex items-start gap-4 mb-6">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/20 to-destructive/20 flex items-center justify-center shrink-0 border border-primary/20">
                      <Sparkles className="w-7 h-7 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-xl font-black text-foreground leading-tight">
                        {selectedServiceDetails.name}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1">{selectedServiceDetails.category}</p>
                    </div>
                  </div>

                  <p className="text-muted-foreground text-sm leading-relaxed mb-6">
                    {selectedServiceDetails.fullDescription}
                  </p>

                  {/* Price & Delivery */}
                  <div className="grid grid-cols-2 gap-4 mb-6">
                    <div className="p-4 rounded-xl bg-background/60 border border-border/30">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Price Range</p>
                      <p className="text-lg font-black text-primary">{selectedServiceDetails.priceRange}</p>
                    </div>
                    <div className="p-4 rounded-xl bg-background/60 border border-border/30">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Delivery</p>
                      <p className="text-lg font-black text-foreground flex items-center gap-2">
                        <Clock className="w-4 h-4 text-primary" />
                        {selectedServiceDetails.deliveryTime || '24-48 hrs'}
                      </p>
                    </div>
                  </div>

                  {/* Standard Features */}
                  <div className="mb-5">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">What's Included</p>
                    <div className="space-y-2.5">
                      {selectedServiceDetails.standardFeatures.map((feature, i) => (
                        <div key={i} className="flex items-center gap-3">
                          <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                          <span className="text-sm text-foreground">{feature}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Premium Features */}
                  {selectedServiceDetails.premiumFeatures.length > 0 && (
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-primary mb-3">Premium Upgrades</p>
                      <div className="space-y-2.5">
                        {selectedServiceDetails.premiumFeatures.map((feature, i) => (
                          <div key={i} className="flex items-center gap-3">
                            <Star className="w-4 h-4 text-amber-500 shrink-0" />
                            <span className="text-sm text-muted-foreground">{feature}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Trust & Guarantee Card */}
                <RevealOnScroll delay={100}>
                  <div className="rounded-2xl border border-border/20 bg-background/40 backdrop-blur-sm p-6 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center">
                        <Shield className="w-5 h-5 text-green-500" />
                      </div>
                      <div>
                        <p className="font-bold text-foreground text-sm">90% Money-Back Guarantee</p>
                        <p className="text-xs text-muted-foreground">90% refund within 7 days of delivery</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                        <Zap className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-bold text-foreground text-sm">AI + Human Excellence</p>
                        <p className="text-xs text-muted-foreground">Every deliverable is human-verified</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
                        <CheckCircle2 className="w-5 h-5 text-amber-500" />
                      </div>
                      <div>
                        <p className="font-bold text-foreground text-sm">Secure Payment via Razorpay</p>
                        <p className="text-xs text-muted-foreground">SSL encrypted · UPI · Cards · Netbanking</p>
                      </div>
                    </div>
                  </div>
                </RevealOnScroll>
              </div>
            ) : (
              /* Execution Vault & Proven Outcomes Showcase */
              <div className="space-y-6">
                <RevealOnScroll delay={100}>
                  <div className="relative rounded-2xl overflow-hidden border border-primary/25 bg-gradient-to-br from-background via-neutral-900/60 to-primary/5 p-7 shadow-2xl shadow-primary/5">
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary via-emerald-400 to-primary" />
                    
                    <div className="flex items-center justify-between mb-5">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-primary/15 text-primary">
                          <Award className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-lg font-black text-foreground">The Execution Vault</h3>
                          <p className="text-xs text-muted-foreground">Real outcomes from our hybrid builds</p>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-xs border-emerald-500/40 text-emerald-400 bg-emerald-500/10">
                        Live Track Record
                      </Badge>
                    </div>

                    {/* Case Study 1: Project Genesis */}
                    <div className="p-4 rounded-xl bg-card/60 border border-border/40 mb-3 space-y-1.5 hover:border-primary/30 transition-colors">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-foreground">Project Genesis</span>
                        <span className="text-primary font-bold">1,400+ Waitlist</span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        B2C startup MVP built, branded, and launched in 18 days. Secured local angel funding based on polished MVP demo &amp; early traction.
                      </p>
                    </div>

                    {/* Case Study 2: Project Elevate */}
                    <div className="p-4 rounded-xl bg-card/60 border border-border/40 mb-3 space-y-1.5 hover:border-emerald-500/30 transition-colors">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-foreground">Project Elevate</span>
                        <span className="text-emerald-400 font-bold">+400% Bookings</span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Healthcare specialist clinic digital ecosystem &amp; local SEO takeover. Generated ₹35L+ ROI from high-ticket patient acquisition in 60 days.
                      </p>
                    </div>

                    {/* Verified Production Metric */}
                    <div className="p-4 rounded-xl bg-neutral-900/90 border border-border/30 space-y-2">
                      <div className="flex items-center gap-1 text-emerald-400">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star key={s} className="w-3 h-3 fill-current" />
                        ))}
                      </div>
                      <p className="text-xs text-neutral-300 leading-relaxed">
                        42s RFQ Speed. European buyers receive dynamic CAD specs and estimates at 2 AM automatically.
                      </p>
                      <p className="text-[10px] text-muted-foreground font-semibold">
                        - Managing Partner, Industrial Precision Forge (Ludhiana)
                      </p>
                    </div>

                    <div className="pt-4 mt-4 border-t border-border/20 flex flex-col gap-2.5">
                      <p className="text-xs text-muted-foreground text-center">
                        Need to browse our full 30+ service catalog first?
                      </p>
                      <Link href="/services">
                        <Button variant="outline" className="w-full h-11 lg:h-9 text-xs sm:text-sm gap-2 border-primary/30 hover:bg-primary/10">
                          Browse Services Directory <ArrowRight className="w-4 h-4" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                </RevealOnScroll>

                {/* Trust & Guarantee Card */}
                <RevealOnScroll delay={150}>
                  <div className="rounded-2xl border border-border/20 bg-background/40 backdrop-blur-sm p-5 space-y-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-green-500/10 flex items-center justify-center shrink-0">
                        <Shield className="w-4 h-4 text-green-500" />
                      </div>
                      <div>
                        <p className="font-bold text-foreground text-xs">90% Money-Back Guarantee</p>
                        <p className="text-[11px] text-muted-foreground">90% refund within 7 days if SLA is not met</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                        <Zap className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-bold text-foreground text-xs">AI Speed + Human Engineering</p>
                        <p className="text-[11px] text-muted-foreground">Every line of code &amp; design human-verified</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div>
                        <p className="font-bold text-foreground text-xs">Sovereign Asset Handover</p>
                        <p className="text-[11px] text-muted-foreground">You own 100% of your source code &amp; database</p>
                      </div>
                    </div>
                  </div>
                </RevealOnScroll>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}




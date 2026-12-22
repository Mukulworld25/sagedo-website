/**
 * Canonical order workflow statuses, customer-facing descriptions, and internal package delivery checklists.
 * Shared across server APIs, email builders, admin workspace, customer /orders, and mobile /app.
 */

export const ADMIN_ORDER_STATUSES = [
  "received",
  "in_progress",
  "delivered",
  "cancelled",
] as const;

export type AdminOrderStatus = (typeof ADMIN_ORDER_STATUSES)[number];

export interface OrderStatusMeta {
  key: AdminOrderStatus;
  label: string;
  activityTitle: string;
  defaultActivityMessage: string;
  emailSummary: string;
  whatHappensNext: string;
  stageIndex: number; // 0: received, 1: in_progress, 2: delivered, -1: cancelled
}

const STATUS_META_MAP: Record<AdminOrderStatus, OrderStatusMeta> = {
  received: {
    key: "received",
    label: "Received",
    activityTitle: "Order Received",
    defaultActivityMessage: "We received your order and queued it for our specialist team.",
    emailSummary: "Your order status has been set to Received.",
    whatHappensNext:
      "Our team is reviewing your order details and will begin work within 24 hours.",
    stageIndex: 0,
  },
  in_progress: {
    key: "in_progress",
    label: "In Progress",
    activityTitle: "Work In Progress",
    defaultActivityMessage: "Our team has started working on your deliverables.",
    emailSummary: "Your order is now In Progress.",
    whatHappensNext:
      "Our specialists are executing your package and running human quality checks. We will email you as soon as it is ready.",
    stageIndex: 1,
  },
  delivered: {
    key: "delivered",
    label: "Delivered",
    activityTitle: "Order Delivered",
    defaultActivityMessage: "Your completed work and delivery summary are ready.",
    emailSummary: "Your order has been marked Delivered.",
    whatHappensNext:
      "Please check your delivery notes and files in your Orders page. Reply to this email within 7 days if you want any adjustment.",
    stageIndex: 2,
  },
  cancelled: {
    key: "cancelled",
    label: "Cancelled",
    activityTitle: "Order Cancelled",
    defaultActivityMessage: "This order has been cancelled.",
    emailSummary: "Your order has been marked Cancelled.",
    whatHappensNext:
      "If you paid for this order and a refund applies under our Refund Policy, please reply to this email with your order ID.",
    stageIndex: -1,
  },
};

export function parseAdminOrderStatus(raw: unknown): AdminOrderStatus | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (s === "received" || s === "pending") return "received";
  if (s === "in_progress" || s === "processing" || s === "finalizing") return "in_progress";
  if (s === "delivered" || s === "completed") return "delivered";
  if (s === "cancelled" || s === "canceled") return "cancelled";
  return null;
}

export function normalizeOrderStatus(status?: string | null): AdminOrderStatus {
  return parseAdminOrderStatus(status) ?? "received";
}

export function getOrderStatusMeta(status?: string | null): OrderStatusMeta {
  return STATUS_META_MAP[normalizeOrderStatus(status)];
}

export type ChecklistStage = "collect" | "deliver" | "proof";

export interface PackageChecklistItem {
  id: string;
  stage: ChecklistStage;
  label: string;
}

/**
 * Internal-only checklists (never exposed to customers) derived from shared/pricing.ts
 * descriptions and the order-time requirements collected per package.
 * Strictly kept under 8 items per package.
 */
export const PACKAGE_CHECKLISTS: Record<string, PackageChecklistItem[]> = {
  seo_fix: [
    {
      id: "seo_collect_site",
      stage: "collect",
      label: "Confirm live Website URL, CMS platform (WordPress/Shopify/Wix/Custom), and contact email",
    },
    {
      id: "seo_collect_access",
      stage: "collect",
      label: "Request temporary CMS or Search Console access only if direct edits are needed",
    },
    {
      id: "seo_deliver_audit",
      stage: "deliver",
      label: "Run AI technical + on-page SEO audit across top pages",
    },
    {
      id: "seo_deliver_fixes",
      stage: "deliver",
      label: "Fix top meta titles, meta descriptions, headings, and basic schema tags",
    },
    {
      id: "seo_deliver_links",
      stage: "deliver",
      label: "Check broken links and XML sitemap health with priority action list",
    },
    {
      id: "seo_proof_signoff",
      stage: "proof",
      label: "Complete human QA sign-off on live page titles/tags",
    },
    {
      id: "seo_proof_summary",
      stage: "proof",
      label: "Send before/after issue checklist and human-verified fix summary back to client",
    },
  ],
  whatsapp_autoreply: [
    {
      id: "wa_collect_number",
      stage: "collect",
      label: "Verify Business WhatsApp number, business hours, greeting, away message, FAQs, and quick replies",
    },
    {
      id: "wa_collect_docs",
      stage: "collect",
      label: "Collect business verification paperwork needed for WhatsApp Business approval",
    },
    {
      id: "wa_deliver_paperwork",
      stage: "deliver",
      label: "Submit and track WhatsApp Business API verification paperwork end-to-end",
    },
    {
      id: "wa_deliver_flow",
      stage: "deliver",
      label: "Build instant WhatsApp greeting and FAQ auto-reply flow",
    },
    {
      id: "wa_deliver_handoff",
      stage: "deliver",
      label: "Configure human escalation handoff and lead alerts to team phone or inbox",
    },
    {
      id: "wa_proof_test",
      stage: "proof",
      label: "Run end-to-end live test chat checking greeting, FAQ, and human alert routing",
    },
    {
      id: "wa_proof_send",
      stage: "proof",
      label: "Send test-chat screenshots and activation/status confirmation back to client",
    },
  ],
  full_visibility_fix: [
    {
      id: "vis_collect_inputs",
      stage: "collect",
      label: "Confirm live Website URL, CMS platform, target city/services, and contact email",
    },
    {
      id: "vis_deliver_seo",
      stage: "deliver",
      label: "Complete Google Search SEO audit and fix meta tags, headings, links, and sitemap",
    },
    {
      id: "vis_deliver_aeo",
      stage: "deliver",
      label: "Implement AEO FAQ blocks and structured JSON-LD schema for direct answer engines",
    },
    {
      id: "vis_deliver_geo",
      stage: "deliver",
      label: "Apply GEO entity copy and AI assistant citation improvements across key pages",
    },
    {
      id: "vis_proof_verify",
      stage: "proof",
      label: "Validate structured schema and test sample search + AI assistant queries manually",
    },
    {
      id: "vis_proof_report",
      stage: "proof",
      label: "Prepare human-verified before-and-after report with clear next steps",
    },
    {
      id: "vis_proof_deliver",
      stage: "proof",
      label: "Deliver report, schema validation proof, and live URL summary back to client",
    },
  ],
};

export const DEFAULT_PACKAGE_CHECKLIST: PackageChecklistItem[] = [
  {
    id: "gen_collect_scope",
    stage: "collect",
    label: "Confirm submitted requirements, assets, and contact details",
  },
  {
    id: "gen_deliver_build",
    stage: "deliver",
    label: "Complete core deliverable per package scope",
  },
  {
    id: "gen_proof_qa",
    stage: "proof",
    label: "Run human quality check and verify links/files",
  },
  {
    id: "gen_proof_send",
    stage: "proof",
    label: "Send deliverables, summary note, and verification proof to client",
  },
];

export function getPackageChecklist(serviceId?: string | null): PackageChecklistItem[] {
  const key = (serviceId || "").trim();
  return PACKAGE_CHECKLISTS[key] || DEFAULT_PACKAGE_CHECKLIST;
}

/**
 * Strips internal admin and email-tracking fields before sending an order record to any customer endpoint.
 */
export function toCustomerSafeOrder<T extends Record<string, any>>(order: T): Omit<
  T,
  "adminChecklist" | "feedbackEmailSentAt" | "feedbackReminderSentAt"
> {
  if (!order || typeof order !== "object") return order;
  const {
    adminChecklist: _checklist,
    feedbackEmailSentAt: _fbEmail,
    feedbackReminderSentAt: _fbReminder,
    ...safe
  } = order;
  return safe;
}

/**
 * Canonical Single Source of Truth for SAGEDO Pricing, Packages & SLAs.
 * Covers all commercial tracks:
 * - Track 1: SMB LaunchPad (One-time builds: ₹15,000 / ₹35,000 / ₹50,000)
 * - Track 2: Enterprise Sovereign Suites (Sovereign infrastructure: ₹45,000 / ₹1,50,000 / ₹3,50,000)
 * - Catalog Services, Combos, Consultations & Maintenance Retainers
 */

export type PricingTrack = 'micro' | 'smb' | 'enterprise' | 'combo' | 'consult' | 'service' | 'maintenance';
export type PaymentPlanType = 'full' | 'half' | 'installment_3x';

export interface PricingPackage {
  id: string; // Canonical SKU ID (e.g. 'smb_starter', 'launch_starter')
  sku: string; // Standardized SKU code (e.g. 'SKU-SMB-15K', 'SKU-ENT-45K')
  track: PricingTrack;
  tier: 1 | 2 | 3;
  name: string;
  tagline: string;
  price: number; // Integer INR strictly enforced
  displayPrice: string; // Formatted price (e.g. '₹15,000', 'Starting at ₹3,50,000')
  priceDisplay: string; // Alias for displayPrice (ensures seamless interop across components)
  deliverySLA: string; // Unified SLA description
  slaPrototype: string; // "48-Hour Functional Prototype Guarantee"
  slaProduction: string; // Production delivery SLA (e.g. '7 calendar days')
  features: string[];
  amcPrice?: string; // Optional maintenance / AMC pricing
  installmentPlan?: string; // Optional installment / milestone payment terms
  allowedPlans?: PaymentPlanType[]; // Restrict checkout plans (e.g. ['full'] for micro SKUs)
  isPopular?: boolean; // Highlight flag for recommended tier
}

// ─────────────────────────────────────────────────────────────────────────────
// TRACK 0: MICRO FUNNEL PACKAGES (Full Payment Only, Entry Offers)
// ─────────────────────────────────────────────────────────────────────────────

export const MICRO_FUNNEL_PACKAGES: PricingPackage[] = [
  {
    id: "seo_fix",
    sku: "SKU-MICRO-499",
    track: "micro",
    tier: 1,
    name: "SEO Fix (audit + fix)",
    tagline: "AI audits your website. A human fixes the top SEO issues and signs off.",
    price: 499,
    displayPrice: "₹499",
    priceDisplay: "₹499",
    deliverySLA: "48-Hour Delivery · Human Sign-Off",
    slaPrototype: "AI SEO scan on order",
    slaProduction: "48 hours",
    allowedPlans: ["full"],
    features: [
      "Full AI technical and on-page SEO audit of your site",
      "Top meta titles, descriptions, headings and schema fixed by a human",
      "Broken link and sitemap check with clear recommendations",
      "Human-verified audit and fix summary sent to your inbox",
    ],
  },
  {
    id: "whatsapp_autoreply",
    sku: "SKU-MICRO-999",
    track: "micro",
    tier: 2,
    name: "WhatsApp Auto-Reply Setup",
    tagline: "Answers customer messages in seconds, with a human behind it. Go-live depends on WhatsApp business approval and we handle the paperwork.",
    price: 999,
    displayPrice: "₹999",
    priceDisplay: "₹999",
    deliverySLA: "Paperwork Handled · Human-Monitored Setup",
    slaPrototype: "Greeting flow drafted within 24 hours",
    slaProduction: "Depends on WhatsApp Business approval",
    allowedPlans: ["full"],
    features: [
      "Instant WhatsApp auto-reply greeting and FAQ flow",
      "Human escalation handoff when a buyer wants a real person",
      "WhatsApp Business API verification paperwork handled end-to-end",
      "Lead alert routing straight to your team phone or inbox",
    ],
  },
  {
    id: "full_visibility_fix",
    sku: "SKU-MICRO-1500",
    track: "micro",
    tier: 3,
    name: "Full Visibility Fix (SEO + AEO + GEO)",
    tagline: "SEO, AEO and GEO audit plus fixes, so people and AI assistants can find you.",
    price: 1500,
    displayPrice: "₹1,500",
    priceDisplay: "₹1,500",
    deliverySLA: "72-Hour Delivery · Human Sign-Off",
    slaPrototype: "SEO + AEO + GEO scan on order",
    slaProduction: "72 hours",
    allowedPlans: ["full"],
    isPopular: true,
    features: [
      "Complete SEO audit and fixes for Google Search rankings",
      "AEO FAQ and structured schema setup for direct answers",
      "GEO optimization so AI assistants cite and recommend your business",
      "Human-verified before-and-after report with clear next steps",
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// TRACK 1: SMB LAUNCHPAD (One-Time Builds)
// ─────────────────────────────────────────────────────────────────────────────

export const SMB_LAUNCHPAD_PACKAGES: PricingPackage[] = [
  {
    id: "smb_starter",
    sku: "SKU-SMB-15K",
    track: "smb",
    tier: 1,
    name: "LaunchPad Starter",
    tagline: "Essential market discovery & digital foundation",
    price: 15000,
    displayPrice: "₹15,000",
    priceDisplay: "₹15,000",
    deliverySLA: "48-Hour Functional Prototype Guarantee · 7-Day Delivery",
    slaPrototype: "48-Hour Functional Prototype Guarantee",
    slaProduction: "7 calendar days",
    features: [
      "5-Page High-Converting Mobile Web Storefront (Fast by design)",
      "Complete SEO, AEO & GEO Setup + Google Maps 3-Pack",
      "48-Hour Functional Prototype Guarantee to Validate MVP",
      "Professional Brand Logo, Colors & Vector Asset Kit",
      "GST & MSME Udyam Document Filing Assistance",
      "1-on-1 Direct Strategy Consultation with Mukul",
      "Domain Setup + Professional @yourdomain.com Email",
    ],
  },
  {
    id: "smb_growth",
    sku: "SKU-SMB-35K",
    track: "smb",
    tier: 2,
    name: "LaunchPad Growth",
    tagline: "Interactive dynamic platform & automated sales engine",
    price: 35000,
    displayPrice: "₹35,000",
    priceDisplay: "₹35,000",
    deliverySLA: "48-Hour Functional Prototype Guarantee · 10-12 Day Delivery",
    slaPrototype: "48-Hour Functional Prototype Guarantee",
    slaProduction: "10–12 calendar days",
    isPopular: true,
    features: [
      "Everything in ₹15,000 Starter Tier included",
      "10+ Page Dynamic Website with Interactive Quoter & Forms",
      "24/7 WhatsApp API Lead Routing & Instant Alert Webhooks",
      "Integrated Blog & Dynamic CMS for Organic Ranking",
      "Advanced 1-on-1 Systems Architecture Consultation",
      "Sovereign Cloud VPS Setup with 99.9% Uptime SLA",
    ],
  },
  {
    id: "smb_scale",
    sku: "SKU-SMB-50K",
    track: "smb",
    tier: 3,
    name: "LaunchPad Scale",
    tagline: "Complete autonomous sales machine, custom CRM & 90-day growth engine",
    price: 50000,
    displayPrice: "₹50,000",
    priceDisplay: "₹50,000",
    deliverySLA: "48-Hour Functional Prototype Guarantee · 14-18 Day Delivery",
    slaPrototype: "48-Hour Functional Prototype Guarantee",
    slaProduction: "14–18 calendar days",
    features: [
      "Everything in ₹35,000 Growth Tier included",
      "Custom Sales Dashboard & Mini CRM (Unlimited Seats, Zero User Tax)",
      "Omnichannel SMM Setup (Meta Ads, Instagram & Google Unified)",
      "3 Months FREE Continuous SEO / AEO / GEO Optimization",
      "3 Months FREE Priority Tech Support & Maintenance Retainer",
      "100% Full Source Code & Self-Hosted Database Handover",
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// TRACK 2: ENTERPRISE SOVEREIGN SUITES
// ─────────────────────────────────────────────────────────────────────────────

export const ENTERPRISE_SOVEREIGN_SUITES: PricingPackage[] = [
  {
    id: "launch_starter",
    sku: "SKU-ENT-45K",
    track: "enterprise",
    tier: 1,
    name: "Digital Presence Engine",
    tagline: "Inbound lead capture & WhatsApp gateway for rapid market validation",
    price: 45000,
    displayPrice: "₹45,000",
    priceDisplay: "₹45,000",
    deliverySLA: "48-Hour Functional Prototype Guarantee · 14-Day Delivery",
    slaPrototype: "48-Hour Functional Prototype Guarantee",
    slaProduction: "14 calendar days",
    amcPrice: "₹15,000/mo",
    installmentPlan: "3 milestone installments from ₹15,000/mo",
    features: [
      "Custom Mobile Web Storefront (Fast by design)",
      "WhatsApp Cloud API Lead Webhook & Automated Qualification",
      "Interactive Dynamic Revenue Calculator / Quoter",
      "Automated Founder WhatsApp Lead Alerts",
      "SSL + High-Performance Edge Setup",
    ],
  },
  {
    id: "launch_full",
    sku: "SKU-ENT-150K",
    track: "enterprise",
    tier: 2,
    name: "Sovereign Revenue Engine™",
    tagline: "Custom revenue generation & WhatsApp sales pipeline infrastructure",
    price: 150000,
    displayPrice: "₹1,50,000",
    priceDisplay: "₹1,50,000",
    deliverySLA: "48-Hour Functional Prototype Guarantee · 28-Day Delivery",
    slaPrototype: "48-Hour Functional Prototype Guarantee",
    slaProduction: "28 calendar days (10-gate QA certified)",
    amcPrice: "₹25,000/mo",
    installmentPlan: "3 milestone installments from ₹50,000/mo",
    isPopular: true,
    features: [
      "Full Custom CRM Architecture (Zero Per-Seat Fees, Unlimited Seats)",
      "Automated WhatsApp Lead Routing & Counselor Tracking",
      "Native Tally Prime / ERP Bridge Integration",
      "Real-Time Margin & Sales Velocity Dashboard",
      "Full Source Code & Database Handover",
    ],
  },
  {
    id: "launch_vip",
    sku: "SKU-ENT-350K",
    track: "enterprise",
    tier: 3,
    name: "Enterprise Infrastructure",
    tagline: "Sovereign enterprise infrastructure & automated ERP bridge",
    price: 350000,
    displayPrice: "Starting at ₹3,50,000",
    priceDisplay: "Starting at ₹3,50,000",
    deliverySLA: "48-Hour Functional Prototype Guarantee · 45-60 Day Delivery",
    slaPrototype: "48-Hour Functional Prototype Guarantee",
    slaProduction: "45–60 calendar days",
    amcPrice: "₹35,000/mo",
    installmentPlan: "Custom milestone installments from ₹1,16,667/mo",
    features: [
      "Deep Bi-directional Tally Prime & Ledger Sync",
      "Multi-Branch Quotation & Dispatch Workflows",
      "Custom AI OCR Document Processing Pipeline",
      "Sovereign VPS Deployment (Zero-Data-Retention)",
      "Priority 2-Hour P1 Dedicated Server SLA",
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// MODULAR SERVICE CATALOG, COMBOS, CONSULTATIONS & MAINTENANCE RETAINERS
// ─────────────────────────────────────────────────────────────────────────────

function createCatalogPackage(
  id: string,
  sku: string,
  track: PricingTrack,
  name: string,
  tagline: string,
  price: number,
  slaProduction: string,
  features: string[]
): PricingPackage {
  const formatted = price === 0 ? "₹0" : `₹${price.toLocaleString("en-IN")}`;
  return {
    id,
    sku,
    track,
    tier: 1,
    name,
    tagline,
    price,
    displayPrice: formatted,
    priceDisplay: formatted,
    deliverySLA: `${slaProduction} · 48-Hour Functional Prototype Guarantee`,
    slaPrototype: "48-Hour Functional Prototype Guarantee",
    slaProduction,
    features,
  };
}

export const SERVICE_CATALOG_PACKAGES: PricingPackage[] = [
  createCatalogPackage("b01", "SKU-SRV-B01", "service", "Professional Logo Design", "A brand identity that commands respect, not just a logo.", 4999, "3–5 days", [
    "3 unique concepts", "Source files (AI, PNG, SVG)", "2 revision rounds", "Dark + light variants",
  ]),
  createCatalogPackage("b02", "SKU-SRV-B02", "service", "Website Design & Development", "Your 24/7 high-converting salesperson engineered to be fast by design.", 10000, "7–10 days", [
    "5-page high-converting website", "Mobile-first responsive UX", "Lead capture & WhatsApp API", "SEO / GEO / AEO foundation",
  ]),
  createCatalogPackage("b03", "SKU-SRV-B03", "service", "Google Business Profile & SEO / GEO / AEO", "Get found on Google Maps & recommended by AI Search.", 3999, "48 hours", [
    "Google Business Profile 100% setup", "robots.txt + sitemap + Search Console", "Schema markup + AEO entity snippets", "Local Tricity Google Maps 3-Pack setup",
  ]),
  createCatalogPackage("b04", "SKU-SRV-B04", "service", "WhatsApp Automation Bot", "Sub-45s lead qualification & CRM sync on WhatsApp Cloud API.", 8000, "5–7 days", [
    "Custom conversation flows", "Lead capture", "Auto-replies", "Human handoff",
  ]),
  createCatalogPackage("b05", "SKU-SRV-B05", "service", "Lead Generation & Custom CRM", "Pay once, own forever. Zero recurring per-user software taxes.", 30000, "5–7 days", [
    "Pipeline & lead tracking setup", "Unlimited team seats (Zero per-user tax)", "WhatsApp Cloud API lead webhook", "Team training & source code handover",
  ]),
  createCatalogPackage("b07", "SKU-SRV-B07", "service", "GST Registration", "Legally registered and GST-ready in 48 hours.", 2499, "48 hours", [
    "Document preparation", "Application filing", "Follow-up handling", "GSTIN delivery",
  ]),
  createCatalogPackage("b08", "SKU-SRV-B08", "service", "MSME Registration", "Priority lending, subsidies, and statutory payment protection.", 1999, "24–48 hours", [
    "Udyam portal registration", "Certificate delivery", "Benefits guide",
  ]),
  createCatalogPackage("b09", "SKU-SRV-B09", "service", "Trademark Filing", "Complete trademark application filing with the Indian Trademark Registry.", 4999, "5–7 days", [
    "Prior art search", "Application preparation", "1 class filing", "TM-A certificate & filing receipt",
  ]),
  createCatalogPackage("b10", "SKU-SRV-B10", "service", "Google Business Profile", "Verified Google Maps listing & local discovery optimization.", 2999, "48 hours", [
    "Profile creation + verification", "Photos + cover", "Services listing", "Review & Q&A setup",
  ]),
  createCatalogPackage("b11", "SKU-SRV-B11", "service", "Business Email Setup", "Professional domain email with SPF/DKIM/DMARC deliverability.", 1999, "24 hours", [
    "Domain email setup", "SPF + DKIM config", "Mobile setup", "5 email accounts & spam protection",
  ]),
  createCatalogPackage("b12", "SKU-SRV-B12", "service", "AI Website Chatbot", "24/7 trained AI sales agent on your website.", 9999, "5–7 days", [
    "Custom training on your business", "FAQ automation", "Lead capture", "Email notification",
  ]),
  createCatalogPackage("b13", "SKU-SRV-B13", "service", "Pitch Deck Design", "Investor-grade pitch deck crafted to close funding or clients.", 9999, "3–5 days", [
    "10–15 slides", "Professional design", "2 revision rounds", "PDF + PPTX delivery",
  ]),
  createCatalogPackage("b14", "SKU-SRV-B14", "service", "Sales Automation", "End-to-end automated follow-ups connecting web, WhatsApp & CRM.", 14999, "7–10 days", [
    "Lead capture automation", "Email sequences", "Follow-up triggers", "Basic CRM sync",
  ]),
  createCatalogPackage("b15", "SKU-SRV-B15", "service", "Analytics Dashboard", "Unified real-time business telemetry & revenue tracking dashboard.", 12999, "5–7 days", [
    "Website analytics", "Revenue tracking", "Lead source reports", "Mobile access",
  ]),
  createCatalogPackage("b16", "SKU-SRV-B16", "service", "HR System Setup", "Recruitment, onboarding, attendance, payroll & HR operations setup.", 14999, "7–10 days", [
    "Recruitment workflow", "Onboarding checklist", "Attendance tracking", "Leave management",
  ]),
  createCatalogPackage("b17", "SKU-SRV-B17", "service", "SEO / GEO / AEO Blog Engine", "Search & AI-citation optimized editorial content.", 1499, "24–48 hours", [
    "800–1200 words", "Keyword optimized", "Meta title + description", "1 revision",
  ]),
  createCatalogPackage("b18", "SKU-SRV-B18", "service", "Google Visibility Audit", "Full audit of crawlability, speed, SEO, Backlinks & AI visibility.", 2499, "24 hours", [
    "SEO / GEO / AEO health check", "Crawlability report", "Speed analysis", "Fix priority list",
  ]),
  createCatalogPackage("b19", "SKU-SRV-B19", "service", "Mobile App Development", "Cross-platform iOS and Android application build & store launch.", 75000, "21–45 days", [
    "Cross-platform (iOS + Android)", "UI/UX design", "Core features (4–6)", "Store submission & 30-day support",
  ]),
  createCatalogPackage("b20", "SKU-SRV-B20", "service", "LinkedIn Personal Branding", "Founder LinkedIn positioning, profile rewrite & 30-day content plan.", 9999, "3–5 days", [
    "Full profile rewrite", "Custom banner design", "Headline optimization", "30-day content plan",
  ]),
  createCatalogPackage("ai_agent_dev", "SKU-AI-AGENT", "service", "AI Agent Development & Operations", "Autonomous multi-agent teams integrated with your CRM & Slack.", 45000, "14–21 days", [
    "Multi-agent team setup", "CRM + Slack integration", "Custom prompt tuning", "30-day testing & human-in-the-loop",
  ]),
  createCatalogPackage("ai_voice_agent", "SKU-AI-VOICE", "service", "AI Voice & Telephony Agents", "Custom AI receptionist handling inbound calls & calendar booking.", 35000, "10–14 days", [
    "Custom voice receptionist", "Calendar booking integration", "Inbound call handling", "Database sync",
  ]),
  createCatalogPackage("ai_workflow_audit", "SKU-AI-AUDIT", "service", "AI Workflow Consulting & Audit", "Deep-dive operational audit revealing automation & cost savings.", 14999, "3–5 days", [
    "2-hour deep-dive audit", "Custom AI integration roadmap", "Workflow diagrams", "Priority action list",
  ]),
  createCatalogPackage("ai_cybersecurity", "SKU-AI-SEC", "service", "Managed AI Cybersecurity & Risk", "24/7 AI threat monitoring, WAF setup & security hardening.", 29999, "7–10 days", [
    "24/7 threat monitoring", "WAF configuration", "Social engineering protection", "Incident response plan",
  ]),
  createCatalogPackage("missed_call_textback", "SKU-SRV-MCTB", "service", "Missed-Call Text-Back & Follow-Up System", "Instant SMS/WhatsApp auto-reply for every missed customer call.", 12999, "3–5 days", [
    "Instant missed-call SMS/WhatsApp auto-reply", "7-day automated follow-up sequence", "CRM lead capture & tagging", "Business hours detection",
  ]),
  createCatalogPackage("review_automation", "SKU-SRV-REV", "service", "Reputation Management & Review Automation", "Automated post-service review sequences with sentiment routing.", 9999, "3–5 days", [
    "Automated review request sequences", "Sentiment-based routing", "Google + Trustpilot integration", "Monthly review report",
  ]),
  createCatalogPackage("paid_ads_management", "SKU-SRV-ADS", "service", "Google & Meta Ads Management", "Full-service conversion-focused campaign management across Google & Meta.", 19999, "5–7 days", [
    "Google Ads setup & management", "Meta Ads (Facebook + Instagram)", "Conversion tracking setup", "Weekly performance reports",
  ]),
];

export const COMBO_PACKAGES: PricingPackage[] = [
  createCatalogPackage("combo_0", "SKU-CMB-01", "combo", "Brand Starter Combo", "Logo + Brand Colors + Business Email", 2999, "3–5 days", [
    "Logo + Brand Colors", "Professional Business Email", "Vector & Web Asset Kit",
  ]),
  createCatalogPackage("combo_1", "SKU-CMB-02", "combo", "Legal Foundation Combo", "GST + MSME + Trademark Filing", 3999, "5–7 days", [
    "GST Registration", "MSME Udyam Filing", "Trademark Application Filing",
  ]),
  createCatalogPackage("combo_2", "SKU-CMB-03", "combo", "Sales Machine Combo", "CRM + WhatsApp Bot + Lead Automation", 12999, "7–10 days", [
    "Custom CRM Pipeline", "WhatsApp Cloud Bot", "Automated Follow-up Routing",
  ]),
  createCatalogPackage("combo_3", "SKU-CMB-04", "combo", "Complete Business Launchpad Combo", "Website + CRM + WhatsApp Bot + Local SEO", 19999, "7–12 days", [
    "Conversion Website", "CRM Lead Pipeline", "WhatsApp Bot", "Local SEO Foundation",
  ]),
  createCatalogPackage("combo_4", "SKU-CMB-05", "combo", "Google Presence Combo", "Website + SEO / GEO / AEO + Google Business Profile", 16999, "5–7 days", [
    "High-Speed Website", "SEO / GEO / AEO Optimization", "Google Business Profile",
  ]),
  createCatalogPackage("combo_5", "SKU-CMB-06", "combo", "Revenue Command Center Combo", "Custom CRM + Tally Bridge + Telecalling Portal", 59999, "14–21 days", [
    "Custom Zero-Seat CRM", "Tally Bridge Sync", "Telecalling & Activity Portal",
  ]),
  createCatalogPackage("combo_6", "SKU-CMB-07", "combo", "Enterprise Sovereign Suite", "Full Custom Stack + VPS + 24/7 SLA + Dedicated AMC", 149999, "28–45 days", [
    "Full Custom Revenue Stack", "Sovereign VPS Deployment", "Dedicated SLA & AMC",
  ]),
];

export const CONSULTATION_PACKAGES: PricingPackage[] = [
  createCatalogPackage("consult_0", "SKU-CON-00", "consult", "First Discovery Call", "15-minute scoping call on Zoom or WhatsApp", 0, "Scheduled slot", [
    "15-minute live scoping call", "Honest build vs buy feasibility assessment", "No obligation",
  ]),
  createCatalogPackage("consult_1", "SKU-CON-01", "consult", "AI & Web Growth Audit", "Speed, SEO / GEO / AEO, conversion audit & tech roadmap", 1999, "48 hours + 45 min", [
    "45-minute audit session", "Speed & Core Web Vitals diagnostic", "SEO / GEO / AEO & conversion roadmap",
  ]),
  createCatalogPackage("consult_2", "SKU-CON-02", "consult", "Strategic Consultation", "One-on-one strategy call directly with Mukul", 3499, "45 min session", [
    "45-minute 1-on-1 strategy session with Mukul", "Systems architecture blueprint", "Execution priority plan",
  ]),
  createCatalogPackage("consult_3", "SKU-CON-03", "consult", "Growth Retainer", "Weekly sync calls + priority WhatsApp access", 9999, "Monthly ongoing", [
    "Weekly executive sync calls", "Priority WhatsApp access", "Continuous systems optimization",
  ]),
];

export const MAINTENANCE_PACKAGES: PricingPackage[] = [
  createCatalogPackage("maint_0", "SKU-MNT-01", "maintenance", "SEO / GEO / AEO Maintenance", "1 post/mo + AI citation & rank monitoring + competitor check + fixes", 2999, "Monthly ongoing", [
    "1 SEO/GEO post per month", "AI citation & rank monitoring", "Competitor check & technical fixes",
  ]),
  createCatalogPackage("maint_1", "SKU-MNT-02", "maintenance", "Website Maintenance", "Speed + security updates + bug fixes + uptime monitoring", 1499, "Monthly ongoing", [
    "Core Web Vitals speed tuning", "Security updates & patches", "Bug fixes & 24/7 uptime monitoring",
  ]),
  createCatalogPackage("maint_2", "SKU-MNT-03", "maintenance", "Full Stack Plan", "Everything above + priority support + monthly strategy call", 7999, "Monthly ongoing", [
    "All SEO & Website maintenance included", "Priority engineering support", "Monthly strategy & conversion review call",
  ]),
];

// ─────────────────────────────────────────────────────────────────────────────
// CONSOLIDATED CATALOG & LOOKUP DICTIONARIES
// ─────────────────────────────────────────────────────────────────────────────

export const ALL_PACKAGES: PricingPackage[] = [
  ...MICRO_FUNNEL_PACKAGES,
  ...SMB_LAUNCHPAD_PACKAGES,
  ...ENTERPRISE_SOVEREIGN_SUITES,
  ...SERVICE_CATALOG_PACKAGES,
  ...COMBO_PACKAGES,
  ...CONSULTATION_PACKAGES,
  ...MAINTENANCE_PACKAGES,
];

function buildPackageMap(): Record<string, PricingPackage> {
  const map: Record<string, PricingPackage> = {};
  for (const pkg of ALL_PACKAGES) {
    map[pkg.id] = pkg;
  }
  // Enterprise aliases for backwards compatibility / alternate naming
  map.enterprise_starter = ENTERPRISE_SOVEREIGN_SUITES[0];
  map.enterprise_growth = ENTERPRISE_SOVEREIGN_SUITES[1];
  map.enterprise_vip = ENTERPRISE_SOVEREIGN_SUITES[2];
  map.launch_growth = ENTERPRISE_SOVEREIGN_SUITES[1];
  return map;
}

/**
 * Key-value mapping of package ID to PricingPackage for O(1) lookups.
 */
export const PRICING_PACKAGES: Record<string, PricingPackage> = buildPackageMap();

/**
 * Resolves a PricingPackage by its canonical ID, SKU code, known alias, or exact name.
 * Returns undefined if no matching package exists.
 * Hardened against prototype property injection (CWE-472).
 */
export function getPackageById(id: string | null | undefined): PricingPackage | undefined {
  if (!id || typeof id !== 'string') return undefined;
  const trimmed = id.trim();
  if (!trimmed) return undefined;

  // Direct dictionary lookup (covers canonical IDs and aliases) using safe hasOwnProperty check
  if (Object.prototype.hasOwnProperty.call(PRICING_PACKAGES, trimmed)) {
    return PRICING_PACKAGES[trimmed];
  }

  const lower = trimmed.toLowerCase();
  // SKU code, case-insensitive ID, or exact package name match across all packages
  return ALL_PACKAGES.find(
    (pkg) =>
      pkg.id.toLowerCase() === lower ||
      pkg.sku.toLowerCase() === lower ||
      pkg.name.toLowerCase() === lower
  );
}

/**
 * Alias for getPackageById (convenience for components using getPricingPackage).
 */
export const getPricingPackage = getPackageById;

/**
 * Checks whether an ID or SKU corresponds to a valid pricing package.
 */
export function isValidPackageId(id: string | null | undefined): boolean {
  const pkg = getPackageById(id);
  return pkg !== undefined && typeof pkg === 'object' && typeof pkg.price === 'number';
}

/**
 * Returns the strictly enforced integer price in INR for a given package ID or SKU.
 * Throws an Error if the package ID is invalid.
 */
export function getPackagePrice(id: string): number {
  const pkg = getPackageById(id);
  if (!pkg) {
    throw new Error(`Invalid package id: "${id}". Must be a valid SAGEDO package SKU or ID.`);
  }
  return pkg.price;
}

/**
 * Normalizes a requested payment plan against package eligibility thresholds.
 */
export function normalizePaymentPlan(
  totalRupees: number,
  requestedPlan?: string | null
): PaymentPlanType {
  if (requestedPlan === 'half' && totalRupees >= 5000) {
    return 'half';
  }
  if (requestedPlan === 'installment_3x' && totalRupees >= 15000) {
    return 'installment_3x';
  }
  return 'full';
}

/**
 * Computes the authoritative amount due today in INR based on canonical total & payment plan.
 */
export function calculateDueToday(
  totalRupees: number,
  requestedPlan?: string | null
): number {
  if (!Number.isFinite(totalRupees) || totalRupees <= 0) return 0;
  const plan = normalizePaymentPlan(totalRupees, requestedPlan);
  if (plan === 'half') return Math.ceil(totalRupees / 2);
  if (plan === 'installment_3x') return Math.ceil(totalRupees / 3);
  return totalRupees;
}

export interface PriceValidationResult {
  valid: boolean;
  message?: string;
  normalizedPlan?: PaymentPlanType;
  dueToday?: number;
}

/**
 * Validates client order payload against canonical package pricing and allowed payment plans.
 * Rejects any tampered price/amount field or disallowed installment plan.
 */
export function validateOrderSubmissionPrice(
  pkg: PricingPackage,
  body: Record<string, any> | null | undefined
): PriceValidationResult {
  const payload = body && typeof body === 'object' ? body : {};
  const requestedPlan = payload.paymentPlan;

  const allowedPlans: PaymentPlanType[] =
    pkg.allowedPlans && pkg.allowedPlans.length > 0
      ? pkg.allowedPlans
      : ['full', 'half', 'installment_3x'];

  if (requestedPlan && !allowedPlans.includes(requestedPlan as PaymentPlanType)) {
    return {
      valid: false,
      message: `Payment plan "${String(requestedPlan)}" is not available for ${pkg.name}. Only full payment is supported.`,
    };
  }

  const normalizedPlan =
    pkg.track === 'micro' || (pkg.allowedPlans?.length === 1 && pkg.allowedPlans[0] === 'full')
      ? 'full'
      : normalizePaymentPlan(pkg.price, requestedPlan);
  const expectedDueToday = calculateDueToday(pkg.price, normalizedPlan);

  const fullPriceFields = ['price', 'totalPrice', 'totalAmount', 'totalContractValue', 'total', 'packagePrice'];
  for (const field of fullPriceFields) {
    const raw = payload[field];
    if (raw !== undefined && raw !== null && raw !== '') {
      const parsed = Number(raw);
      if (!Number.isFinite(parsed) || parsed !== pkg.price) {
        return {
          valid: false,
          message: `Price mismatch for ${pkg.id}. Expected INR ${pkg.price}.`,
        };
      }
    }
  }

  const dueFields = ['amount', 'amountPaid', 'dueToday'];
  for (const field of dueFields) {
    const raw = payload[field];
    if (raw !== undefined && raw !== null && raw !== '') {
      const parsed = Number(raw);
      if (!Number.isFinite(parsed) || parsed !== expectedDueToday) {
        return {
          valid: false,
          message: `Amount mismatch for ${pkg.id}. Expected INR ${expectedDueToday}.`,
        };
      }
    }
  }

  return {
    valid: true,
    normalizedPlan,
    dueToday: expectedDueToday,
  };
}

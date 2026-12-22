import { getPackageById } from "./pricing.js";

/**
 * Honest capacity configuration for SAGEDO delivery scheduling.
 * No invented urgency or artificial scarcity.
 */
export const AVAILABILITY_CONFIG = {
  /** Under-one-week work (micro fixes, setups, audits, standalone quick tasks). */
  shortProjectsPerWeek: 4,
  /** Full website and CRM build delivery window (calendar days). */
  buildMinDays: 15,
  buildMaxDays: 20,
  /** Working days needed before kickoff even with zero active queue. */
  earliestStartWorkingDays: 2,
  /** How many full website/CRM builds run in parallel without adding queue wait. */
  parallelBuildCapacity: 1,
} as const;

export type WorkBucket = "short" | "build";

export interface AvailabilitySlot {
  dateIso: string;
  label: string;
  workingDaysFromNow: number;
}

export interface AvailabilitySummary {
  activeShortOrders: number;
  activeBuildOrders: number;
  shortProjectsPerWeek: number;
  buildDurationRangeLabel: string;
  nextStartShort: AvailabilitySlot;
  nextStartBuild: AvailabilitySlot;
  computedAt: string;
}

const IST_TZ = "Asia/Kolkata";

function getIstDateParts(date: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = Number(parts.find((p) => p.type === "year")?.value || date.getUTCFullYear());
  const month = Number(parts.find((p) => p.type === "month")?.value || date.getUTCMonth() + 1);
  const day = Number(parts.find((p) => p.type === "day")?.value || date.getUTCDate());
  return { year, month, day };
}

/**
 * Adds N working days (Monday to Friday) starting from the given date in IST.
 */
export function addWorkingDays(fromDate: Date, workingDays: number): Date {
  const safeDays = Math.max(0, Math.floor(workingDays));
  const { year, month, day } = getIstDateParts(fromDate);
  // Use UTC noon for safe calendar stepping without DST drift
  const cursor = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));

  let added = 0;
  while (added < safeDays) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const dow = cursor.getUTCDay();
    if (dow !== 0 && dow !== 6) {
      added += 1;
    }
  }
  return cursor;
}

export function formatStartDateLabel(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: IST_TZ,
  }).format(date);
}

/**
 * Classifies an order into under-one-week ("short") or website/CRM ("build") capacity.
 */
export function classifyOrderWorkBucket(
  serviceId?: string | null,
  serviceName?: string | null
): WorkBucket {
  const pkg = getPackageById(serviceId || undefined) || getPackageById(serviceName || undefined);
  if (pkg) {
    if (pkg.track === "micro" || pkg.track === "consult") return "short";
    if (pkg.track === "smb" || pkg.track === "enterprise") return "build";
    const prod = (pkg.slaProduction || "").toLowerCase();
    if (
      prod.includes("10") ||
      prod.includes("14") ||
      prod.includes("21") ||
      prod.includes("28") ||
      prod.includes("45") ||
      prod.includes("60")
    ) {
      return "build";
    }
    return "short";
  }

  const label = `${serviceId || ""} ${serviceName || ""}`.toLowerCase();
  if (
    label.includes("website") ||
    label.includes("crm") ||
    label.includes("launchpad") ||
    label.includes("sovereign") ||
    label.includes("mobile app") ||
    label.includes("enterprise") ||
    label.includes("erp") ||
    label.includes("agent")
  ) {
    return "build";
  }
  return "short";
}

/**
 * Determines whether an order row counts as a paid order currently in progress.
 */
export function isPaidOrderInProgress(order: {
  paymentStatus?: string | null;
  status?: string | null;
}): boolean {
  const pay = (order.paymentStatus || "").trim().toLowerCase();
  const status = (order.status || "").trim().toLowerCase();
  if (pay !== "paid") return false;
  return !["delivered", "completed", "cancelled", "canceled", "failed"].includes(status);
}

/**
 * Computes honest next available start dates from capacity config and live active paid orders.
 * With 0 active orders, both buckets return earliestStartWorkingDays (2 working days).
 */
export function computeAvailability(params: {
  activeShortOrders: number;
  activeBuildOrders: number;
  now?: Date;
}): AvailabilitySummary {
  const now = params.now ?? new Date();
  const activeShort = Math.max(0, Math.floor(params.activeShortOrders || 0));
  const activeBuild = Math.max(0, Math.floor(params.activeBuildOrders || 0));

  const baseDays = AVAILABILITY_CONFIG.earliestStartWorkingDays;

  // Each full batch of 4 short projects adds 1 working week (5 working days).
  const shortQueueWeeks = Math.floor(activeShort / AVAILABILITY_CONFIG.shortProjectsPerWeek);
  const shortWorkingDays = baseDays + shortQueueWeeks * 5;
  const shortDate = addWorkingDays(now, shortWorkingDays);

  // Each queued full build beyond active parallel capacity adds ~15 calendar days (~11 working days).
  const queuedBuilds = Math.max(0, activeBuild - AVAILABILITY_CONFIG.parallelBuildCapacity + 1);
  const buildQueueWaitWorkingDays =
    activeBuild === 0 ? 0 : queuedBuilds * Math.round((AVAILABILITY_CONFIG.buildMinDays * 5) / 7);
  const buildWorkingDays = baseDays + buildQueueWaitWorkingDays;
  const buildDate = addWorkingDays(now, buildWorkingDays);

  return {
    activeShortOrders: activeShort,
    activeBuildOrders: activeBuild,
    shortProjectsPerWeek: AVAILABILITY_CONFIG.shortProjectsPerWeek,
    buildDurationRangeLabel: `${AVAILABILITY_CONFIG.buildMinDays} to ${AVAILABILITY_CONFIG.buildMaxDays} days`,
    nextStartShort: {
      dateIso: shortDate.toISOString().slice(0, 10),
      label: formatStartDateLabel(shortDate),
      workingDaysFromNow: shortWorkingDays,
    },
    nextStartBuild: {
      dateIso: buildDate.toISOString().slice(0, 10),
      label: formatStartDateLabel(buildDate),
      workingDaysFromNow: buildWorkingDays,
    },
    computedAt: now.toISOString(),
  };
}

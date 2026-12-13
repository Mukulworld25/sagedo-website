import crypto from "crypto";
import type { Order } from "../shared/schema.js";
import type { AlertChannelResult } from "./email.js";
import type { IStorage } from "./storage.js";

export interface FeedbackReminderCronDeps {
  storage: Pick<
    IStorage,
    "findDeliveredOrdersNeedingFeedbackReminder" | "claimFeedbackReminderSent"
  >;
  sendFeedbackEmail: (params: {
    customerName?: string | null;
    customerEmail: string;
    orderId: string;
    serviceName: string;
    isReminder: boolean;
    isTest?: boolean;
  }) => Promise<AlertChannelResult>;
  now?: () => Date;
  minAgeDays?: number;
}

export interface FeedbackReminderCronResult {
  ok: boolean;
  checked: number;
  sent: number;
  skipped: number;
  errors: number;
}

/**
 * Constant-time bearer check against CRON_SECRET so unauthenticated requests never trigger cron sends.
 */
export function verifyCronSecret(authHeader: unknown, expectedSecret: string | undefined): boolean {
  const secret = (expectedSecret || "").trim();
  if (!secret || typeof authHeader !== "string") return false;
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(authHeader.trim(), "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Sends a single 3-day feedback reminder for delivered orders with no recorded feedback yet.
 * Claims feedbackReminderSentAt atomically before sending so retries/parallel runs never duplicate.
 */
export async function runFeedbackReminderCronJob(
  deps: FeedbackReminderCronDeps
): Promise<FeedbackReminderCronResult> {
  const nowDate = deps.now ? deps.now() : new Date();
  const days = deps.minAgeDays ?? 3;
  const cutoff = new Date(nowDate.getTime() - days * 24 * 60 * 60 * 1000);

  const candidates: Order[] = await deps.storage.findDeliveredOrdersNeedingFeedbackReminder(cutoff);
  let sent = 0;
  let skipped = 0;
  let errors = 0;

  for (const order of candidates) {
    if (!order.customerEmail) {
      skipped++;
      continue;
    }

    const claimed = await deps.storage.claimFeedbackReminderSent(order.id);
    if (!claimed) {
      skipped++;
      continue;
    }

    try {
      const result = await deps.sendFeedbackEmail({
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        orderId: order.id,
        serviceName: order.serviceName,
        isReminder: true,
      });
      if (result.ok) {
        sent++;
      } else {
        errors++;
      }
    } catch {
      errors++;
    }
  }

  return {
    ok: true,
    checked: candidates.length,
    sent,
    skipped,
    errors,
  };
}

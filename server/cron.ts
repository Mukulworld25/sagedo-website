import crypto from "crypto";
import type { Order } from "../shared/schema.js";
import type { AlertChannelResult } from "./email.js";
import type {
  DigestMetricComparison,
  IStorage,
  WeeklyDigestMetrics,
} from "./storage.js";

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

export interface WeeklyDigestCronDeps {
  storage: Pick<IStorage, "getWeeklyDigestMetrics">;
  sendDigestEmail: (params: { subject: string; html: string }) => Promise<AlertChannelResult>;
  sendDigestTelegram?: (text: string) => Promise<AlertChannelResult>;
  now?: () => Date;
  isTest?: boolean;
}

export interface WeeklyDigestCronResult {
  ok: boolean;
  isTest: boolean;
  weekKey: string;
  emailSent: boolean;
  telegramSent: boolean;
  emailError: string | null;
  telegramError: string | null;
  metrics: WeeklyDigestMetrics;
}

function formatWoW(metric: DigestMetricComparison): string {
  const sign = metric.change > 0 ? "+" : "";
  const pct = metric.changePct === null ? "n/a" : `${sign}${metric.changePct}%`;
  return `${metric.current} (prev ${metric.previous}, ${sign}${metric.change} / ${pct})`;
}

function escHtml(val: string): string {
  return String(val || "")
    .replace(/\u2014/g, "-")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Formats plain-English HTML email and Telegram summary for the SAGEDO weekly digest.
 * Contains zero em dashes and strictly aggregate / PII-free question counts.
 */
export function formatWeeklyDigestReport(
  metrics: WeeklyDigestMetrics,
  isTest = false
): { subject: string; html: string; telegramText: string } {
  const prefix = isTest ? "[TEST] " : "";
  const subject = `${prefix}SAGEDO Weekly Digest (${metrics.weekKey})`;

  const topPagesHtml =
    metrics.topPages.length > 0
      ? metrics.topPages
          .map((p) => `<li><code>${escHtml(p.path)}</code>: ${p.count}</li>`)
          .join("")
      : "<li>No consented visits recorded this week</li>";

  const leadsSourceHtml =
    metrics.leads.bySource.length > 0
      ? metrics.leads.bySource
          .map((s) => `<li>${escHtml(s.source)}: ${s.count}</li>`)
          .join("")
      : "<li>No leads recorded this week</li>";

  const leadsTrackHtml =
    metrics.leads.byTrack.length > 0
      ? metrics.leads.byTrack
          .map((t) => `<li>${escHtml(t.track)}: ${t.count}</li>`)
          .join("")
      : "<li>No track signals recorded this week</li>";

  const topQuestionsHtml =
    metrics.topBrunoQuestions.length > 0
      ? metrics.topBrunoQuestions
          .map((q) => `<li>"${escHtml(q.text)}" (${q.count}x)</li>`)
          .join("")
      : "<li>No scrubbed Bruno questions logged this week</li>";

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 640px; margin: 0 auto; background: #0f172a; color: #f8fafc; padding: 24px; border-radius: 12px;">
      <h2 style="margin: 0 0 8px 0; color: #fbbf24;">${escHtml(subject)}</h2>
      <p style="margin: 0 0 18px 0; font-size: 13px; color: #94a3b8;">
        7-day window: ${escHtml(metrics.periodStartIso.slice(0, 10))} to ${escHtml(metrics.periodEndIso.slice(0, 10))}
      </p>
      <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 18px;">
        <tr><td style="padding: 6px 0; color: #cbd5e1;">Consented visitors</td><td style="padding: 6px 0; font-weight: bold;">${escHtml(formatWoW(metrics.consentedVisitors))}</td></tr>
        <tr><td style="padding: 6px 0; color: #cbd5e1;">Bruno chats opened</td><td style="padding: 6px 0; font-weight: bold;">${escHtml(formatWoW(metrics.brunoChats))} (${metrics.brunoChats.questionAsks} questions)</td></tr>
        <tr><td style="padding: 6px 0; color: #cbd5e1;">Total leads</td><td style="padding: 6px 0; font-weight: bold;">${escHtml(formatWoW(metrics.leads))}</td></tr>
        <tr><td style="padding: 6px 0; color: #cbd5e1;">Build-my-site starts</td><td style="padding: 6px 0; font-weight: bold;">${escHtml(formatWoW(metrics.buildMySiteStarts))} (${metrics.buildMySiteStarts.completed} completed)</td></tr>
        <tr><td style="padding: 6px 0; color: #cbd5e1;">Orders</td><td style="padding: 6px 0; font-weight: bold;">${escHtml(formatWoW(metrics.orders))} (${metrics.orders.paidCount} paid, INR ${metrics.orders.revenueInr.toLocaleString("en-IN")})</td></tr>
      </table>
      <h3 style="margin: 14px 0 6px 0; font-size: 14px; color: #38bdf8;">Top 10 Pages</h3>
      <ol style="margin: 0 0 14px 18px; padding: 0; font-size: 13px; color: #e2e8f0;">${topPagesHtml}</ol>
      <h3 style="margin: 14px 0 6px 0; font-size: 14px; color: #38bdf8;">Leads by Source</h3>
      <ul style="margin: 0 0 14px 18px; padding: 0; font-size: 13px; color: #e2e8f0;">${leadsSourceHtml}</ul>
      <h3 style="margin: 14px 0 6px 0; font-size: 14px; color: #38bdf8;">Audience Signals by Track</h3>
      <ul style="margin: 0 0 14px 18px; padding: 0; font-size: 13px; color: #e2e8f0;">${leadsTrackHtml}</ul>
      <h3 style="margin: 14px 0 6px 0; font-size: 14px; color: #38bdf8;">Top 10 Bruno Questions (PII-scrubbed)</h3>
      <ol style="margin: 0 0 10px 18px; padding: 0; font-size: 13px; color: #e2e8f0;">${topQuestionsHtml}</ol>
    </div>
  `;

  const topPagesLine =
    metrics.topPages.slice(0, 10).map((p, i) => `${i + 1}. ${p.path}: ${p.count}`).join("\n") || "None";
  const topQLine =
    metrics.topBrunoQuestions.slice(0, 10).map((q, i) => `${i + 1}. ${q.text} (${q.count}x)`).join("\n") || "None";
  const sourceLine =
    metrics.leads.bySource.map((s) => `${s.source}=${s.count}`).join(", ") || "none";
  const trackLine =
    metrics.leads.byTrack.map((t) => `${t.track}=${t.count}`).join(", ") || "none";

  const telegramText = [
    subject,
    `Consented visitors: ${formatWoW(metrics.consentedVisitors)}`,
    `Bruno chats: ${formatWoW(metrics.brunoChats)} (${metrics.brunoChats.questionAsks} questions)`,
    `Leads: ${formatWoW(metrics.leads)} | Sources: ${sourceLine} | Tracks: ${trackLine}`,
    `Build-my-site starts: ${formatWoW(metrics.buildMySiteStarts)} (completed: ${metrics.buildMySiteStarts.completed})`,
    `Orders: ${formatWoW(metrics.orders)} (paid: ${metrics.orders.paidCount}, INR ${metrics.orders.revenueInr})`,
    `Top pages:\n${topPagesLine}`,
    `Top Bruno questions:\n${topQLine}`,
  ]
    .join("\n")
    .replace(/\u2014/g, "-");

  return { subject, html, telegramText };
}

/**
 * Generates and dispatches the Monday 09:00 IST weekly audience & funnel digest via Resend and Telegram.
 */
export async function runWeeklyDigestCronJob(
  deps: WeeklyDigestCronDeps
): Promise<WeeklyDigestCronResult> {
  const nowDate = deps.now ? deps.now() : new Date();
  const isTest = Boolean(deps.isTest);
  const metrics = await deps.storage.getWeeklyDigestMetrics(nowDate);
  const { subject, html, telegramText } = formatWeeklyDigestReport(metrics, isTest);

  const emailRes = await deps.sendDigestEmail({ subject, html });
  const telegramRes = deps.sendDigestTelegram
    ? await deps.sendDigestTelegram(telegramText)
    : { ok: false, status: null, error: "Telegram sender not configured" };

  return {
    ok: emailRes.ok || telegramRes.ok,
    isTest,
    weekKey: metrics.weekKey,
    emailSent: emailRes.ok,
    telegramSent: telegramRes.ok,
    emailError: emailRes.error,
    telegramError: telegramRes.error,
    metrics,
  };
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

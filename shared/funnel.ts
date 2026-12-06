import { z } from "zod";

export const FUNNEL_EVENT_NAMES = [
  "bruno_opened",
  "bruno_quick_button",
  "draft_started",
  "draft_completed",
  "draft_lead_submitted",
  "order_started",
  "checkout_opened",
  "wall_feedback_submitted",
] as const;

export type FunnelEventName = (typeof FUNNEL_EVENT_NAMES)[number];

/**
 * Normalizes page paths without query params and strips potential PII from funnel reference IDs.
 */
export function sanitizeFunnelPage(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) return "/";
  const pathOnly = raw.trim().split("?")[0].split("#")[0];
  if (!pathOnly.startsWith("/")) return "/";
  return pathOnly.slice(0, 120);
}

export function sanitizeFunnelRefId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().slice(0, 120);
  if (!cleaned) return null;
  // Never store emails or 10+ digit phone numbers in funnel_events
  if (/\S+@\S+\.\S+/.test(cleaned) || /\d{10,}/.test(cleaned.replace(/[\s\-+()]/g, ""))) {
    return "redacted";
  }
  return cleaned;
}

export const funnelEventInputSchema = z.object({
  eventName: z.enum(FUNNEL_EVENT_NAMES),
  page: z.string().max(200).optional(),
  refId: z.string().max(200).optional().nullable(),
});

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

export const FUNNEL_TRACKS = ["fast_visual", "trust_talk"] as const;
export type FunnelTrack = (typeof FUNNEL_TRACKS)[number];

export const FUNNEL_AGE_BANDS = ["under_30", "30_to_45", "46_to_60", "over_60"] as const;
export type FunnelAgeBand = (typeof FUNNEL_AGE_BANDS)[number];

export const FUNNEL_WORK_STYLES = ["call", "chat", "voice_note", "video"] as const;
export type FunnelWorkStyle = (typeof FUNNEL_WORK_STYLES)[number];

export const FUNNEL_PRIVACY_MIN_VISITORS = 20;

export function sanitizeAgeBand(raw: unknown): FunnelAgeBand | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (v === "under_30" || v === "<30") return "under_30";
  if (v === "30_to_45" || v === "30_45") return "30_to_45";
  if (v === "46_to_60" || v === "46_60") return "46_to_60";
  if (v === "over_60" || v === "60+" || v === "60_plus" || v === "55_plus" || v === "55+") return "over_60";
  if (v === "under_40") return "30_to_45";
  if (v === "40_to_55") return "46_to_60";
  return null;
}

export function sanitizeWorkStyle(raw: unknown): FunnelWorkStyle | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (v === "call" || v === "phone") return "call";
  if (v === "chat" || v === "text") return "chat";
  if (v === "voice_note" || v === "voicenote" || v === "voice") return "voice_note";
  if (v === "video" || v === "video_call") return "video";
  return null;
}

export function sanitizeTrack(raw: unknown): FunnelTrack | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (v === "fast_visual" || v === "fast_&_visual" || v === "fast") return "fast_visual";
  if (v === "trust_talk" || v === "trust_&_talk" || v === "trust") return "trust_talk";
  return null;
}

/**
 * Resolves Bruno track cleanly: work style always wins first; age group is only used as
 * default when work style is unknown (46 and over -> trust_talk, else fast_visual).
 */
export function resolveVisitorTrack(input?: {
  workStyle?: unknown;
  ageBand?: unknown;
}): FunnelTrack {
  const style = sanitizeWorkStyle(input?.workStyle);
  if (style === "call" || style === "voice_note") return "trust_talk";
  if (style === "chat" || style === "video") return "fast_visual";

  const age = sanitizeAgeBand(input?.ageBand);
  if (age === "46_to_60" || age === "over_60") return "trust_talk";
  return "fast_visual";
}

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

export interface DigestMetricComparison {
  current: number;
  previous: number;
  change: number;
  changePct: number | null;
}

export interface WeeklyDigestMetrics {
  weekKey: string;
  periodStartIso: string;
  periodEndIso: string;
  consentedVisitors: DigestMetricComparison;
  topPages: Array<{ path: string; count: number }>;
  brunoChats: DigestMetricComparison & { questionAsks: number };
  leads: DigestMetricComparison & {
    bySource: Array<{ source: string; count: number }>;
    byTrack: Array<{ track: string; count: number }>;
  };
  buildMySiteStarts: DigestMetricComparison & { completed: number };
  orders: DigestMetricComparison & { paidCount: number; revenueInr: number };
  topBrunoQuestions: Array<{ text: string; count: number }>;
}

export interface SegmentedFunnelCohort {
  key: string;
  label: string;
  hidden: boolean;
  visitors: number | null;
  conversions: number | null;
  conversionRatePct: number | null;
}

export interface FunnelAnalyticsSummary {
  minGroupVisitors: number;
  totals: {
    brunoOpened: number;
    draftStarted: number;
    draftLeadSubmitted: number;
    orderStarted: number;
    checkoutOpened: number;
  };
  byTrack: SegmentedFunnelCohort[];
  byAgeBand: SegmentedFunnelCohort[];
}

export function computeWoWComparison(current: number, previous: number): DigestMetricComparison {
  const change = current - previous;
  const changePct = previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;
  return { current, previous, change, changePct };
}

export function applyFunnelPrivacyThreshold(
  rows: Array<{ key: string; label: string; visitors: number; conversions: number }>,
  minVisitors = FUNNEL_PRIVACY_MIN_VISITORS
): SegmentedFunnelCohort[] {
  return rows.map((row) => {
    if (row.visitors < minVisitors) {
      return {
        key: row.key,
        label: row.label,
        hidden: true,
        visitors: null,
        conversions: null,
        conversionRatePct: null,
      };
    }
    const conversionRatePct =
      row.visitors > 0 ? Number(((row.conversions / row.visitors) * 100).toFixed(1)) : 0;
    return {
      key: row.key,
      label: row.label,
      hidden: false,
      visitors: row.visitors,
      conversions: row.conversions,
      conversionRatePct,
    };
  });
}

export function getIstWeekKey(date: Date = new Date()): string {
  // Compute current week's Monday date in IST (UTC+5:30) as YYYY-MM-DD
  const istMs = date.getTime() + 5.5 * 60 * 60 * 1000;
  const istDate = new Date(istMs);
  const day = istDate.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? 6 : day - 1;
  const monday = new Date(istMs - diffToMonday * 24 * 60 * 60 * 1000);
  return monday.toISOString().slice(0, 10);
}

const TRACK_LABELS: Record<FunnelTrack, string> = {
  fast_visual: "Fast and visual",
  trust_talk: "Trust and talk",
};

const AGE_BAND_LABELS: Record<FunnelAgeBand, string> = {
  under_30: "Under 30",
  "30_to_45": "30 to 45",
  "46_to_60": "46 to 60",
  over_60: "Over 60",
};

export function summarizeSegmentedFunnelFromData(
  events: Array<{ eventName: string; track?: string | null; ageBand?: string | null }>,
  signals: Array<{ track?: string | null; ageBand?: string | null }>
): FunnelAnalyticsSummary {
  const totals = {
    brunoOpened: 0,
    draftStarted: 0,
    draftLeadSubmitted: 0,
    orderStarted: 0,
    checkoutOpened: 0,
  };

  const trackVisitors = new Map<FunnelTrack, number>([
    ["fast_visual", 0],
    ["trust_talk", 0],
  ]);
  const trackConversions = new Map<FunnelTrack, number>([
    ["fast_visual", 0],
    ["trust_talk", 0],
  ]);
  const ageVisitors = new Map<FunnelAgeBand, number>([
    ["under_30", 0],
    ["30_to_45", 0],
    ["46_to_60", 0],
    ["over_60", 0],
  ]);
  const ageConversions = new Map<FunnelAgeBand, number>([
    ["under_30", 0],
    ["30_to_45", 0],
    ["46_to_60", 0],
    ["over_60", 0],
  ]);

  const seenSignalTracks = signals.length > 0;
  for (const sig of signals) {
    const tr = sanitizeTrack(sig.track);
    if (tr) trackVisitors.set(tr, (trackVisitors.get(tr) || 0) + 1);
    const ag = sanitizeAgeBand(sig.ageBand);
    if (ag) ageVisitors.set(ag, (ageVisitors.get(ag) || 0) + 1);
  }

  for (const ev of events) {
    if (ev.eventName === "bruno_opened") totals.brunoOpened++;
    else if (ev.eventName === "draft_started") totals.draftStarted++;
    else if (ev.eventName === "draft_lead_submitted") totals.draftLeadSubmitted++;
    else if (ev.eventName === "order_started") totals.orderStarted++;
    else if (ev.eventName === "checkout_opened") totals.checkoutOpened++;

    const tr = sanitizeTrack(ev.track);
    const ag = sanitizeAgeBand(ev.ageBand);
    const isEngagement = ev.eventName === "bruno_opened" || ev.eventName === "draft_started";
    const isConversion =
      ev.eventName === "order_started" ||
      ev.eventName === "checkout_opened" ||
      ev.eventName === "draft_lead_submitted";

    if (!seenSignalTracks && isEngagement) {
      if (tr) trackVisitors.set(tr, (trackVisitors.get(tr) || 0) + 1);
      if (ag) ageVisitors.set(ag, (ageVisitors.get(ag) || 0) + 1);
    }
    if (isConversion) {
      if (tr) trackConversions.set(tr, (trackConversions.get(tr) || 0) + 1);
      if (ag) ageConversions.set(ag, (ageConversions.get(ag) || 0) + 1);
    }
  }

  const byTrack = applyFunnelPrivacyThreshold(
    FUNNEL_TRACKS.map((key) => ({
      key,
      label: TRACK_LABELS[key],
      visitors: trackVisitors.get(key) || 0,
      conversions: trackConversions.get(key) || 0,
    }))
  );

  const byAgeBand = applyFunnelPrivacyThreshold(
    FUNNEL_AGE_BANDS.map((key) => ({
      key,
      label: AGE_BAND_LABELS[key],
      visitors: ageVisitors.get(key) || 0,
      conversions: ageConversions.get(key) || 0,
    }))
  );

  return {
    minGroupVisitors: FUNNEL_PRIVACY_MIN_VISITORS,
    totals,
    byTrack,
    byAgeBand,
  };
}

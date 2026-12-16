import type { Express } from "express";
import rateLimit from "express-rate-limit";
import { waitUntil } from "@vercel/functions";
import { z } from "zod";
import { storage, type IStorage } from "./storage.js";
import {
  FUNNEL_EVENT_NAMES,
  resolveVisitorTrack,
  sanitizeAgeBand,
  sanitizeFunnelPage,
  sanitizeFunnelRefId,
  sanitizeTrack,
  sanitizeWorkStyle,
  type FunnelEventName,
} from "../shared/funnel.js";

export const funnelDeps: {
  storage: IStorage;
  waitUntilFn: (p: Promise<unknown>) => void;
  timeoutMs: number;
} = {
  storage,
  waitUntilFn: waitUntil,
  timeoutMs: 2000,
};

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`FunnelTimeout(${ms}ms)`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function stripPiiFromSignalText(raw: unknown, maxLen: number): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "")
    .replace(/(?:\+?\d[\d\s\-().]{7,18}\d)/g, "")
    .trim()
    .slice(0, maxLen);
  return cleaned || null;
}

export const funnelEventInputSchema = z.object({
  eventName: z.enum(FUNNEL_EVENT_NAMES),
  page: z.string().max(200).optional(),
  refId: z.string().max(200).optional().nullable(),
  track: z.string().max(40).optional().nullable(),
  ageBand: z.string().max(40).optional().nullable(),
  age_band: z.string().max(40).optional().nullable(),
  workStyle: z.string().max(40).optional().nullable(),
  work_style: z.string().max(40).optional().nullable(),
});

export const visitorSignalInputSchema = z
  .object({
    sessionHash: z.string().trim().min(8).max(64).regex(/^[a-zA-Z0-9_-]+$/),
    ageBand: z.string().max(40).optional().nullable(),
    age_band: z.string().max(40).optional().nullable(),
    businessType: z.string().max(120).optional().nullable(),
    business_type: z.string().max(120).optional().nullable(),
    website: z.string().max(160).optional().nullable(),
    city: z.string().max(80).optional().nullable(),
    workStyle: z.string().max(40).optional().nullable(),
    work_style: z.string().max(40).optional().nullable(),
    needsTags: z.array(z.string().trim().max(48)).max(10).optional(),
    consent: z.boolean().optional(),
  })
  .strict();

/**
 * Records a first-party anonymous funnel event asynchronously using waitUntil without blocking responses.
 */
export function trackFunnelEventServer(
  opts: {
    eventName: FunnelEventName;
    page: string;
    refId?: string | null;
    track?: string | null;
    ageBand?: string | null;
    workStyle?: string | null;
  },
  storageOverride?: IStorage
): void {
  const targetStorage = storageOverride || funnelDeps.storage;
  const page = sanitizeFunnelPage(opts.page);
  const refId = sanitizeFunnelRefId(opts.refId);
  const workStyle = sanitizeWorkStyle(opts.workStyle);
  const ageBand = sanitizeAgeBand(opts.ageBand);
  const track = sanitizeTrack(opts.track) || (workStyle || ageBand ? resolveVisitorTrack({ workStyle, ageBand }) : null);

  const work = withTimeout(
    Promise.resolve().then(() =>
      targetStorage.recordFunnelEvent({
        eventName: opts.eventName,
        page,
        refId,
        track,
        ageBand,
        workStyle,
      })
    ),
    funnelDeps.timeoutMs
  ).catch((err) => {
    console.warn("funnel_event_write_failed:", err instanceof Error ? err.message : "Error");
  });

  try {
    funnelDeps.waitUntilFn(work);
  } catch {
    void work;
  }
}

export function createFunnelLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req: any) =>
      process.env.NODE_ENV === "test" ||
      Boolean(process.env.TEST_SECRET && req.headers["x-bypass-ratelimit"] === process.env.TEST_SECRET),
    message: { message: "Too many events." },
  });
}

/**
 * Registers write-only funnel & consented visitor signal endpoints (no public read endpoint).
 */
export function registerFunnelRoutes(app: Express) {
  const limiter = createFunnelLimiter();

  app.post("/api/funnel", limiter, async (req, res) => {
    const parsed = funnelEventInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false });
    }

    const page = sanitizeFunnelPage(parsed.data.page);
    const refId = sanitizeFunnelRefId(parsed.data.refId);
    const workStyle = sanitizeWorkStyle(parsed.data.workStyle ?? parsed.data.work_style);
    const ageBand = sanitizeAgeBand(parsed.data.ageBand ?? parsed.data.age_band);
    const track =
      sanitizeTrack(parsed.data.track) ||
      (workStyle || ageBand ? resolveVisitorTrack({ workStyle, ageBand }) : null);

    try {
      await withTimeout(
        funnelDeps.storage.recordFunnelEvent({
          eventName: parsed.data.eventName,
          page,
          refId,
          track,
          ageBand,
          workStyle,
        }),
        funnelDeps.timeoutMs
      );
      return res.status(204).end();
    } catch {
      return res.status(204).end();
    }
  });

  app.post("/api/visitor-signals", limiter, async (req, res) => {
    const parsed = visitorSignalInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        message: "Invalid visitor signal payload",
      });
    }

    const d = parsed.data;
    const ageBand = sanitizeAgeBand(d.ageBand ?? d.age_band);
    const workStyle = sanitizeWorkStyle(d.workStyle ?? d.work_style);
    const track = resolveVisitorTrack({ workStyle, ageBand });
    const consentGranted = d.consent === true;
    const cleanedNeedsTags = consentGranted && Array.isArray(d.needsTags)
      ? d.needsTags
          .map((t) => stripPiiFromSignalText(t, 40))
          .filter((t): t is string => Boolean(t))
      : [];

    try {
      const saved = await withTimeout(
        funnelDeps.storage.upsertVisitorSignal({
          sessionHash: d.sessionHash,
          ageBand: ageBand ?? undefined,
          businessType: stripPiiFromSignalText(d.businessType ?? d.business_type, 80) ?? undefined,
          website: stripPiiFromSignalText(d.website, 120) ?? undefined,
          city: stripPiiFromSignalText(d.city, 60) ?? undefined,
          workStyle: workStyle ?? undefined,
          track,
          needsTags: cleanedNeedsTags,
          consentAt: consentGranted ? new Date() : null,
        }),
        funnelDeps.timeoutMs
      );
      return res.status(200).json({ ok: true, id: saved.id, track: saved.track });
    } catch {
      return res.status(200).json({ ok: false, track });
    }
  });
}

import type { Express } from "express";
import rateLimit from "express-rate-limit";
import { waitUntil } from "@vercel/functions";
import { storage, type IStorage } from "./storage.js";
import {
  funnelEventInputSchema,
  sanitizeFunnelPage,
  sanitizeFunnelRefId,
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

/**
 * Records a first-party anonymous funnel event asynchronously using waitUntil without blocking responses.
 */
export function trackFunnelEventServer(
  opts: {
    eventName: FunnelEventName;
    page: string;
    refId?: string | null;
  },
  storageOverride?: IStorage
): void {
  const targetStorage = storageOverride || funnelDeps.storage;
  const page = sanitizeFunnelPage(opts.page);
  const refId = sanitizeFunnelRefId(opts.refId);

  const work = withTimeout(
    Promise.resolve().then(() =>
      targetStorage.recordFunnelEvent({
        eventName: opts.eventName,
        page,
        refId,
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
 * Registers write-only funnel ingestion endpoint (no public read endpoint).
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

    try {
      await withTimeout(
        funnelDeps.storage.recordFunnelEvent({
          eventName: parsed.data.eventName,
          page,
          refId,
        }),
        funnelDeps.timeoutMs
      );
      return res.status(204).end();
    } catch {
      return res.status(204).end();
    }
  });
}

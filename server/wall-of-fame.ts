import type { Express, RequestHandler } from "express";
import rateLimit from "express-rate-limit";
import { waitUntil } from "@vercel/functions";
import { insertWallOfFameEntrySchema, type WallOfFameEntry } from "../shared/schema.js";
import { storage } from "./storage.js";
import { isAuthenticated, isAdmin } from "./auth.js";
import { trackFunnelEventServer } from "./funnel.js";
import { escapeHtml, sendAdminTelegramAlert } from "./email.js";

export interface PublicWallOfFameEntry {
  id: string;
  name: string;
  role: string | null;
  business: string;
  city: string;
  rating: number;
  shortText: string;
  photoFree: boolean;
  createdAt: Date | string;
}

export const wallOfFameDeps = {
  storage,
  waitUntilFn: waitUntil,
  sendAdminTelegramAlert,
  timeoutMs: 3000,
};

/**
 * Projects a DB Wall of Fame row to safe public fields (never exposes approval flags or pricing).
 */
export function toPublicWallOfFameEntry(entry: WallOfFameEntry): PublicWallOfFameEntry {
  return {
    id: entry.id,
    name: entry.name,
    role: entry.role ?? null,
    business: entry.business,
    city: entry.city,
    rating: entry.rating,
    shortText: entry.shortText,
    photoFree: entry.photoFree,
    createdAt: entry.createdAt,
  };
}

/**
 * Per-IP rate limiter for public feedback submissions.
 */
export function createWallOfFameLimiter(maxPerWindow = 5): RequestHandler {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: maxPerWindow,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req: any) =>
      Boolean(process.env.TEST_SECRET && req.headers["x-bypass-ratelimit"] === process.env.TEST_SECRET),
    message: { message: "Too many feedback submissions from this IP. Please try again later." },
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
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

function hasHoneypotValue(body: Record<string, unknown> | undefined): boolean {
  if (!body || typeof body !== "object") return false;
  const candidates = [body.website, body.company_website, body.hp, body._hp];
  return candidates.some((val) => typeof val === "string" && val.trim().length > 0);
}

/**
 * Registers public Wall of Fame read and feedback submission endpoints.
 */
export function registerWallOfFameRoutes(
  app: Express,
  limiter: RequestHandler = createWallOfFameLimiter(5)
) {
  app.get("/api/wall-of-fame", async (_req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const rows = await wallOfFameDeps.storage.getApprovedWallOfFameEntries();
      res.json({ entries: rows.map(toPublicWallOfFameEntry) });
    } catch (error) {
      console.error("Failed to fetch approved Wall of Fame entries:", error);
      res.status(500).json({ message: "Unable to load Wall of Fame entries right now." });
    }
  });

  app.post("/api/wall-of-fame", limiter, async (req: any, res) => {
    try {
      if (hasHoneypotValue(req.body)) {
        return res.status(400).json({ message: "Submission rejected." });
      }

      const parsed = insertWallOfFameEntrySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          message: parsed.error.issues[0]?.message || "Please complete all required fields.",
          errors: parsed.error.flatten().fieldErrors,
        });
      }

      const saved = await wallOfFameDeps.storage.createWallOfFameEntry({
        name: parsed.data.name,
        role: parsed.data.role || null,
        business: parsed.data.business,
        city: parsed.data.city,
        rating: parsed.data.rating,
        shortText: parsed.data.shortText,
        orderId: parsed.data.orderId || null,
      });

      trackFunnelEventServer(
        {
          eventName: "wall_feedback_submitted",
          page: "/feedback",
          refId: saved.id,
        },
        wallOfFameDeps.storage
      );

      res.status(201).json({
        success: true,
        id: saved.id,
        approved: false,
        message: "Thank you. Your feedback was received and awaits team review before appearing publicly.",
      });

      const telegramText = [
        "⭐ <b>NEW WALL OF FAME FEEDBACK (Pending Approval)</b>",
        `<b>Name:</b> ${escapeHtml(saved.name)}${saved.role ? ` (${escapeHtml(saved.role)})` : ""}`,
        `<b>Business:</b> ${escapeHtml(saved.business)}`,
        `<b>City:</b> ${escapeHtml(saved.city)}`,
        `<b>Rating:</b> ${saved.rating}/5`,
        `<b>Review:</b> ${escapeHtml(saved.shortText.slice(0, 240))}`,
        `<b>ID:</b> <code>${escapeHtml(saved.id)}</code>`,
      ].join("\n");

      const notifyPromise = withTimeout(
        wallOfFameDeps.sendAdminTelegramAlert(telegramText),
        wallOfFameDeps.timeoutMs,
        "wall-of-fame-telegram"
      ).catch((err) => {
        console.error("Wall of Fame Telegram notification failed:", err instanceof Error ? err.message : String(err));
      });

      try {
        wallOfFameDeps.waitUntilFn(notifyPromise);
      } catch {
        void notifyPromise;
      }
    } catch (error) {
      console.error("Failed to save Wall of Fame feedback:", error);
      res.status(500).json({ message: "Unable to save feedback right now. Please try again." });
    }
  });

  app.get("/api/admin/wall-of-fame", isAuthenticated, isAdmin, async (_req, res) => {
    try {
      const entries = await wallOfFameDeps.storage.getAllWallOfFameEntries();
      res.json({ entries });
    } catch (error) {
      console.error("Failed to fetch admin Wall of Fame entries:", error);
      res.status(500).json({ message: "Unable to fetch Wall of Fame entries." });
    }
  });

  const handleModeration = (decision: "approved" | "rejected"): RequestHandler => async (req, res) => {
    try {
      const id = String(req.params.id || "").trim();
      if (!id) {
        return res.status(400).json({ message: "Entry ID is required." });
      }
      const updated = await wallOfFameDeps.storage.moderateWallOfFameEntry(id, decision);
      if (!updated) {
        return res.status(404).json({ message: "Wall of Fame entry not found." });
      }
      return res.json({ success: true, entry: updated });
    } catch (error) {
      console.error(`Failed to set Wall of Fame entry ${decision}:`, error);
      return res.status(500).json({ message: "Unable to update entry status." });
    }
  };

  app.post("/api/admin/wall-of-fame/:id/approve", isAuthenticated, isAdmin, handleModeration("approved"));
  app.post("/api/admin/wall-of-fame/:id/reject", isAuthenticated, isAdmin, handleModeration("rejected"));
}

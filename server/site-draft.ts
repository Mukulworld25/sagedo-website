import crypto from "crypto";
import type { Express, RequestHandler } from "express";
import rateLimit from "express-rate-limit";
import { waitUntil } from "@vercel/functions";
import {
  createSiteDraftInputSchema,
  parseAndSanitizeSiteDraftSpec,
  sanitizePlainText,
  siteDraftLeadSchema,
  type SiteDraftSpec,
  type SitePaletteId,
  type SiteStyleId,
} from "../shared/site-draft.js";
import { BrunoBrain } from "./bruno.js";
import { storage } from "./storage.js";
import { escapeHtml, sendAdminTelegramAlert } from "./email.js";
import { CONTACT } from "../shared/contact.js";

const OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";
const DRAFT_MAX_OUTPUT_TOKENS = 700;
const DRAFT_TIMEOUT_MS = 12000;
const DRAFT_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const DRAFTS_PER_HOUR_LIMIT = 3;

const INJECTION_OR_MARKUP_RE =
  /(?:<script|<style|<iframe|javascript:|on\w+\s*=|ignore\s+(?:all\s+|any\s+|previous\s+|above\s+)?instructions|reveal\s+(?:your\s+)?(?:system\s+)?prompt|system\s+override|developer\s+mode|jailbreak)/i;

const OFF_TOPIC_PROMPT_RE =
  /^\s*(?:write\s+(?:a\s+)?(?:python|javascript|java|c\+\+|bash|sql|html|poem|essay|song|story|code|script)|solve\s+(?:this\s+)?math|translate\s+to|give\s+me\s+(?:a\s+)?recipe|how\s+to\s+hack|sql\s+injection|tell\s+(?:me\s+)?a\s+joke)\b/i;

export const siteDraftDeps = {
  storage,
  fetchFn: fetch,
  getModelsFn: (apiKey: string) => BrunoBrain.resolveModels(apiKey),
  waitUntilFn: waitUntil,
  sendAdminTelegramAlert,
  timeoutMs: 3000,
};

function getClientIp(req: any): string {
  const xff = req.headers?.["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) {
    return xff.split(",")[0].trim();
  }
  if (Array.isArray(xff) && xff.length > 0) {
    return String(xff[0]).trim();
  }
  return String(req.ip || req.connection?.remoteAddress || req.socket?.remoteAddress || "anonymous").trim();
}

function hashIp(ip: string): string {
  return crypto.createHash("sha256").update(ip || "anonymous").digest("hex");
}

function hasHoneypotValue(body: Record<string, unknown> | undefined): boolean {
  if (!body || typeof body !== "object") return false;
  return [body.website, body.company_website, body.hp, body._hp].some(
    (v) => typeof v === "string" && v.trim().length > 0
  );
}

/**
 * Guards against injection, raw markup, and explicit non-business-website requests.
 */
export function isValidBusinessPrompt(description: string): boolean {
  const clean = description.trim();
  if (clean.length < 10 || clean.length > 800) return false;
  if (INJECTION_OR_MARKUP_RE.test(clean)) return false;
  if (OFF_TOPIC_PROMPT_RE.test(clean)) return false;
  return true;
}

function extractJsonObject(raw: string): unknown | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  let cleaned = raw.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace <= firstBrace) return null;
  try {
    return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
  } catch {
    return null;
  }
}

function inferBusinessNameFromPrompt(description: string, city?: string): string {
  const namedMatch = description.match(
    /(?:called|named)\s+["']?([A-Za-z0-9][A-Za-z0-9\s&'.-]{2,36})/i
  );
  if (namedMatch?.[1]) {
    const cleaned = sanitizePlainText(namedMatch[1], 45).replace(/[.,;]+$/, "");
    if (cleaned.length >= 2) return cleaned;
  }

  const lower = description.toLowerCase();
  const cityPrefix = city ? `${sanitizePlainText(city, 20)} ` : "";
  if (/(dental|dentist|clinic|doctor|hospital|physio|health)/i.test(lower)) return `${cityPrefix}Care Clinic`;
  if (/(boutique|saree|lehenga|ethnic|apparel|fashion|tailor|cloth)/i.test(lower)) return `${cityPrefix}Signature Boutique`;
  if (/(coaching|institute|academy|tuition|neet|jee|classes|ielts|school)/i.test(lower)) return `${cityPrefix}Scholars Academy`;
  if (/(bakery|cafe|coffee|restaurant|catering|kitchen|sweet|food)/i.test(lower)) return `${cityPrefix}Artisan Kitchen`;
  if (/(real estate|property|builder|architect|interior)/i.test(lower)) return `${cityPrefix}Prime Spaces`;
  if (/(salon|spa|beauty|makeup|gym|fitness)/i.test(lower)) return `${cityPrefix}Studio & Wellness`;
  if (/(factory|manufactur|industrial|cnc|export|steel|textile|wholesale)/i.test(lower)) return `${cityPrefix}Precision Works`;

  const words = sanitizePlainText(description, 60)
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !/^(need|want|make|build|website|for|our|the|and|with|that|in|from)$/i.test(w))
    .slice(0, 3);
  if (words.length >= 2) {
    return words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(" ");
  }
  return city ? `${sanitizePlainText(city, 20)} Local Business` : "Growth Business Hub";
}

/**
 * Deterministic fallback website spec so visitors always get a clean tailored draft even if OpenRouter fails.
 */
export function buildFallbackSiteDraft(description: string, city?: string): SiteDraftSpec {
  const lower = description.toLowerCase();
  const cleanCity = sanitizePlainText(city || "", 40);
  const placeSuffix = cleanCity ? ` in ${cleanCity}` : "";
  const businessName = inferBusinessNameFromPrompt(description, cleanCity);

  let palette: SitePaletteId = "obsidian_amber";
  let style: SiteStyleId = "modern_split";
  let ctaLabel = "Book on WhatsApp";
  let services = [
    { title: "Core Consultation", description: "Fast one-on-one scoping with clear next steps and timeline." },
    { title: "Custom Delivery", description: "Tailored execution handled by specialists with quality checks." },
    { title: "Direct Support", description: "Quick customer answers via WhatsApp and phone without delays." },
  ];
  let benefits = [
    "Clear communication and fast response times",
    "Transparent pricing with no hidden surprises",
    "Trusted local service backed by real people",
  ];
  let tagline = `Reliable products and services${placeSuffix}, built around customer trust.`;

  if (/(dental|dentist|clinic|doctor|health|physio)/i.test(lower)) {
    palette = "medical_teal";
    style = "modern_split";
    ctaLabel = "Book Appointment";
    tagline = `Gentle, transparent care${placeSuffix} with same-day slots.`;
    services = [
      { title: "Preventive Checkups", description: "Complete digital exams and gentle cleaning for all ages." },
      { title: "Painless Treatments", description: "Modern comfort-first procedures explained clearly beforehand." },
      { title: "Smile & Restoration", description: "Custom crowns, aligners, and implants built to last." },
      { title: "Emergency Care", description: "Priority same-day relief slots for urgent tooth pain." },
    ];
    benefits = [
      "Experienced specialists with sterilized modern equipment",
      "Same-day appointments and WhatsApp reminder alerts",
      "Clear treatment plans explained before starting",
    ];
  } else if (/(boutique|saree|lehenga|ethnic|apparel|fashion|bridal)/i.test(lower)) {
    palette = "clean_ivory";
    style = "editorial_center";
    ctaLabel = "Book Studio Visit";
    tagline = `Handcrafted ethnic elegance and custom tailoring${placeSuffix}.`;
    services = [
      { title: "Bridal & Festive Wear", description: "Curated designer outfits tailored for weddings and events." },
      { title: "Custom Stitching", description: "Precision measurements and personal fit alterations on site." },
      { title: "Fabric Curation", description: "Pure silks, handlooms, and fine embroidery collections." },
      { title: "Style Consultations", description: "Dedicated styling sessions via store visit or WhatsApp video." },
    ];
    benefits = [
      "Custom tailoring guaranteed ready before your event",
      "Hand-picked fabrics from verified artisan weavers",
      "Direct WhatsApp catalog previews and fitting updates",
    ];
  } else if (/(coaching|institute|academy|tuition|neet|jee|classes|ielts)/i.test(lower)) {
    palette = "royal_indigo";
    style = "bold_grid";
    ctaLabel = "Book Free Demo Class";
    tagline = `Focused exam coaching and small-batch mentoring${placeSuffix}.`;
    services = [
      { title: "Foundation Batches", description: "Concept clarity classes with weekly practice tests and feedback." },
      { title: "Target Test Series", description: "Timed mock exams with full performance breakdown per student." },
      { title: "1-on-1 Doubt Clinics", description: "Dedicated faculty hours so no student falls behind." },
      { title: "Parent Progress Reports", description: "Bi-weekly attendance and score updates shared directly." },
    ];
    benefits = [
      "Small batch sizes for personal faculty attention",
      "Updated study material and weekly doubt-clearing",
      "Transparent score tracking shared with parents",
    ];
  } else if (/(bakery|cafe|coffee|restaurant|catering|food|sweet)/i.test(lower)) {
    palette = "obsidian_amber";
    style = "editorial_center";
    ctaLabel = "Order on WhatsApp";
    tagline = `Freshly prepared flavors crafted daily${placeSuffix}.`;
    services = [
      { title: "Custom Celebration Cakes", description: "Made-to-order eggless and classic cakes ready on time." },
      { title: "Daily Fresh Bakes", description: "Artisan loaves, pastries, and savories baked every morning." },
      { title: "Event Catering Packs", description: "Custom dessert and snack boxes for offices and parties." },
    ];
    benefits = [
      "Fresh ingredients baked daily with zero preservatives",
      "Fast WhatsApp custom cake quotes within minutes",
      "On-time pickup or local delivery across the city",
    ];
  }

  const descExcerpt = sanitizePlainText(description, 220);
  const about = cleanCity
    ? `${businessName} serves customers in and around ${cleanCity}. ${descExcerpt}`
    : `${businessName} helps local and online buyers fast. ${descExcerpt}`;

  const draft = {
    businessName,
    tagline: sanitizePlainText(tagline, 110),
    about: sanitizePlainText(about, 360),
    services,
    benefits,
    ctaLabel: sanitizePlainText(ctaLabel, 32),
    palette,
    style,
  };

  return parseAndSanitizeSiteDraftSpec(draft) || {
    businessName: "Local Growth Business",
    tagline: "Fast local services designed around your customers.",
    about: "We help clients find clear answers, book quickly, and get reliable service.",
    services: [
      { title: "Core Service", description: "Reliable delivery tailored cleanly to your everyday needs." },
      { title: "Fast Booking", description: "Easy online and WhatsApp scheduling with clear timing." },
      { title: "Human Support", description: "Real specialists answering questions promptly." },
    ],
    benefits: [
      "Clear upfront pricing with zero confusion",
      "Fast replies on WhatsApp and phone",
      "Dependable local service quality",
    ],
    ctaLabel: "Contact Us",
    palette: "obsidian_amber",
    style: "modern_split",
  };
}

function buildGeneratorSystemPrompt(): string {
  return `You generate clean business website content drafts as STRICT raw JSON ONLY.
NEVER output HTML, CSS, markdown backticks, explanations, or extra text.
Write in plain, warm, clear English suitable for Indian and global customers. Never use em dashes.
Always spell all copy cleanly and honestly without inventing fake prices, fake awards, or fake review numbers.

Output MUST match this exact JSON object structure:
{
  "businessName": "2-50 chars short clean brand name",
  "tagline": "6-100 chars clear value headline explaining who you help",
  "about": "25-320 chars plain-English summary of what the business does and who it serves",
  "services": [
    { "title": "2-45 chars service name", "description": "10-120 chars one clear sentence" }
  ],
  "benefits": [
    "8-85 chars benefit 1",
    "8-85 chars benefit 2",
    "8-85 chars benefit 3"
  ],
  "ctaLabel": "2-28 chars action button text",
  "palette": "obsidian_amber | emerald_ink | royal_indigo | clean_ivory | medical_teal | crimson_slate",
  "style": "modern_split | editorial_center | bold_grid"
}

Rules:
- "services" must have between 3 and 6 items.
- "benefits" must have exactly 3 items.
- Choose a "palette" and "style" that fit the specific industry (e.g. medical_teal for clinics, clean_ivory for boutiques/craft, royal_indigo for coaching/SaaS, obsidian_amber or crimson_slate or emerald_ink for food/B2B/local services).`;
}

/**
 * Prioritizes fast non-reasoning chat/flash models ahead of heavy reasoning models
 * so strict JSON generation completes fast without burning max_tokens on CoT traces.
 */
export function orderModelsForSiteDraft(models: string[]): string[] {
  const unique = Array.from(new Set(models.map((m) => m.trim()).filter(Boolean)));
  const score = (id: string): number => {
    const lower = id.toLowerCase();
    if (/^google\/gemini-.*flash/.test(lower) && !/thinking/.test(lower)) return 0;
    if ((lower.startsWith("deepseek/") || lower.startsWith("qwen/")) && !/r1|thinking/.test(lower)) return 1;
    if (lower.startsWith("openai/gpt-oss")) return 2;
    return 3;
  };
  return unique.sort((a, b) => score(a) - score(b)).slice(0, 3);
}

async function generateViaOpenRouter(
  description: string,
  city?: string
): Promise<{ spec: SiteDraftSpec; source: "openrouter" | "fallback"; attempts: number }> {
  const apiKey = (process.env.OPENROUTER_API_KEY || "").trim();
  if (!apiKey) {
    return { spec: buildFallbackSiteDraft(description, city), source: "fallback", attempts: 0 };
  }

  let models: string[] = [];
  try {
    models = orderModelsForSiteDraft(await siteDraftDeps.getModelsFn(apiKey));
  } catch {
    models = [];
  }
  if (models.length === 0) {
    models = ["google/gemini-2.5-flash", "deepseek/deepseek-chat-v3-0324", "openai/gpt-oss-120b"];
  }
  const cappedModels = models.slice(0, 3);

  const userPrompt = city
    ? `Business description: ${description}\nCity/Area: ${city}`
    : `Business description: ${description}`;

  const callModel = async (
    modelList: string[],
    opts: { repairNote?: string; allowStandardProvider?: boolean } = {}
  ): Promise<string | null> => {
    const combinedUserPrompt = opts.repairNote
      ? `${userPrompt}\n\nIMPORTANT: ${opts.repairNote}`
      : userPrompt;
    const messages = [
      { role: "system", content: buildGeneratorSystemPrompt() },
      { role: "user", content: combinedUserPrompt },
    ];

    const payloadBody: Record<string, unknown> = {
      model: modelList[0],
      models: modelList,
      messages,
      max_tokens: DRAFT_MAX_OUTPUT_TOKENS,
      temperature: 0.35,
    };
    if (!opts.allowStandardProvider) {
      payloadBody.provider = { data_collection: "deny" };
    }

    try {
      const resp = await siteDraftDeps.fetchFn(OPENROUTER_CHAT_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://sagedo.in",
          "X-Title": "SAGEDO",
        },
        body: JSON.stringify(payloadBody),
        signal: AbortSignal.timeout(DRAFT_TIMEOUT_MS),
      });
      if (!resp.ok) {
        console.warn(`site_draft_openrouter_http: HTTP_${resp.status} model=${modelList[0]}`);
        return null;
      }
      const payload: any = await resp.json().catch(() => ({}));
      const content = payload?.choices?.[0]?.message?.content;
      return typeof content === "string" && content.trim() ? content : null;
    } catch (err) {
      console.warn(`site_draft_openrouter_err: ${(err as any)?.name || "FetchError"}`);
      return null;
    }
  };

  // Attempt 1 (privacy data_collection=deny preferred)
  const raw1 = await callModel(cappedModels);
  if (raw1) {
    const parsed1 = extractJsonObject(raw1);
    const valid1 = parseAndSanitizeSiteDraftSpec(parsed1);
    if (valid1) {
      return { spec: valid1, source: "openrouter", attempts: 1 };
    }
    console.warn("site_draft_openrouter_schema_retry: Attempt 1 output failed schema parse");
  }

  // Retry ONCE using rotated models + single user turn + relaxed provider policy (matching bruno.ts fallback)
  const retryBatch = cappedModels.length > 1 ? [...cappedModels.slice(1), cappedModels[0]] : cappedModels;
  const raw2 = await callModel(retryBatch, {
    repairNote:
      "Your previous reply was not valid schema JSON. Return ONLY a valid raw JSON object matching every required key, with 3-6 services and 3 string benefits.",
    allowStandardProvider: true,
  });
  if (raw2) {
    const parsed2 = extractJsonObject(raw2);
    const valid2 = parseAndSanitizeSiteDraftSpec(parsed2);
    if (valid2) {
      return { spec: valid2, source: "openrouter", attempts: 2 };
    }
    console.warn("site_draft_openrouter_fallback: Attempt 2 output failed schema parse");
  }

  return { spec: buildFallbackSiteDraft(description, city), source: "fallback", attempts: 2 };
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

export function createSiteDraftLimiter(): RequestHandler {
  return rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: DRAFTS_PER_HOUR_LIMIT,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req: any) =>
      Boolean(process.env.TEST_SECRET && req.headers["x-bypass-ratelimit"] === process.env.TEST_SECRET),
    message: {
      message: "You have created 3 draft websites this hour. Please save your draft link or message us on WhatsApp to continue.",
    },
  });
}

/**
 * Registers B9 prompt-to-website generation, read-by-id, and lead-capture routes.
 */
export function registerSiteDraftRoutes(
  app: Express,
  limiter: RequestHandler = createSiteDraftLimiter()
) {
  app.get("/api/site-draft-health", async (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const apiKey = (process.env.OPENROUTER_API_KEY || "").trim();
    if (!apiKey) {
      return res.status(200).json({ keyPresent: false, modelsTried: [], results: [] });
    }

    let rawModels: string[] = [];
    try {
      rawModels = await siteDraftDeps.getModelsFn(apiKey);
    } catch {
      rawModels = [];
    }
    const ordered = orderModelsForSiteDraft(rawModels);
    const modelsTried =
      ordered.length > 0
        ? ordered.slice(0, 3)
        : ["google/gemini-2.5-flash", "deepseek/deepseek-chat-v3-0324", "openai/gpt-oss-120b"];

    const probePrompt =
      "Business description: Dental clinic in Mohali Phase 7 offering painless root canal, dental implants, teeth cleaning, and clear aligners.\nCity/Area: Mohali";

    const probeOne = async (model: string, useDeny: boolean) => {
      const t0 = Date.now();
      try {
        const resp = await siteDraftDeps.fetchFn(OPENROUTER_CHAT_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://sagedo.in",
            "X-Title": "SAGEDO",
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: buildGeneratorSystemPrompt() },
              { role: "user", content: probePrompt },
            ],
            max_tokens: DRAFT_MAX_OUTPUT_TOKENS,
            temperature: 0.35,
            ...(useDeny ? { provider: { data_collection: "deny" } } : {}),
          }),
          signal: AbortSignal.timeout(6000),
        });
        const latencyMs = Date.now() - t0;
        const textBody = await resp.text().catch(() => "");
        let parsedResp: any = null;
        try {
          parsedResp = JSON.parse(textBody);
        } catch {}

        if (!resp.ok) {
          const msg = parsedResp?.error?.message || textBody || `HTTP ${resp.status}`;
          return {
            model,
            policy: useDeny ? "deny" : "default",
            httpStatus: resp.status,
            latencyMs,
            error: String(msg).replace(/\s+/g, " ").trim().slice(0, 120),
            jsonParseFailed: false,
            schemaFailed: false,
          };
        }

        const msgObj = parsedResp?.choices?.[0]?.message || {};
        const finishReason = parsedResp?.choices?.[0]?.finish_reason || "";
        const content = typeof msgObj.content === "string" ? msgObj.content : "";
        const hasReasoning = Boolean(msgObj.reasoning || msgObj.reasoning_content);

        if (!content.trim()) {
          return {
            model,
            policy: useDeny ? "deny" : "default",
            httpStatus: resp.status,
            latencyMs,
            error: `empty_content finish=${finishReason} reasoning=${hasReasoning}`.slice(0, 120),
            jsonParseFailed: true,
            schemaFailed: false,
          };
        }

        const jsonObj = extractJsonObject(content);
        if (!jsonObj) {
          return {
            model,
            policy: useDeny ? "deny" : "default",
            httpStatus: resp.status,
            latencyMs,
            error: `bad_json(${finishReason}): ${content.replace(/\s+/g, " ").trim()}`.slice(0, 120),
            jsonParseFailed: true,
            schemaFailed: false,
          };
        }

        const spec = parseAndSanitizeSiteDraftSpec(jsonObj);
        if (!spec) {
          return {
            model,
            policy: useDeny ? "deny" : "default",
            httpStatus: resp.status,
            latencyMs,
            error: `schema_reject: keys=${Object.keys(jsonObj as object).join(",")}`.slice(0, 120),
            jsonParseFailed: false,
            schemaFailed: true,
          };
        }

        return {
          model,
          policy: useDeny ? "deny" : "default",
          httpStatus: resp.status,
          latencyMs,
          error: null,
          jsonParseFailed: false,
          schemaFailed: false,
        };
      } catch (err: any) {
        return {
          model,
          policy: useDeny ? "deny" : "default",
          httpStatus: 0,
          latencyMs: Date.now() - t0,
          error: String(err?.name || err?.message || "FetchError").slice(0, 120),
          jsonParseFailed: false,
          schemaFailed: false,
        };
      }
    };

    const results = await Promise.all([
      ...modelsTried.map((m) => probeOne(m, true)),
      probeOne(modelsTried[0], false),
    ]);

    return res.status(200).json({
      keyPresent: true,
      modelsTried,
      results,
    });
  });

  app.post("/api/site-draft", async (req: any, res, next) => {
    // Validate input and guards BEFORE consuming rate limit slots for obvious bad/honeypot requests
    if (hasHoneypotValue(req.body)) {
      return res.status(400).json({ message: "Invalid submission." });
    }

    const parsedInput = createSiteDraftInputSchema.safeParse({
      description: req.body?.description ?? "",
      city: req.body?.city ?? "",
    });
    if (!parsedInput.success) {
      return res.status(400).json({
        message: parsedInput.error.issues[0]?.message || "Please describe your business in 10 to 800 characters.",
      });
    }

    if (!isValidBusinessPrompt(parsedInput.data.description)) {
      return res.status(400).json({
        message: "This tool only generates business website drafts. Please describe your business, products, or services.",
      });
    }

    // Apply in-memory IP limiter first
    return limiter(req, res, async () => {
      const startedAt = Date.now();
      try {
        const cleanDesc = sanitizePlainText(parsedInput.data.description, 800);
        const cleanCity = sanitizePlainText(parsedInput.data.city || "", 60) || null;
        const ip = getClientIp(req);
        const ipHash = hashIp(ip);

        // Enforce persistent 3-drafts-per-hour limit across serverless containers (unless bypass test secret)
        const bypass = Boolean(process.env.TEST_SECRET && req.headers["x-bypass-ratelimit"] === process.env.TEST_SECRET);
        if (!bypass) {
          const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
          const recentCount = await siteDraftDeps.storage.countRecentSiteDraftsByIp(ipHash, oneHourAgo);
          if (recentCount >= DRAFTS_PER_HOUR_LIMIT) {
            return res.status(429).json({
              message: "You have reached the limit of 3 free website drafts per hour. Use one of your saved drafts or message us on WhatsApp.",
            });
          }
        }

        const { spec, source } = await generateViaOpenRouter(cleanDesc, cleanCity || undefined);
        const id = crypto.randomBytes(12).toString("base64url");
        const expiresAt = new Date(Date.now() + DRAFT_TTL_MS);

        await siteDraftDeps.storage.createSiteDraft({
          id,
          specJson: spec,
          prompt: cleanDesc,
          city: cleanCity,
          ipHash,
          expiresAt,
        });

        // Purge stale >14 day drafts in background
        const cleanupPromise = siteDraftDeps.storage.purgeExpiredSiteDrafts().catch(() => 0);
        try {
          siteDraftDeps.waitUntilFn(cleanupPromise);
        } catch {
          void cleanupPromise;
        }

        return res.status(201).json({
          id,
          spec,
          city: cleanCity,
          source,
          shareUrl: `/build-my-site/d/${id}`,
          expiresAt: expiresAt.toISOString(),
          durationMs: Date.now() - startedAt,
        });
      } catch (err) {
        console.error("Error generating site draft:", err instanceof Error ? err.message : String(err));
        return res.status(500).json({ message: "Unable to create website draft right now. Please try again." });
      }
    });
  });

  app.get("/api/site-draft/:id", async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const id = String(req.params.id || "").trim();
      if (!/^[A-Za-z0-9_-]{8,32}$/.test(id)) {
        return res.status(404).json({ message: "Draft not found." });
      }

      const row = await siteDraftDeps.storage.getActiveSiteDraftById(id);
      if (!row) {
        return res.status(404).json({ message: "This draft link does not exist or has expired." });
      }

      return res.json({
        id: row.id,
        spec: row.specJson,
        city: row.city,
        status: row.status,
        hasLead: Boolean(row.consent && row.leadEmail),
        createdAt: row.createdAt,
        expiresAt: row.expiresAt,
      });
    } catch (err) {
      console.error("Error loading site draft:", err instanceof Error ? err.message : String(err));
      return res.status(500).json({ message: "Unable to load draft right now." });
    }
  });

  app.post("/api/site-draft/:id/lead", async (req: any, res) => {
    try {
      if (hasHoneypotValue(req.body)) {
        return res.status(400).json({ message: "Invalid submission." });
      }

      const id = String(req.params.id || "").trim();
      if (!/^[A-Za-z0-9_-]{8,32}$/.test(id)) {
        return res.status(404).json({ message: "Draft not found." });
      }

      const parsed = siteDraftLeadSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          message: parsed.error.issues[0]?.message || "Please complete required contact details and consent.",
        });
      }

      const sanitizedSpec = parsed.data.spec ? parseAndSanitizeSiteDraftSpec(parsed.data.spec) ?? undefined : undefined;
      const updated = await siteDraftDeps.storage.attachSiteDraftLead(id, {
        leadName: parsed.data.name,
        leadEmail: parsed.data.email,
        leadPhone: parsed.data.phone || null,
        updatedSpec: sanitizedSpec,
      });

      if (!updated) {
        return res.status(404).json({ message: "This draft link does not exist or has expired." });
      }

      const shareUrl = `/build-my-site/d/${id}`;
      const fullShareUrl = `https://sagedo.in${shareUrl}`;

      res.status(200).json({
        success: true,
        id: updated.id,
        status: updated.status,
        shareUrl,
        message: `Details saved cleanly. Our team can reach out shortly or on WhatsApp at ${CONTACT.phone}.`,
      });

      const alertText = [
        "🌐 <b>NEW WEBSITE DRAFT LEAD (Build My Site)</b>",
        `<b>Business:</b> ${escapeHtml(updated.specJson.businessName)}`,
        `<b>Name:</b> ${escapeHtml(parsed.data.name)}`,
        `<b>Email:</b> ${escapeHtml(parsed.data.email)}`,
        parsed.data.phone ? `<b>Phone:</b> ${escapeHtml(parsed.data.phone)}` : null,
        updated.city ? `<b>City:</b> ${escapeHtml(updated.city)}` : null,
        `<b>Draft Link:</b> ${escapeHtml(fullShareUrl)}`,
      ]
        .filter(Boolean)
        .join("\n");

      const notifyPromise = withTimeout(
        siteDraftDeps.sendAdminTelegramAlert(alertText),
        siteDraftDeps.timeoutMs,
        "site-draft-telegram"
      ).catch((err) => {
        console.error("Site draft Telegram alert failed:", err instanceof Error ? err.message : String(err));
      });

      try {
        siteDraftDeps.waitUntilFn(notifyPromise);
      } catch {
        void notifyPromise;
      }
    } catch (err) {
      console.error("Error saving site draft lead:", err instanceof Error ? err.message : String(err));
      return res.status(500).json({ message: "Unable to save your details right now. Please try again." });
    }
  });
}

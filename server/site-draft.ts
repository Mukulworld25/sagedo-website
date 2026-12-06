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
import { trackFunnelEventServer } from "./funnel.js";
import { escapeHtml, sendAdminTelegramAlert } from "./email.js";
import { CONTACT } from "../shared/contact.js";

const OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models";
const OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";
const DRAFT_MAX_OUTPUT_TOKENS = 700;
const FALLBACK_THINKING_MAX_TOKENS = 1400;
const PER_MODEL_TIMEOUT_MS = 6000;
const TOTAL_AI_BUDGET_MS = 8000;
const DRAFT_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

let cachedFastModels: string[] | null = null;
let cachedFastModelsKey: string | null = null;

/**
 * Resolves up to 3 fast non-reasoning flash models from OpenRouter (falling back cleanly to Bruno's model resolver).
 */
export async function resolveFastSiteDraftModels(apiKey: string): Promise<string[]> {
  if (cachedFastModels && cachedFastModels.length > 0 && cachedFastModelsKey === apiKey) {
    return cachedFastModels;
  }

  try {
    const res = await siteDraftDeps.fetchFn(OPENROUTER_MODELS_URL, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": "https://sagedo.in",
        "X-Title": "SAGEDO",
      },
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const payload: any = await res.json().catch(() => ({}));
      const list: any[] = Array.isArray(payload?.data) ? payload.data : [];
      const fastFlash = list
        .filter((m) => {
          const id = String(m?.id || "");
          if (!id || /(?:batch|thinking|r1|vision|embed|audio|image|whisper|tts|:free)/i.test(id)) {
            return false;
          }
          const outMods = m?.architecture?.output_modalities;
          if (Array.isArray(outMods) && !outMods.includes("text")) return false;
          const reasoningCost = Number(m?.pricing?.internal_reasoning ?? 0);
          if (Number.isFinite(reasoningCost) && reasoningCost > 0) return false;
          return /^(?:deepseek\/deepseek-.*flash|qwen\/qwen.*flash|~?z-ai\/glm.*flash|google\/gemini-2\..*flash)/i.test(id);
        })
        .sort((a, b) => Number(b?.created || 0) - Number(a?.created || 0))
        .map((m) => String(m.id).trim());

      const uniqueFast = Array.from(new Set(fastFlash)).slice(0, 3);
      if (uniqueFast.length > 0) {
        cachedFastModels = uniqueFast;
        cachedFastModelsKey = apiKey;
        return uniqueFast;
      }
    }
  } catch {}

  return BrunoBrain.resolveModels(apiKey);
}
const DRAFTS_PER_HOUR_LIMIT = 3;

const INJECTION_OR_MARKUP_RE =
  /(?:<script|<style|<iframe|javascript:|on\w+\s*=|ignore\s+(?:all\s+|any\s+|previous\s+|above\s+)?instructions|reveal\s+(?:your\s+)?(?:system\s+)?prompt|system\s+override|developer\s+mode|jailbreak)/i;

const OFF_TOPIC_PROMPT_RE =
  /^\s*(?:write\s+(?:a\s+)?(?:python|javascript|java|c\+\+|bash|sql|html|poem|essay|song|story|code|script)|solve\s+(?:this\s+)?math|translate\s+to|give\s+me\s+(?:a\s+)?recipe|how\s+to\s+hack|sql\s+injection|tell\s+(?:me\s+)?a\s+joke)\b/i;

export const siteDraftDeps = {
  storage,
  fetchFn: fetch,
  getModelsFn: (apiKey: string) => resolveFastSiteDraftModels(apiKey),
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
    // Fallback: scan balanced JSON object in case commentary with extra braces followed the JSON
    let depth = 0;
    let inString = false;
    let escape = false;
    for (let i = firstBrace; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (escape) {
        escape = false;
        continue;
      }
      if (ch === "\\" && inString) {
        escape = true;
        continue;
      }
      if (ch === "\"") {
        inString = !inString;
        continue;
      }
      if (!inString) {
        if (ch === "{") depth += 1;
        else if (ch === "}") {
          depth -= 1;
          if (depth === 0) {
            try {
              return JSON.parse(cleaned.slice(firstBrace, i + 1));
            } catch {
              return null;
            }
          }
        }
      }
    }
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
 * Prioritizes fast non-reasoning flash/chat models ahead of thinking models so
 * strict JSON completes cleanly well under the 5s p50 target.
 */
export function orderModelsForSiteDraft(models: string[]): string[] {
  const unique = Array.from(new Set(models.map((m) => m.trim()).filter(Boolean)));
  const score = (id: string): number => {
    const lower = id.toLowerCase();
    if (
      /(?:glm.*flash|deepseek.*flash|qwen.*flash|gemini-2\..*flash)/i.test(lower) &&
      !/thinking|r1|batch|vision/i.test(lower)
    ) {
      return 0;
    }
    if ((lower.startsWith("deepseek/") || lower.startsWith("qwen/")) && !/r1|thinking/i.test(lower)) {
      return 1;
    }
    if (/^google\/gemini-.*flash/i.test(lower) && !/thinking/.test(lower)) {
      return 2;
    }
    if (lower.startsWith("openai/gpt-oss")) return 3;
    return 4;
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

  const aiBudgetStart = Date.now();
  let models: string[] = [];
  try {
    models = orderModelsForSiteDraft(await siteDraftDeps.getModelsFn(apiKey));
  } catch {
    models = [];
  }
  if (models.length === 0) {
    models = ["~z-ai/glm-flash-latest", "google/gemini-3.8-flash", "openai/gpt-oss-120b"];
  }
  const cappedModels = models.slice(0, 3);

  const userPrompt = city
    ? `Business description: ${description}\nCity/Area: ${city}`
    : `Business description: ${description}`;

  const callSingleModel = async (
    modelId: string,
    slotModels: string[],
    opts: { timeoutMs: number; maxTokens: number; allowStandardProvider: boolean; repairNote?: string }
  ): Promise<string | null> => {
    const combinedUserPrompt = opts.repairNote
      ? `${userPrompt}\n\nIMPORTANT: ${opts.repairNote}`
      : userPrompt;
    const messages = [
      { role: "system", content: buildGeneratorSystemPrompt() },
      { role: "user", content: combinedUserPrompt },
    ];

    const payloadBody: Record<string, unknown> = {
      model: modelId,
      models: slotModels,
      messages,
      max_tokens: opts.maxTokens,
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
        signal: AbortSignal.timeout(opts.timeoutMs),
      });
      if (!resp.ok) {
        console.warn(`site_draft_openrouter_http: HTTP_${resp.status} model=${modelId}`);
        return null;
      }
      const payload: any = await resp.json().catch(() => ({}));
      const content = payload?.choices?.[0]?.message?.content;
      return typeof content === "string" && content.trim() ? content : null;
    } catch (err) {
      console.warn(`site_draft_openrouter_err: ${(err as any)?.name || "FetchError"} model=${modelId}`);
      return null;
    }
  };

  let attempts = 0;
  for (let i = 0; i < cappedModels.length; i++) {
    const remainingBudget = TOTAL_AI_BUDGET_MS - (Date.now() - aiBudgetStart);
    if (remainingBudget <= 250) {
      break;
    }

    const currentModel = cappedModels[i];
    const slotTimeoutMs = Math.min(PER_MODEL_TIMEOUT_MS, remainingBudget);
    const isThinkingCandidate = /(?:gpt-oss|gemini-3\.)/i.test(currentModel);
    attempts += 1;

    const raw = await callSingleModel(currentModel, cappedModels.slice(i), {
      timeoutMs: slotTimeoutMs,
      maxTokens: isThinkingCandidate && i > 0 ? FALLBACK_THINKING_MAX_TOKENS : DRAFT_MAX_OUTPUT_TOKENS,
      allowStandardProvider: i > 0,
      repairNote:
        i > 0
          ? "Return ONLY a valid raw JSON object matching every required key, with 3-6 services and 3 string benefits."
          : undefined,
    });

    if (raw) {
      const parsed = extractJsonObject(raw);
      const valid = parseAndSanitizeSiteDraftSpec(parsed);
      if (valid) {
        return { spec: valid, source: "openrouter", attempts };
      }
      console.warn(`site_draft_openrouter_schema_skip: model=${currentModel}`);
    }
  }

  return { spec: buildFallbackSiteDraft(description, city), source: "fallback", attempts };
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

        trackFunnelEventServer(
          { eventName: "draft_started", page: "/build-my-site" },
          siteDraftDeps.storage
        );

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

        trackFunnelEventServer(
          { eventName: "draft_completed", page: "/build-my-site", refId: id },
          siteDraftDeps.storage
        );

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

      trackFunnelEventServer(
        { eventName: "draft_lead_submitted", page: "/build-my-site", refId: id },
        siteDraftDeps.storage
      );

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

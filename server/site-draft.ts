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

const OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";
const DRAFT_MAX_OUTPUT_TOKENS = 700;
const REPAIR_MAX_OUTPUT_TOKENS = 1000;
const PER_MODEL_TIMEOUT_MS = 5000;
const TOTAL_AI_BUDGET_MS = 8000;
const DRAFT_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const DRAFTS_PER_HOUR_LIMIT = 3;

export const PINNED_SITE_DRAFT_MODELS = [
  "~z-ai/glm-flash-latest",
  "deepseek/deepseek-v4.1-flash",
  "qwen/qwen3.8-flash",
] as const;

const VALID_PALETTES = new Set<string>([
  "obsidian_amber",
  "emerald_ink",
  "royal_indigo",
  "clean_ivory",
  "medical_teal",
  "crimson_slate",
]);

const VALID_STYLES = new Set<string>([
  "modern_split",
  "editorial_center",
  "bold_grid",
]);

const INJECTION_OR_MARKUP_RE =
  /(?:<script|<style|<iframe|javascript:|on\w+\s*=|ignore\s+(?:all\s+|any\s+|previous\s+|above\s+)?instructions|reveal\s+(?:your\s+)?(?:system\s+)?prompt|system\s+override|developer\s+mode|jailbreak)/i;

const OFF_TOPIC_PROMPT_RE =
  /^\s*(?:write\s+(?:a\s+)?(?:python|javascript|java|c\+\+|bash|sql|html|poem|essay|song|story|code|script)|solve\s+(?:this\s+)?math|translate\s+to|give\s+me\s+(?:a\s+)?recipe|how\s+to\s+hack|sql\s+injection|tell\s+(?:me\s+)?a\s+joke)\b/i;

export const siteDraftDeps = {
  storage,
  fetchFn: fetch,
  pinnedModels: [...PINNED_SITE_DRAFT_MODELS] as string[],
  getModelsFn: async (_apiKey: string) => [...PINNED_SITE_DRAFT_MODELS] as string[],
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

function tryParseJsonRelaxed(candidate: string): unknown | null {
  try {
    return JSON.parse(candidate);
  } catch {
    // Handle harmless trailing commas before closing object/array braces
    const noTrailingCommas = candidate.replace(/,\s*([}\]])/g, "$1");
    try {
      return JSON.parse(noTrailingCommas);
    } catch {
      return null;
    }
  }
}

function extractJsonObject(raw: string): unknown | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  let cleaned = raw.trim();

  // Extract fenced JSON block even if surrounded by intro/outro prose
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    cleaned = fenceMatch[1].trim();
  }

  const direct = tryParseJsonRelaxed(cleaned);
  if (direct && typeof direct === "object") {
    return Array.isArray(direct) ? direct[0] ?? null : direct;
  }

  const firstBrace = cleaned.indexOf("{");
  if (firstBrace === -1) return null;

  const lastBrace = cleaned.lastIndexOf("}");
  if (lastBrace > firstBrace) {
    const sliced = tryParseJsonRelaxed(cleaned.slice(firstBrace, lastBrace + 1));
    if (sliced) return sliced;
  }

  // Fallback: scan balanced JSON object when commentary with extra braces follows the JSON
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
          const balanced = tryParseJsonRelaxed(cleaned.slice(firstBrace, i + 1));
          if (balanced) return balanced;
          return null;
        }
      }
    }
  }
  return null;
}

function normalizeEnumSlug(raw: unknown, allowed: Set<string>, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const normalized = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return allowed.has(normalized) ? normalized : fallback;
}

/**
 * Unwraps common LLM wrapper keys and aliases before strict schema validation.
 */
function normalizeDraftCandidate(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const unwrapped = Array.isArray(raw) ? raw[0] : raw;
  if (!unwrapped || typeof unwrapped !== "object") return raw;

  const obj = unwrapped as Record<string, unknown>;
  const root =
    (obj.draft && typeof obj.draft === "object" ? obj.draft : null) ??
    (obj.website && typeof obj.website === "object" ? obj.website : null) ??
    (obj.site && typeof obj.site === "object" ? obj.site : null) ??
    (obj.data && typeof obj.data === "object" ? obj.data : null) ??
    obj;

  const src = root as Record<string, unknown>;
  const rawServices = Array.isArray(src.services ?? src.offerings ?? src.features)
    ? ((src.services ?? src.offerings ?? src.features) as unknown[])
    : [];
  const rawBenefits = Array.isArray(src.benefits ?? src.highlights ?? src.reasons)
    ? ((src.benefits ?? src.highlights ?? src.reasons) as unknown[])
    : [];

  const rawCta = src.ctaLabel ?? src.cta_label ?? src.cta;
  const ctaStr =
    typeof rawCta === "string"
      ? rawCta
      : rawCta && typeof rawCta === "object"
        ? (rawCta as any).label ?? (rawCta as any).text ?? (rawCta as any).title ?? "Contact Us"
        : "Contact Us";

  return {
    businessName: src.businessName ?? src.business_name ?? src.brandName ?? src.name ?? src.title,
    tagline: src.tagline ?? src.headline ?? src.subtitle ?? src.subheadline,
    about: src.about ?? src.description ?? src.summary ?? src.overview,
    services: rawServices.slice(0, 6).map((item) => {
      if (typeof item === "string") {
        const clean = item.trim();
        return { title: clean.slice(0, 45), description: clean };
      }
      if (!item || typeof item !== "object") return item;
      const s = item as Record<string, unknown>;
      return {
        title: s.title ?? s.name ?? s.heading ?? s.service,
        description: s.description ?? s.desc ?? s.summary ?? s.detail ?? s.text,
      };
    }),
    benefits: rawBenefits.slice(0, 3),
    ctaLabel: ctaStr,
    palette: normalizeEnumSlug(src.palette ?? src.colorPalette, VALID_PALETTES, "obsidian_amber"),
    style: normalizeEnumSlug(src.style ?? src.layout ?? src.layoutStyle, VALID_STYLES, "modern_split"),
  };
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
): Promise<{
  spec: SiteDraftSpec;
  source: "openrouter" | "fallback";
  attempts: number;
  modelUsed?: string;
}> {
  const apiKey = (process.env.OPENROUTER_API_KEY || "").trim();
  if (!apiKey) {
    return { spec: buildFallbackSiteDraft(description, city), source: "fallback", attempts: 0 };
  }

  const aiBudgetStart = Date.now();
  const cappedModels = (
    siteDraftDeps.pinnedModels.length > 0 ? siteDraftDeps.pinnedModels : [...PINNED_SITE_DRAFT_MODELS]
  )
    .filter((id) => !/(?:gemini-3\.8-flash|gpt-oss-120b)/i.test(id))
    .slice(0, 3);

  const userPrompt = city
    ? `Business description: ${description}\nCity/Area: ${city}`
    : `Business description: ${description}`;

  const tryExtractValid = (raw: string | null): SiteDraftSpec | null => {
    if (!raw) return null;
    const parsed = extractJsonObject(raw);
    if (!parsed) return null;
    const normalized = normalizeDraftCandidate(parsed);
    return parseAndSanitizeSiteDraftSpec(normalized);
  };

  const callSingleModel = async (
    modelId: string,
    opts: { timeoutMs: number; maxTokens: number; allowStandardProvider: boolean; customUserPrompt?: string }
  ): Promise<{ content: string | null; finishReason: string }> => {
    const messages = [
      { role: "system", content: buildGeneratorSystemPrompt() },
      { role: "user", content: opts.customUserPrompt ?? userPrompt },
    ];

    const payloadBody: Record<string, unknown> = {
      model: modelId,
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
        return { content: null, finishReason: `http_${resp.status}` };
      }
      const payload: any = await resp.json().catch(() => ({}));
      const finishReason = String(payload?.choices?.[0]?.finish_reason || "");
      const content = payload?.choices?.[0]?.message?.content;
      return {
        content: typeof content === "string" && content.trim() ? content : null,
        finishReason,
      };
    } catch (err) {
      console.warn(`site_draft_openrouter_err: ${(err as any)?.name || "FetchError"} model=${modelId}`);
      return { content: null, finishReason: "fetch_error" };
    }
  };

  let attempts = 0;
  let brokenCandidate: { modelId: string; raw: string; finishReason: string } | null = null;

  for (let i = 0; i < cappedModels.length; i++) {
    const remainingBudget = TOTAL_AI_BUDGET_MS - (Date.now() - aiBudgetStart);
    if (remainingBudget <= 250) {
      break;
    }

    const currentModel = cappedModels[i];
    const slotTimeoutMs = Math.min(PER_MODEL_TIMEOUT_MS, remainingBudget);
    const slotStart = Date.now();
    attempts += 1;

    const { content: raw, finishReason } = await callSingleModel(currentModel, {
      timeoutMs: slotTimeoutMs,
      maxTokens: DRAFT_MAX_OUTPUT_TOKENS,
      allowStandardProvider: i > 0,
    });

    const valid = tryExtractValid(raw);
    if (valid) {
      console.info(
        `site_draft_openrouter_ok: model=${currentModel} latencyMs=${Date.now() - slotStart} attempts=${attempts} repaired=false`
      );
      return { spec: valid, source: "openrouter", attempts, modelUsed: currentModel };
    }

    if (raw) {
      console.warn(`site_draft_openrouter_schema_skip: model=${currentModel} finish=${finishReason}`);
      brokenCandidate = { modelId: currentModel, raw, finishReason };

      // Fast repair pass before giving up on a responsive model
      const repairBudget = TOTAL_AI_BUDGET_MS - (Date.now() - aiBudgetStart);
      if (repairBudget >= 2200) {
        const repairStart = Date.now();
        attempts += 1;
        const { content: repairedRaw } = await callSingleModel(currentModel, {
          timeoutMs: Math.min(PER_MODEL_TIMEOUT_MS, repairBudget),
          maxTokens: finishReason === "length" ? REPAIR_MAX_OUTPUT_TOKENS : DRAFT_MAX_OUTPUT_TOKENS,
          allowStandardProvider: i > 0,
          customUserPrompt: `${userPrompt}\n\nIMPORTANT: Your previous draft was incomplete or invalid JSON. Return ONLY a complete raw JSON object with keys businessName, tagline, about, services (3-6 items with title and description), benefits (exactly 3 concise strings), ctaLabel, palette, and style.\n\nPrevious output to repair:\n${raw.slice(0, 1200)}`,
        });
        const repairedValid = tryExtractValid(repairedRaw);
        if (repairedValid) {
          console.info(
            `site_draft_openrouter_ok: model=${currentModel} latencyMs=${Date.now() - repairStart} attempts=${attempts} repaired=true`
          );
          return { spec: repairedValid, source: "openrouter", attempts, modelUsed: currentModel };
        }
      }
    }
  }

  // Final repair attempt on the second pinned model if first emitted broken text and no fallback answered
  if (brokenCandidate && cappedModels.length > 1) {
    const finalBudget = TOTAL_AI_BUDGET_MS - (Date.now() - aiBudgetStart);
    if (finalBudget >= 2200) {
      const repairModel = cappedModels[1];
      const repairStart = Date.now();
      attempts += 1;
      const { content: repairedRaw } = await callSingleModel(repairModel, {
        timeoutMs: Math.min(PER_MODEL_TIMEOUT_MS, finalBudget),
        maxTokens: REPAIR_MAX_OUTPUT_TOKENS,
        allowStandardProvider: true,
        customUserPrompt: `${userPrompt}\n\nIMPORTANT: Repair and complete this draft into STRICT raw JSON matching all required keys.\n\nPartial output:\n${brokenCandidate.raw.slice(0, 1200)}`,
      });
      const repairedValid = tryExtractValid(repairedRaw);
      if (repairedValid) {
        console.info(
          `site_draft_openrouter_ok: model=${repairModel} latencyMs=${Date.now() - repairStart} attempts=${attempts} repaired=true`
        );
        return { spec: repairedValid, source: "openrouter", attempts, modelUsed: repairModel };
      }
    }
  }

  console.warn(`site_draft_openrouter_fallback: totalMs=${Date.now() - aiBudgetStart} attempts=${attempts}`);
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
  app.get("/api/site-draft-health", async (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const apiKey = (process.env.OPENROUTER_API_KEY || "").trim();
    if (!apiKey) {
      return res.status(200).json({ keyPresent: false, results: [] });
    }

    const clinicPrompt =
      "Business description: Dental clinic in Mohali Phase 7 offering painless root canal, dental implants, teeth cleaning, and clear aligners.\nCity/Area: Mohali";
    const boutiquePrompt =
      "Business description: Handcrafted bridal and ethnic wear boutique in Chandigarh Sector 17 specializing in bespoke lehengas, handloom sarees, custom tailoring, and trousseau consultations.\nCity/Area: Chandigarh";
    const coachingPrompt =
      "Business description: NEET and JEE coaching institute in Panchkula Sector 11 with small batches, weekly mock tests, and daily doubt sessions.\nCity/Area: Panchkula";

    const probeModel = async (opts: {
      model: string;
      promptType: "clinic" | "boutique" | "coaching";
      prompt: string;
      useDeny: boolean;
      maxTokens: number;
    }) => {
      const t0 = Date.now();
      try {
        const body: Record<string, unknown> = {
          model: opts.model,
          messages: [
            { role: "system", content: buildGeneratorSystemPrompt() },
            { role: "user", content: opts.prompt },
          ],
          max_tokens: opts.maxTokens,
          temperature: 0.35,
          ...(opts.useDeny ? { provider: { data_collection: "deny" } } : {}),
        };
        const resp = await siteDraftDeps.fetchFn(OPENROUTER_CHAT_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://sagedo.in",
            "X-Title": "SAGEDO",
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(PER_MODEL_TIMEOUT_MS),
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
            model: opts.model,
            policy: opts.useDeny ? "deny" : "default",
            promptType: opts.promptType,
            maxTokens: opts.maxTokens,
            httpStatus: resp.status,
            latencyMs,
            error: String(msg).replace(/\s+/g, " ").trim().slice(0, 120),
            jsonParseFailed: false,
            schemaFailed: false,
          };
        }

        const msgObj = parsedResp?.choices?.[0]?.message || {};
        const finishReason = String(parsedResp?.choices?.[0]?.finish_reason || "");
        const content = typeof msgObj.content === "string" ? msgObj.content : "";
        if (!content.trim()) {
          return {
            model: opts.model,
            policy: opts.useDeny ? "deny" : "default",
            promptType: opts.promptType,
            maxTokens: opts.maxTokens,
            httpStatus: resp.status,
            latencyMs,
            error: `empty finish=${finishReason}`.slice(0, 120),
            jsonParseFailed: true,
            schemaFailed: false,
          };
        }

        const jsonObj = extractJsonObject(content);
        if (!jsonObj) {
          return {
            model: opts.model,
            policy: opts.useDeny ? "deny" : "default",
            promptType: opts.promptType,
            maxTokens: opts.maxTokens,
            httpStatus: resp.status,
            latencyMs,
            error: `bad_json(${finishReason}): ${content.replace(/\s+/g, " ").trim()}`.slice(0, 120),
            jsonParseFailed: true,
            schemaFailed: false,
          };
        }

        const normalized = normalizeDraftCandidate(jsonObj);
        const spec = parseAndSanitizeSiteDraftSpec(normalized);
        if (!spec) {
          return {
            model: opts.model,
            policy: opts.useDeny ? "deny" : "default",
            promptType: opts.promptType,
            maxTokens: opts.maxTokens,
            httpStatus: resp.status,
            latencyMs,
            error: `schema_reject(${finishReason}): keys=${Object.keys(jsonObj as object).join(",")}`.slice(0, 120),
            jsonParseFailed: false,
            schemaFailed: true,
          };
        }

        return {
          model: opts.model,
          policy: opts.useDeny ? "deny" : "default",
          promptType: opts.promptType,
          maxTokens: opts.maxTokens,
          httpStatus: resp.status,
          latencyMs,
          error: null,
          jsonParseFailed: false,
          schemaFailed: false,
        };
      } catch (err: any) {
        return {
          model: opts.model,
          policy: opts.useDeny ? "deny" : "default",
          promptType: opts.promptType,
          maxTokens: opts.maxTokens,
          httpStatus: 0,
          latencyMs: Date.now() - t0,
          error: String(err?.name || err?.message || "FetchError").slice(0, 120),
          jsonParseFailed: false,
          schemaFailed: false,
        };
      }
    };

    const probes = [
      probeModel({ model: "~z-ai/glm-flash-latest", promptType: "clinic", prompt: clinicPrompt, useDeny: false, maxTokens: 700 }),
      probeModel({ model: "~z-ai/glm-flash-latest", promptType: "coaching", prompt: coachingPrompt, useDeny: true, maxTokens: 700 }),
      probeModel({ model: "mistralai/mistral-small-2603", promptType: "boutique", prompt: boutiquePrompt, useDeny: true, maxTokens: 700 }),
      probeModel({ model: "mistralai/mistral-small-2603", promptType: "boutique", prompt: boutiquePrompt, useDeny: false, maxTokens: 700 }),
      probeModel({ model: "openai/gpt-4.1-mini", promptType: "boutique", prompt: boutiquePrompt, useDeny: true, maxTokens: 700 }),
      probeModel({ model: "openai/gpt-4.1-mini", promptType: "boutique", prompt: boutiquePrompt, useDeny: false, maxTokens: 700 }),
      probeModel({ model: "openai/gpt-4.1-nano", promptType: "boutique", prompt: boutiquePrompt, useDeny: false, maxTokens: 700 }),
      probeModel({ model: "deepseek/deepseek-chat-v3-0324", promptType: "boutique", prompt: boutiquePrompt, useDeny: true, maxTokens: 700 }),
      probeModel({ model: "deepseek/deepseek-chat-v3-0324", promptType: "boutique", prompt: boutiquePrompt, useDeny: false, maxTokens: 700 }),
      probeModel({ model: "mistralai/mistral-small-3.2-24b-instruct", promptType: "boutique", prompt: boutiquePrompt, useDeny: false, maxTokens: 700 }),
      probeModel({ model: "meta-llama/llama-4-scout", promptType: "boutique", prompt: boutiquePrompt, useDeny: false, maxTokens: 700 }),
      probeModel({ model: "meta-llama/llama-3.3-70b-instruct", promptType: "boutique", prompt: boutiquePrompt, useDeny: false, maxTokens: 700 }),
    ];

    const results = await Promise.all(probes);
    return res.status(200).json({ keyPresent: true, results });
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

import type { Express, RequestHandler } from "express";
import rateLimit from "express-rate-limit";
import {
  callOpenRouterPinnedModels,
  PINNED_PER_MODEL_TIMEOUT_MS,
  PINNED_TOTAL_BUDGET_MS,
  resolveBrunoTone,
  resolveBrunoTrack,
  sanitizeBrunoProfile,
} from "./bruno.js";
import { CONTACT } from "../shared/contact.js";

export const MOBILE_CHAT_MAX_INPUT_CHARS = 2000;
export const MOBILE_VOICE_MAX_INPUT_CHARS = 1000;
export const MOBILE_CHAT_MAX_HISTORY_ITEMS = 10;
export const MOBILE_CHAT_MAX_HISTORY_CHARS = 800;
export const MOBILE_CHAT_STANDARD_MAX_TOKENS = 400;
export const MOBILE_CHAT_THINKING_MAX_TOKENS = 500;
export const MOBILE_VOICE_MAX_OUTPUT_TOKENS = 220;
export const MOBILE_CHAT_MAX_IMAGE_CHARS = 7_000_000;
export const MOBILE_CHAT_IP_WINDOW_MS = 10 * 60 * 1000;
export const MOBILE_CHAT_IP_MAX_REQUESTS = 20;

const PERSONA_MAP: Record<string, string> = {
  pro: "a sharp productivity consultant focused on efficiency, career growth, and executive communication",
  business: "a growth strategist specialized in marketing psychology, conversion, and business scaling",
  creative: "an imaginative partner for boundary-pushing content, scripting, and visual storytelling",
};

export const mobileChatDeps = {
  callOpenRouterPinnedModels,
};

function sanitizeHeaderString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\r\n\t]+/g, " ").trim().slice(0, maxLen);
}

/**
 * Builds Sage's mobile system prompt preserving the existing Play Store persona and preference behavior.
 */
export function buildMobileSystemInstruction(
  userPrefs?: unknown,
  location?: unknown,
  sessionUserName?: unknown
): string {
  const prefs = userPrefs && typeof userPrefs === "object" ? (userPrefs as Record<string, unknown>) : {};
  const profile = sanitizeBrunoProfile(prefs);
  const track = resolveBrunoTrack({ workStyle: profile.workStyle, ageBand: profile.ageBand });
  const nameRaw = sanitizeHeaderString(prefs.name, 60) || sanitizeHeaderString(sessionUserName, 60);
  const personaKey = typeof prefs.persona === "string" ? prefs.persona.trim() : "business";
  const personaDesc = PERSONA_MAP[personaKey] || PERSONA_MAP.business;
  const toneRaw = sanitizeHeaderString(prefs.tone, 60);

  const locObj = location && typeof location === "object" ? (location as Record<string, unknown>) : null;
  const hasCoords =
    locObj !== null &&
    typeof locObj.latitude === "number" &&
    Number.isFinite(locObj.latitude) &&
    typeof locObj.longitude === "number" &&
    Number.isFinite(locObj.longitude);

  const namePart = nameRaw ? ` User: ${nameRaw}.` : "";
  const personaPart = ` Persona: ${personaDesc}.`;
  const tonePart = toneRaw ? ` Tone: ${toneRaw}.` : "";
  const ageTonePart =
    track === "trust_talk"
      ? ` Track (Trust and talk): Introduce our human team early, use simpler everyday words, zero unexplained jargon, share calm anonymised examples, and offer a WhatsApp call at ${CONTACT.phone}.`
      : ` Track (Fast and visual): Reply in at most 2 crisp sentences with direct links to /build-my-site and starter packages, plus Talk to a human.`;
  const stylePart =
    profile.style === "quick"
      ? " Answer length: keep it crisp in at most 2 short sentences."
      : profile.style === "detailed" && track === "trust_talk"
        ? " Answer length: give clear calm step-by-step details."
        : "";
  const ctxParts = [
    profile.businessType ? `Business: ${profile.businessType}` : "",
    profile.city ? `City: ${profile.city}` : "",
    profile.website ? `Website: ${profile.website}` : "",
    profile.workStyle ? `Work style: ${profile.workStyle}` : "",
  ].filter(Boolean);
  const ctxPart = ctxParts.length > 0 ? ` Visitor context: ${ctxParts.join(", ")}.` : "";
  const locPart = hasCoords
    ? ` Approx user coordinates: ${Number(locObj!.latitude).toFixed(2)}, ${Number(locObj!.longitude).toFixed(2)}.`
    : "";

  return (
    `You are Sage, the core intelligence of SAGEDO. You are not a bot; you are an AI Operating System.` +
    `${namePart}${personaPart}${tonePart}${ageTonePart}${stylePart}${ctxPart}${locPart} ` +
    `Use simple English (no em dashes). Never block answering if profile questions are skipped, keep Talk to a human open (${CONTACT.phone}), and always end with "Anything else you need?".`
  );
}

/**
 * Builds a friendly canned reply in plain English when upstream AI is unavailable.
 */
export function buildMobileFallbackReply(message: string, hasImage = false): string {
  const lower = (message || "").toLowerCase();
  if (hasImage && !lower) {
    return (
      `I received your image, and our AI vision helper is momentarily busy. ` +
      `Tell me briefly in text what you need help with, or message our team on WhatsApp at ${CONTACT.phone}.`
    );
  }
  if (/^(hi|hello|hey|good morning|good evening)\b/i.test(lower)) {
    return (
      `Hi there! I am Sage from SAGEDO. Tell me what you want to grow today (websites, SEO, WhatsApp automation, or business ops), ` +
      `or chat with our human team anytime on WhatsApp at ${CONTACT.phone}.`
    );
  }
  if (/(price|pricing|cost|seo|whatsapp|crm|quote|package)/i.test(lower)) {
    return (
      `Quick start options: SEO Fix Rs 499, WhatsApp Auto-Reply Setup Rs 999, Full Visibility Fix (SEO + AEO + GEO) Rs 1,500, ` +
      `and full websites starting at Rs 10,000. Message our team on WhatsApp at ${CONTACT.phone} for a quick human reply.`
    );
  }
  return (
    `Our AI assistant is taking a quick breather right now. Please try sending that again in a moment, ` +
    `or reach our team directly on WhatsApp at ${CONTACT.phone} for immediate human help.`
  );
}

export function createMobileChatLimiter(maxRequests = MOBILE_CHAT_IP_MAX_REQUESTS): RequestHandler {
  return rateLimit({
    windowMs: MOBILE_CHAT_IP_WINDOW_MS,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req: any) =>
      Boolean(process.env.TEST_SECRET && req.headers?.["x-bypass-ratelimit"] === process.env.TEST_SECRET),
    handler: (_req, res) => {
      return res.status(429).json({
        message: "Too many messages. Please wait a few minutes and try again.",
        text: `You have sent a lot of messages quickly. Please wait a few minutes or contact our team on WhatsApp at ${CONTACT.phone}.`,
        groundingMetadata: null,
      });
    },
  });
}

function sanitizeConversationHistory(
  history: unknown
): Array<{ role: "user" | "assistant"; content: string }> {
  if (!Array.isArray(history)) return [];
  return history
    .slice(-MOBILE_CHAT_MAX_HISTORY_ITEMS)
    .map((item: any) => {
      const role: "user" | "assistant" =
        item?.role === "model" || item?.role === "assistant" ? "assistant" : "user";
      const rawText =
        typeof item?.text === "string"
          ? item.text
          : typeof item?.content === "string"
            ? item.content
            : "";
      const trimmed = rawText.trim().slice(0, MOBILE_CHAT_MAX_HISTORY_CHARS);
      return trimmed ? { role, content: trimmed } : null;
    })
    .filter((item): item is { role: "user" | "assistant"; content: string } => item !== null);
}

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/\u2014/g, "-")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[*_`#>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export async function handleMobileChatPost(req: any, res: any) {
  const reqStartMs = Date.now();
  try {
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    const { message, history, image, mode, location, userPrefs } = body as Record<string, unknown>;

    if (message !== undefined && message !== null && typeof message !== "string") {
      return res.status(400).json({ message: "Invalid message format" });
    }
    if (image !== undefined && image !== null && typeof image !== "string") {
      return res.status(400).json({ message: "Invalid image format" });
    }
    if (history !== undefined && history !== null && !Array.isArray(history)) {
      return res.status(400).json({ message: "Invalid history format" });
    }

    const trimmedMessage = typeof message === "string" ? message.trim() : "";
    const hasImage = typeof image === "string" && image.trim().length > 0;

    if (!trimmedMessage && !hasImage) {
      return res.status(400).json({ message: "Message or image required" });
    }

    if (trimmedMessage.length > MOBILE_CHAT_MAX_INPUT_CHARS) {
      return res.status(400).json({
        message: `Message too long (max ${MOBILE_CHAT_MAX_INPUT_CHARS} characters)`,
      });
    }

    if (hasImage && (image as string).length > MOBILE_CHAT_MAX_IMAGE_CHARS) {
      return res.status(400).json({ message: "Image too large" });
    }

    const sessionUser = req.session?.user;
    const systemInstruction = buildMobileSystemInstruction(userPrefs, location, sessionUser?.name);
    const sanitizedHistory = sanitizeConversationHistory(history);

    const userContent = hasImage
      ? trimmedMessage
        ? `${trimmedMessage}\n[Note: User attached an image in the mobile app.]`
        : "The user uploaded an image and needs help analyzing it or choosing the right next steps."
      : trimmedMessage;

    const maxTokens =
      mode === "thinking" ? MOBILE_CHAT_THINKING_MAX_TOKENS : MOBILE_CHAT_STANDARD_MAX_TOKENS;

    const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      { role: "system", content: systemInstruction },
      ...sanitizedHistory,
      { role: "user", content: userContent },
    ];

    const aiResult = await mobileChatDeps.callOpenRouterPinnedModels({
      messages,
      maxTokens,
      temperature: 0.5,
      perModelTimeoutMs: PINNED_PER_MODEL_TIMEOUT_MS,
      totalBudgetMs: PINNED_TOTAL_BUDGET_MS,
    });

    const latencyMs = Math.max(0, Date.now() - reqStartMs);
    if (aiResult.text) {
      const responseText = aiResult.text.replace(/\u2014/g, "-").trim();
      res.setHeader("X-Chat-Source", "openrouter");
      res.setHeader("X-Chat-Latency-Ms", String(latencyMs));
      console.info(
        JSON.stringify({
          event: "mobile_chat_complete",
          source: "openrouter",
          model: aiResult.model,
          latencyMs,
          authenticated: Boolean(sessionUser?.id),
        })
      );
      return res.status(200).json({ text: responseText, groundingMetadata: null });
    }

    const fallbackText = buildMobileFallbackReply(trimmedMessage, hasImage);
    res.setHeader("X-Chat-Source", "fallback");
    res.setHeader("X-Chat-Latency-Ms", String(latencyMs));
    console.warn(
      JSON.stringify({
        event: "mobile_chat_complete",
        source: "fallback",
        errorType: aiResult.errorType || "AllModelsFailed",
        latencyMs,
        authenticated: Boolean(sessionUser?.id),
      })
    );
    return res.status(200).json({ text: fallbackText, groundingMetadata: null });
  } catch (err: any) {
    const latencyMs = Math.max(0, Date.now() - reqStartMs);
    const errorType = err?.name && err.name !== "Error" ? err.name : err?.code || "MobileChatError";
    console.error(
      JSON.stringify({
        event: "mobile_chat_complete",
        source: "fallback",
        errorType,
        latencyMs,
      })
    );
    if (!res.headersSent) {
      res.setHeader("X-Chat-Source", "fallback");
      res.setHeader("X-Chat-Latency-Ms", String(latencyMs));
      return res.status(200).json({
        text: buildMobileFallbackReply("", false),
        groundingMetadata: null,
      });
    }
  }
}

export async function handleMobileVoicePost(req: any, res: any) {
  const reqStartMs = Date.now();
  try {
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    const rawTranscript = body.transcript !== undefined ? body.transcript : body.message;
    const history = body.history;

    if (rawTranscript !== undefined && rawTranscript !== null && typeof rawTranscript !== "string") {
      return res.status(400).json({ message: "Invalid transcript format" });
    }
    if (history !== undefined && history !== null && !Array.isArray(history)) {
      return res.status(400).json({ message: "Invalid history format" });
    }

    const trimmedTranscript = typeof rawTranscript === "string" ? rawTranscript.trim() : "";
    if (!trimmedTranscript) {
      return res.status(400).json({ message: "Voice transcript required" });
    }
    if (trimmedTranscript.length > MOBILE_VOICE_MAX_INPUT_CHARS) {
      return res.status(400).json({
        message: `Transcript too long (max ${MOBILE_VOICE_MAX_INPUT_CHARS} characters)`,
      });
    }

    const sessionUser = req.session?.user;
    const systemInstruction =
      `You are Sage, SAGEDO's voice assistant.${sessionUser?.name ? ` User: ${sanitizeHeaderString(sessionUser.name, 60)}.` : ""} ` +
      `Reply in 1 to 3 clear spoken sentences in plain English. Do not use Markdown formatting, bullet points, or em dashes. ` +
      `When asked about prices, quote SEO Fix at Rs 499, WhatsApp Auto-Reply Setup at Rs 999, Full Visibility Fix at Rs 1,500, websites starting at Rs 10,000, and custom CRM at Rs 30,000, and offer human help on WhatsApp at ${CONTACT.phone}.`;

    const sanitizedHistory = sanitizeConversationHistory(history);
    const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      { role: "system", content: systemInstruction },
      ...sanitizedHistory,
      { role: "user", content: trimmedTranscript },
    ];

    const aiResult = await mobileChatDeps.callOpenRouterPinnedModels({
      messages,
      maxTokens: MOBILE_VOICE_MAX_OUTPUT_TOKENS,
      temperature: 0.5,
      perModelTimeoutMs: PINNED_PER_MODEL_TIMEOUT_MS,
      totalBudgetMs: PINNED_TOTAL_BUDGET_MS,
    });

    const latencyMs = Math.max(0, Date.now() - reqStartMs);
    if (aiResult.text) {
      const cleanReply = stripMarkdownForSpeech(aiResult.text);
      res.setHeader("X-Voice-Source", "openrouter");
      res.setHeader("X-Voice-Latency-Ms", String(latencyMs));
      console.info(
        JSON.stringify({
          event: "mobile_voice_complete",
          source: "openrouter",
          model: aiResult.model,
          latencyMs,
          authenticated: Boolean(sessionUser?.id),
        })
      );
      return res.status(200).json({
        reply: cleanReply,
        transcription: cleanReply,
        text: cleanReply,
        source: "openrouter",
        groundingMetadata: null,
      });
    }

    const fallbackReply = stripMarkdownForSpeech(buildMobileFallbackReply(trimmedTranscript, false));
    res.setHeader("X-Voice-Source", "fallback");
    res.setHeader("X-Voice-Latency-Ms", String(latencyMs));
    console.warn(
      JSON.stringify({
        event: "mobile_voice_complete",
        source: "fallback",
        errorType: aiResult.errorType || "AllModelsFailed",
        latencyMs,
        authenticated: Boolean(sessionUser?.id),
      })
    );
    return res.status(200).json({
      reply: fallbackReply,
      transcription: fallbackReply,
      text: fallbackReply,
      source: "fallback",
      groundingMetadata: null,
    });
  } catch (err: any) {
    const latencyMs = Math.max(0, Date.now() - reqStartMs);
    const errorType = err?.name && err.name !== "Error" ? err.name : err?.code || "MobileVoiceError";
    console.error(
      JSON.stringify({
        event: "mobile_voice_complete",
        source: "fallback",
        errorType,
        latencyMs,
      })
    );
    if (!res.headersSent) {
      res.setHeader("X-Voice-Source", "fallback");
      res.setHeader("X-Voice-Latency-Ms", String(latencyMs));
      const safeReply = stripMarkdownForSpeech(buildMobileFallbackReply("", false));
      return res.status(200).json({
        reply: safeReply,
        transcription: safeReply,
        text: safeReply,
        source: "fallback",
        groundingMetadata: null,
      });
    }
  }
}

export function registerMobileChatRoutes(
  app: Express,
  chatLimiter = createMobileChatLimiter(),
  voiceLimiter = createMobileChatLimiter()
): void {
  app.post("/api/mobile/chat", chatLimiter, handleMobileChatPost);
  app.post("/api/mobile/voice", voiceLimiter, handleMobileVoicePost);
}

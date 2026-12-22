import dns from "node:dns";
import net from "node:net";
import type { Express } from "express";
import rateLimit from "express-rate-limit";
import { storage, type IStorage } from "./storage.js";
import {
  PLAIN_ENGLISH_OPPORTUNITIES,
  buildSourceLabel,
  formatMeasurementDate,
  stripEmDashes,
  type SpeedTestFieldData,
  type SpeedTestMetric,
  type SpeedTestOpportunity,
  type SpeedTestResponse,
  type SpeedTestResult,
} from "../shared/speed-test.js";

export const SPEED_TEST_SETUP_MESSAGE =
  "Speed test is being set up. Ask Bruno for a speed check.";

const PSI_ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";
const SPEED_TEST_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const SPEED_TEST_TIMEOUT_MS = 20_000;
const SPEED_TEST_MAX_PER_HOUR = 5;

export interface ResolvedAddress {
  address: string;
  family: number;
}

export const speedTestDeps: {
  storage: IStorage;
  fetchFn: typeof fetch;
  dnsLookupFn: (hostname: string) => Promise<ResolvedAddress[]>;
  timeoutMs: number;
  getApiKey: () => string;
  nowFn: () => Date;
} = {
  storage,
  fetchFn: fetch,
  dnsLookupFn: async (hostname: string) => {
    const results = await dns.promises.lookup(hostname, { all: true });
    return results.map((r) => ({ address: r.address, family: r.family }));
  },
  timeoutMs: SPEED_TEST_TIMEOUT_MS,
  getApiKey: () => String(process.env.PAGESPEED_API_KEY || "").trim(),
  nowFn: () => new Date(),
};

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 192 && b === 0 && parts[2] === 2) return true; // TEST-NET-1
  if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
  if (a === 198 && b === 51 && parts[2] === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && parts[2] === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  if (!ip) return true;

  const version = net.isIP(ip);
  if (version === 4) {
    return isPrivateOrReservedIpv4(ip);
  }
  if (version === 6) {
    if (ip === "::" || ip === "::1") return true;
    // IPv4-mapped IPv6 e.g. ::ffff:127.0.0.1
    const v4Mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
    if (v4Mapped) {
      return isPrivateOrReservedIpv4(v4Mapped[1]);
    }
    const v4MappedHex = ip.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
    if (v4MappedHex) {
      const hi = parseInt(v4MappedHex[1], 16);
      const lo = parseInt(v4MappedHex[2], 16);
      return isPrivateOrReservedIpv4(`${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`);
    }
    // Unique local fc00::/7
    if (/^f[cd]/i.test(ip)) return true;
    // Link-local fe80::/10
    if (/^fe[89ab]/i.test(ip)) return true;
    // Multicast ff00::/8
    if (/^ff/i.test(ip)) return true;
    // Documentation 2001:db8::/32
    if (/^2001:0?db8:/i.test(ip)) return true;
    return false;
  }

  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".arpa")) return true;
  if (host.endsWith(".test") || host.endsWith(".invalid") || host.endsWith(".example")) return true;
  if (host === "metadata.google.internal" || host === "metadata") return true;
  const bareIp = host.replace(/^\[|\]$/g, "");
  if (net.isIP(bareIp) !== 0) {
    return isPrivateOrReservedIp(bareIp);
  }
  // Reject bare single-label hostnames like "intranet" or "db"
  if (!host.includes(".")) return true;
  return false;
}

export type UrlValidationResult =
  | { ok: true; normalizedUrl: string; displayHost: string }
  | { ok: false; errorCode: "bad_url" | "private_url"; message: string };

export async function normalizeAndValidateSpeedTestUrl(
  rawInput: unknown,
  dnsLookupFn: (hostname: string) => Promise<ResolvedAddress[]> = speedTestDeps.dnsLookupFn
): Promise<UrlValidationResult> {
  if (typeof rawInput !== "string") {
    return { ok: false, errorCode: "bad_url", message: "Please enter a website address like sagedo.in." };
  }

  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 400 || /\s/.test(trimmed)) {
    return { ok: false, errorCode: "bad_url", message: "Please enter a valid public website address." };
  }

  // Reject explicit non-http(s) schemes early
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return { ok: false, errorCode: "bad_url", message: "Only http and https website addresses are supported." };
  }

  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    return { ok: false, errorCode: "bad_url", message: "That does not look like a valid website address." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, errorCode: "bad_url", message: "Only http and https website addresses are supported." };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, errorCode: "bad_url", message: "Please remove login details from the website address." };
  }

  if (parsed.port && parsed.port !== "80" && parsed.port !== "443") {
    return { ok: false, errorCode: "private_url", message: "Only standard public websites on port 80 or 443 can be tested." };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!hostname) {
    return { ok: false, errorCode: "bad_url", message: "Please enter a valid public website address." };
  }

  const bareHost = hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(bareHost) !== 0) {
    if (isPrivateOrReservedIp(bareHost)) {
      return {
        ok: false,
        errorCode: "private_url",
        message: "Local and private network addresses cannot be tested. Enter a public website address.",
      };
    }
  } else if (isBlockedHostname(hostname)) {
    const isPrivateish =
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal") ||
      hostname.endsWith(".arpa");
    return {
      ok: false,
      errorCode: isPrivateish ? "private_url" : "bad_url",
      message: isPrivateish
        ? "Local and private network addresses cannot be tested. Enter a public website address."
        : "Please enter a valid public website domain like example.com.",
    };
  } else {
    // Reject obvious invalid hostname characters
    if (!/^[a-z0-9.-]+$/.test(hostname) || hostname.startsWith(".") || hostname.startsWith("-") || hostname.includes("..")) {
      return { ok: false, errorCode: "bad_url", message: "Please enter a valid public website domain like example.com." };
    }
    try {
      const addresses = await dnsLookupFn(hostname);
      if (!addresses.length) {
        return { ok: false, errorCode: "bad_url", message: "We could not find that domain. Please check the spelling." };
      }
      if (addresses.some((entry) => isPrivateOrReservedIp(entry.address))) {
        return {
          ok: false,
          errorCode: "private_url",
          message: "Local and private network addresses cannot be tested. Enter a public website address.",
        };
      }
    } catch {
      return { ok: false, errorCode: "bad_url", message: "We could not reach that domain name. Please check the spelling." };
    }
  }

  parsed.hash = "";
  parsed.hostname = hostname;
  if ((parsed.protocol === "https:" && parsed.port === "443") || (parsed.protocol === "http:" && parsed.port === "80")) {
    parsed.port = "";
  }
  if (!parsed.pathname) parsed.pathname = "/";

  const normalizedUrl = parsed.toString().slice(0, 512);
  const displayHost = hostname.replace(/^www\./, "") + (parsed.pathname !== "/" ? parsed.pathname : "");
  return { ok: true, normalizedUrl, displayHost };
}

function rateMs(valueMs: number, goodMax: number, poorMin: number): "good" | "needs-improvement" | "poor" {
  if (valueMs <= goodMax) return "good";
  if (valueMs < poorMin) return "needs-improvement";
  return "poor";
}

function rateCls(cls: number): "good" | "needs-improvement" | "poor" {
  if (cls <= 0.1) return "good";
  if (cls < 0.25) return "needs-improvement";
  return "poor";
}

function formatSavings(audit: any): string {
  const ms = Number(audit?.details?.overallSavingsMs || audit?.numericValue || 0);
  const bytes = Number(audit?.details?.overallSavingsBytes || 0);
  const parts: string[] = [];
  if (Number.isFinite(ms) && ms >= 100 && audit?.details?.overallSavingsMs) {
    parts.push(ms >= 1000 ? `Save ~${(ms / 1000).toFixed(1)}s` : `Save ~${Math.round(ms)}ms`);
  }
  if (Number.isFinite(bytes) && bytes >= 10240) {
    parts.push(bytes >= 1024 * 1024 ? `Trim ~${(bytes / (1024 * 1024)).toFixed(1)} MB` : `Trim ~${Math.round(bytes / 1024)} KB`);
  }
  if (parts.length > 0) return parts.join(" / ");
  if (typeof audit?.displayValue === "string" && audit.displayValue.trim()) {
    return stripEmDashes(audit.displayValue).slice(0, 60);
  }
  return "Worth checking";
}

function parseFieldData(data: any): SpeedTestFieldData | null {
  const le = data?.loadingExperience;
  const metrics = le?.metrics;
  if (!metrics || typeof metrics !== "object") return null;

  const lcp = metrics.LARGEST_CONTENTFUL_PAINT_MS;
  const cls = metrics.CUMULATIVE_LAYOUT_SHIFT_SCORE;
  const inp = metrics.INTERACTION_TO_NEXT_PAINT;
  const fcp = metrics.FIRST_CONTENTFUL_PAINT_MS;

  if (!lcp && !cls && !inp && !fcp) return null;

  return {
    overallCategory: typeof le.overall_category === "string" ? le.overall_category : null,
    lcpMs: typeof lcp?.percentile === "number" ? lcp.percentile : null,
    lcpCategory: typeof lcp?.category === "string" ? lcp.category : null,
    cls: typeof cls?.percentile === "number" ? Number((cls.percentile / 100).toFixed(2)) : null,
    clsCategory: typeof cls?.category === "string" ? cls.category : null,
    inpMs: typeof inp?.percentile === "number" ? inp.percentile : null,
    inpCategory: typeof inp?.category === "string" ? inp.category : null,
    fcpMs: typeof fcp?.percentile === "number" ? fcp.percentile : null,
    fcpCategory: typeof fcp?.category === "string" ? fcp.category : null,
  };
}

function formatSec(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

function formatMs(ms: number): string {
  return `${Math.round(ms)} ms`;
}

export function parsePageSpeedResponse(
  data: any,
  normalizedUrl: string,
  displayHost: string,
  measuredAtIso: string
): SpeedTestResult | null {
  const lr = data?.lighthouseResult;
  const perfRaw = lr?.categories?.performance?.score;
  const audits = lr?.audits;
  if (typeof perfRaw !== "number" || !audits || typeof audits !== "object") {
    return null;
  }

  const lcpVal = Number(audits["largest-contentful-paint"]?.numericValue ?? NaN);
  const fcpVal = Number(audits["first-contentful-paint"]?.numericValue ?? NaN);
  const tbtVal = Number(audits["total-blocking-time"]?.numericValue ?? NaN);
  const clsVal = Number(audits["cumulative-layout-shift"]?.numericValue ?? NaN);

  if (!Number.isFinite(lcpVal) || !Number.isFinite(fcpVal) || !Number.isFinite(tbtVal) || !Number.isFinite(clsVal)) {
    return null;
  }

  const lcp: SpeedTestMetric = {
    value: Math.round(lcpVal),
    displayValue: stripEmDashes(audits["largest-contentful-paint"]?.displayValue || formatSec(lcpVal)),
    rating: rateMs(lcpVal, 2500, 4000),
  };
  const fcp: SpeedTestMetric = {
    value: Math.round(fcpVal),
    displayValue: stripEmDashes(audits["first-contentful-paint"]?.displayValue || formatSec(fcpVal)),
    rating: rateMs(fcpVal, 1800, 3000),
  };
  const tbt: SpeedTestMetric = {
    value: Math.round(tbtVal),
    displayValue: stripEmDashes(audits["total-blocking-time"]?.displayValue || formatMs(tbtVal)),
    rating: rateMs(tbtVal, 200, 600),
  };
  const clsRounded = Number(clsVal.toFixed(3));
  const cls: SpeedTestMetric = {
    value: clsRounded,
    displayValue: stripEmDashes(audits["cumulative-layout-shift"]?.displayValue || String(clsRounded)),
    rating: rateCls(clsRounded),
  };

  const candidates = Object.entries(audits)
    .map(([id, audit]: [string, any]) => {
      if (!audit || typeof audit !== "object") return null;
      const savingsMs = Number(audit?.details?.overallSavingsMs || 0);
      const savingsBytes = Number(audit?.details?.overallSavingsBytes || 0);
      const isOpp = audit?.details?.type === "opportunity";
      const isInsight = id.endsWith("-insight") && typeof audit?.score === "number" && audit.score < 0.9;
      const isKnownSlow =
        Boolean(PLAIN_ENGLISH_OPPORTUNITIES[id]) &&
        typeof audit?.score === "number" &&
        audit.score < 0.9 &&
        audit.scoreDisplayMode !== "notApplicable" &&
        audit.scoreDisplayMode !== "manual";
      if (!isOpp && !isInsight && !isKnownSlow) return null;
      if (isOpp && savingsMs <= 0 && savingsBytes <= 10240 && (typeof audit?.score === "number" ? audit.score >= 0.9 : true)) {
        return null;
      }
      const weight = savingsMs * 2 + savingsBytes / 1024 + (1 - (typeof audit?.score === "number" ? audit.score : 0.5)) * 400;
      return { id, audit, weight };
    })
    .filter((x): x is { id: string; audit: any; weight: number } => Boolean(x))
    .sort((a, b) => b.weight - a.weight);

  const seenTitles = new Set<string>();
  const opportunities: SpeedTestOpportunity[] = [];
  for (const item of candidates) {
    const mapped = PLAIN_ENGLISH_OPPORTUNITIES[item.id];
    const title = stripEmDashes(mapped?.title || String(item.audit?.title || item.id));
    if (seenTitles.has(title.toLowerCase())) continue;
    seenTitles.add(title.toLowerCase());
    const fallbackDesc = String(item.audit?.description || "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .split(". ")[0]
      .trim();
    const explainer = stripEmDashes(
      mapped?.explainer || (fallbackDesc ? `${fallbackDesc}.` : "Improving this item helps mobile pages open faster.")
    );
    opportunities.push({
      id: item.id,
      title,
      explainer,
      savings: formatSavings(item.audit),
    });
    if (opportunities.length >= 3) break;
  }

  return {
    url: displayHost,
    normalizedUrl,
    measuredAt: measuredAtIso,
    measuredDateLabel: formatMeasurementDate(measuredAtIso),
    sourceLabel: buildSourceLabel(measuredAtIso),
    performanceScore: Math.max(0, Math.min(100, Math.round(perfRaw * 100))),
    lcp,
    cls,
    tbt,
    fcp,
    opportunities,
    fieldData: parseFieldData(data),
  };
}

function getClientIp(req: any): string {
  const xff = req.headers?.["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) {
    return xff.split(",")[0].trim();
  }
  if (Array.isArray(xff) && xff.length > 0) {
    return String(xff[0]).trim();
  }
  return String(req.ip || req.socket?.remoteAddress || "unknown").trim();
}

export function createSpeedTestRateLimiter(maxPerHour = SPEED_TEST_MAX_PER_HOUR) {
  return rateLimit({
    windowMs: 60 * 60 * 1000,
    max: maxPerHour,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => getClientIp(req),
    validate: { xForwardedForHeader: false, default: true },
    handler: (_req, res) => {
      const payload: SpeedTestResponse = {
        ok: false,
        errorCode: "rate_limited",
        message: "You have run 5 speed tests in the last hour. Please wait a bit before testing another site, or ask Bruno for help.",
      };
      return res.status(429).json(payload);
    },
  });
}

export async function runSpeedTestLookup(rawUrl: unknown): Promise<{ status: number; body: SpeedTestResponse }> {
  const validated = await normalizeAndValidateSpeedTestUrl(rawUrl, speedTestDeps.dnsLookupFn);
  if (!validated.ok) {
    return {
      status: 400,
      body: {
        ok: false,
        errorCode: validated.errorCode,
        message: stripEmDashes(validated.message),
      },
    };
  }

  const now = speedTestDeps.nowFn();
  try {
    const cached = await speedTestDeps.storage.getSpeedTestCache(validated.normalizedUrl, now);
    if (cached) {
      return {
        status: 200,
        body: {
          ok: true,
          cached: true,
          result: cached,
        },
      };
    }
  } catch (err) {
    console.warn("speed_test_cache_read_failed:", err instanceof Error ? err.message : "Error");
  }

  const params = new URLSearchParams({
    url: validated.normalizedUrl,
    strategy: "mobile",
    category: "performance",
  });
  const apiKey = speedTestDeps.getApiKey();
  if (apiKey) {
    params.set("key", apiKey);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), speedTestDeps.timeoutMs);

  let resp: Response;
  try {
    resp = await speedTestDeps.fetchFn(`${PSI_ENDPOINT}?${params.toString()}`, {
      method: "GET",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
  } catch (err: any) {
    clearTimeout(timer);
    if (err?.name === "AbortError" || err?.name === "TimeoutError") {
      return {
        status: 200,
        body: {
          ok: false,
          errorCode: "timeout",
          message: "That website took longer than 20 seconds for Google to test. It may be very slow or blocking speed checks.",
        },
      };
    }
    return {
      status: 200,
      body: {
        ok: false,
        errorCode: "upstream_error",
        message: "Google PageSpeed could not reach that website right now. Please try again in a minute.",
      },
    };
  } finally {
    clearTimeout(timer);
  }

  let data: any = null;
  try {
    data = await resp.json();
  } catch {
    data = null;
  }

  if (
    resp.status === 429 ||
    resp.status === 403 ||
    data?.error?.status === "RESOURCE_EXHAUSTED" ||
    data?.error?.status === "PERMISSION_DENIED"
  ) {
    return {
      status: 200,
      body: {
        ok: false,
        errorCode: "quota",
        message: SPEED_TEST_SETUP_MESSAGE,
      },
    };
  }

  if (!resp.ok || !data) {
    return {
      status: 200,
      body: {
        ok: false,
        errorCode: "upstream_error",
        message: "Google PageSpeed could not complete a test for that address right now. Make sure the site opens publicly and try again.",
      },
    };
  }

  const measuredAtIso = speedTestDeps.nowFn().toISOString();
  const parsed = parsePageSpeedResponse(data, validated.normalizedUrl, validated.displayHost, measuredAtIso);
  if (!parsed) {
    return {
      status: 200,
      body: {
        ok: false,
        errorCode: "upstream_error",
        message: "Google PageSpeed returned an incomplete report for that address. Please try again in a minute.",
      },
    };
  }

  try {
    const expiresAt = new Date(speedTestDeps.nowFn().getTime() + SPEED_TEST_CACHE_TTL_MS);
    await speedTestDeps.storage.setSpeedTestCache(validated.normalizedUrl, parsed, expiresAt);
  } catch (err) {
    console.warn("speed_test_cache_write_failed:", err instanceof Error ? err.message : "Error");
  }

  return {
    status: 200,
    body: {
      ok: true,
      cached: false,
      result: parsed,
    },
  };
}

export function registerSpeedTestRoutes(app: Express): void {
  const limiter = createSpeedTestRateLimiter();
  app.post("/api/speed-test", limiter, async (req, res) => {
    try {
      const { status, body } = await runSpeedTestLookup(req.body?.url);
      return res.status(status).json(body);
    } catch {
      const fallback: SpeedTestResponse = {
        ok: false,
        errorCode: "upstream_error",
        message: "Could not run the speed test right now. Please try again shortly.",
      };
      return res.status(200).json(fallback);
    }
  });
}

import {
  resolveVisitorTrack,
  sanitizeAgeBand,
  sanitizeWorkStyle,
  type FunnelAgeBand,
  type FunnelTrack,
  type FunnelWorkStyle,
} from "@shared/funnel";

export interface StoredVisitorSignalContext {
  sessionHash: string;
  ageBand: FunnelAgeBand | null;
  workStyle: FunnelWorkStyle | null;
  track: FunnelTrack;
}

const SESSION_ID_KEY = "sagedo_vsid";
const VISITOR_CTX_KEY = "sagedo_visitor_ctx";

export function getOrCreateVisitorSessionHash(): string {
  if (typeof window === "undefined") return "server_session_hash";
  try {
    const existing = window.sessionStorage.getItem(SESSION_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof window.crypto?.randomUUID === "function"
        ? window.crypto.randomUUID().replace(/-/g, "")
        : `vs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    window.sessionStorage.setItem(SESSION_ID_KEY, generated);
    return generated;
  } catch {
    return `vs_fallback_${Date.now().toString(36)}`;
  }
}

export function getStoredVisitorContext(): StoredVisitorSignalContext {
  const sessionHash = getOrCreateVisitorSessionHash();
  if (typeof window === "undefined") {
    return { sessionHash, ageBand: null, workStyle: null, track: "fast_visual" };
  }
  try {
    const raw = window.sessionStorage.getItem(VISITOR_CTX_KEY);
    if (!raw) {
      return { sessionHash, ageBand: null, workStyle: null, track: "fast_visual" };
    }
    const parsed = JSON.parse(raw);
    const ageBand = sanitizeAgeBand(parsed?.ageBand);
    const workStyle = sanitizeWorkStyle(parsed?.workStyle);
    const track = resolveVisitorTrack({ workStyle, ageBand });
    return { sessionHash, ageBand, workStyle, track };
  } catch {
    return { sessionHash, ageBand: null, workStyle: null, track: "fast_visual" };
  }
}

export function saveStoredVisitorContext(input: {
  ageBand?: FunnelAgeBand | null;
  workStyle?: FunnelWorkStyle | null;
}): StoredVisitorSignalContext {
  const sessionHash = getOrCreateVisitorSessionHash();
  const ageBand = sanitizeAgeBand(input.ageBand);
  const workStyle = sanitizeWorkStyle(input.workStyle);
  const track = resolveVisitorTrack({ workStyle, ageBand });
  const ctx: StoredVisitorSignalContext = { sessionHash, ageBand, workStyle, track };
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(VISITOR_CTX_KEY, JSON.stringify(ctx));
    } catch {}
  }
  return ctx;
}

export async function postVisitorSignal(payload: {
  ageBand?: FunnelAgeBand | null;
  businessType?: string;
  website?: string;
  city?: string;
  workStyle?: FunnelWorkStyle | null;
  needsTags?: string[];
  consent?: boolean;
}): Promise<void> {
  if (typeof window === "undefined") return;
  const ctx = saveStoredVisitorContext({
    ageBand: payload.ageBand ?? null,
    workStyle: payload.workStyle ?? null,
  });
  try {
    await fetch("/api/visitor-signals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        sessionHash: ctx.sessionHash,
        ageBand: ctx.ageBand,
        businessType: payload.businessType?.trim() || undefined,
        website: payload.website?.trim() || undefined,
        city: payload.city?.trim() || undefined,
        workStyle: ctx.workStyle,
        needsTags: payload.consent === true && Array.isArray(payload.needsTags) ? payload.needsTags : undefined,
        consent: Boolean(payload.consent),
      }),
    });
  } catch {}
}

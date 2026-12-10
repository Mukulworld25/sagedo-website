import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from "../shared/schema.js";

// Check if DATABASE_URL is properly configured
const DATABASE_URL = process.env.DATABASE_URL?.trim();
export const isDatabaseConfigured = Boolean(DATABASE_URL && !DATABASE_URL.includes('placeholder'));

if (!isDatabaseConfigured) {
    console.warn('⚠️  DATABASE_URL not configured. Using memory fallback in non-production.');
    console.warn('⚠️  Set DATABASE_URL to your Supabase pooled Postgres connection string.');
}

const isServerless = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
const isLocalDb = Boolean(
    DATABASE_URL && (DATABASE_URL.includes('localhost') || DATABASE_URL.includes('127.0.0.1'))
);

// Cache the pool across warm serverless invocations (Vercel Fluid Compute)
const globalForDb = globalThis as unknown as { sagedoPgPool?: Pool };

function createPool(): Pool {
    const pgPool = new Pool({
        connectionString: DATABASE_URL,
        // Keep connection count tiny on Vercel so Supabase Supavisor pooler is never exhausted
        max: isServerless ? 2 : 10,
        idleTimeoutMillis: isServerless ? 10000 : 30000,
        connectionTimeoutMillis: 15000,
        allowExitOnIdle: isServerless,
        ssl: isLocalDb ? false : { rejectUnauthorized: false },
    });

    pgPool.on('error', (err) => {
        console.error('Unexpected PostgreSQL pool error:', err);
    });

    return pgPool;
}

export const pool = isDatabaseConfigured
    ? (globalForDb.sagedoPgPool ??= createPool())
    : (null as any); // Mock pool when database not configured

export const db = isDatabaseConfigured
    ? drizzle(pool, { schema })
    : (null as any); // Mock db when database not configured

export interface DatabasePingResult {
    ok: boolean;
    status: 'ok' | `error: ${string}`;
    latencyMs?: number;
}

function sanitizeDbErrorMessage(err: unknown): string {
    const anyErr = err as { code?: unknown; message?: unknown } | null | undefined;
    const code = typeof anyErr?.code === 'string' ? anyErr.code.trim() : '';
    const rawMessage = typeof anyErr?.message === 'string' ? anyErr.message : String(err || 'unknown error');
    const cleaned = rawMessage
        .replace(/postgres(?:ql)?:\/\/\S+/gi, '[redacted-url]')
        .replace(/password\s*[=:]\s*\S+/gi, 'password=[redacted]')
        .replace(/for user\s+"[^"]*"/gi, 'for user [redacted]')
        .replace(/\s+/g, ' ')
        .trim();
    const combined = code
        ? cleaned && !cleaned.includes(code)
            ? `${code}: ${cleaned}`
            : code
        : cleaned;
    return (combined || 'connection failed').slice(0, 80);
}

let inFlightPing: Promise<DatabasePingResult> | null = null;
let lastHealthyPing: { atMs: number; result: DatabasePingResult } | null = null;

/**
 * Verifies PostgreSQL connectivity with a bounded SELECT 1 query and coalesces
 * concurrent calls so warm serverless instances do not exhaust small pool limits.
 */
export async function pingDatabase(timeoutMs = 2000, maxCacheMs = 0): Promise<DatabasePingResult> {
    if (!isDatabaseConfigured || !pool) {
        return { ok: false, status: 'error: DATABASE_URL missing or placeholder' };
    }

    const now = Date.now();
    if (
        maxCacheMs > 0 &&
        lastHealthyPing &&
        now - lastHealthyPing.atMs <= maxCacheMs
    ) {
        return { ...lastHealthyPing.result, latencyMs: 0 };
    }

    if (inFlightPing) {
        return inFlightPing;
    }

    inFlightPing = (async (): Promise<DatabasePingResult> => {
        const startedAt = Date.now();
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
            const queryPromise = pool.query('SELECT 1');
            // Prevent late rejections from becoming unhandled if the timeout branch wins first.
            queryPromise.catch(() => {});

            const timeoutPromise = new Promise<never>((_resolve, reject) => {
                timer = setTimeout(() => {
                    reject(new Error(`timeout after ${timeoutMs}ms`));
                }, timeoutMs);
            });

            await Promise.race([queryPromise, timeoutPromise]);
            const result: DatabasePingResult = {
                ok: true,
                status: 'ok',
                latencyMs: Math.max(0, Date.now() - startedAt),
            };
            lastHealthyPing = { atMs: Date.now(), result };
            return result;
        } catch (err) {
            lastHealthyPing = null;
            return {
                ok: false,
                status: `error: ${sanitizeDbErrorMessage(err)}`,
                latencyMs: Math.max(0, Date.now() - startedAt),
            };
        } finally {
            if (timer !== undefined) {
                clearTimeout(timer);
            }
            inFlightPing = null;
        }
    })();

    return inFlightPing;
}

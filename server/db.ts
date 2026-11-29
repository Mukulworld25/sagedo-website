import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from "../shared/schema.js";

// Check if DATABASE_URL is properly configured
const DATABASE_URL = process.env.DATABASE_URL;
export const isDatabaseConfigured = Boolean(DATABASE_URL && !DATABASE_URL.includes('placeholder'));

if (!isDatabaseConfigured) {
    console.warn('⚠️  DATABASE_URL not configured. Database features will be disabled.');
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

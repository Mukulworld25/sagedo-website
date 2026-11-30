import { createClient, SupabaseClient } from '@supabase/supabase-js';

function isValidHttpUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function createFailingProxy(reason: string): SupabaseClient {
  const failingHandler: ProxyHandler<any> = {
    get(_target, prop) {
      if (prop === 'then') return undefined;
      return () => {
        throw new Error(reason);
      };
    },
  };
  return new Proxy({} as SupabaseClient, failingHandler);
}

function initSupabase(): SupabaseClient {
  const url = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const hasValidUrl = isValidHttpUrl(url);

  if (!hasValidUrl || !key) {
    const issues = [
      !url ? 'VITE_SUPABASE_URL (missing)' : !hasValidUrl ? 'VITE_SUPABASE_URL (invalid HTTP/HTTPS URL)' : null,
      !key ? 'VITE_SUPABASE_ANON_KEY (missing)' : null,
    ]
      .filter(Boolean)
      .join(', ');
    console.error(`❌ CONFIGURATION ERROR: Invalid/missing Supabase client env var(s): ${issues}.`);
    return createFailingProxy(`Supabase operation failed: invalid or missing ${issues}.`);
  }

  try {
    return createClient(url, key);
  } catch (err: any) {
    console.error('❌ CONFIGURATION ERROR: Supabase createClient failed:', err?.message || err);
    return createFailingProxy(`Supabase initialization failed: ${err?.message || 'check VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY'}`);
  }
}

export const supabase = initSupabase();

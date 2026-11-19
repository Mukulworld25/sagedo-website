import { createClient, SupabaseClient } from '@supabase/supabase-js';

function initSupabase(): SupabaseClient {
  const url = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

  if (!url || !key) {
    const missing = [!url && 'VITE_SUPABASE_URL', !key && 'VITE_SUPABASE_ANON_KEY'].filter(Boolean).join(', ');
    console.error(`❌ CRITICAL CONFIGURATION ERROR: Required Supabase environment variable(s) missing: ${missing}. Database and storage operations will fail visibly.`);

    const failingHandler: ProxyHandler<any> = {
      get(_target, prop) {
        if (prop === 'then') return undefined;
        return () => {
          throw new Error(`Supabase operation failed: missing ${missing}. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment.`);
        };
      }
    };
    return new Proxy({} as SupabaseClient, failingHandler);
  }

  return createClient(url, key);
}

export const supabase = initSupabase();

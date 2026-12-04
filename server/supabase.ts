import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const DEFAULT_SUPABASE_URL = 'https://zsevqsmpvgoipwlhzjoy.supabase.co';

let cachedSupabase: SupabaseClient | null = null;
let warnedMissingKey = false;

function resolveSupabaseUrl(): string | null {
  const raw = (process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL).trim();
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    // Fall through cleanly on malformed SUPABASE_URL
  }
  return null;
}

/**
 * Lazily initializes the server Supabase client so missing env vars never crash
 * unrelated Express endpoints at Vercel cold start.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (cachedSupabase) return cachedSupabase;

  const url = resolveSupabaseUrl();
  const key = (process.env.SUPABASE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!url || !key) {
    if (!warnedMissingKey) {
      warnedMissingKey = true;
      const missing = [
        !url && 'SUPABASE_URL',
        !key && 'SUPABASE_KEY / SUPABASE_SERVICE_ROLE_KEY',
      ]
        .filter(Boolean)
        .join(', ');
      console.warn(`Supabase disabled: missing/invalid ${missing}.`);
    }
    return null;
  }

  cachedSupabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedSupabase;
}

export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    if (prop === 'then') return undefined;
    const client = getSupabaseClient();
    if (!client) {
      throw new Error('Supabase server client unavailable: missing SUPABASE_KEY / SUPABASE_SERVICE_ROLE_KEY');
    }
    const val = Reflect.get(client, prop, client);
    return typeof val === 'function' ? val.bind(client) : val;
  },
});

export interface UploadResult {
  url: string;
  path: string;
  originalName: string;
}

// Upload a file buffer to Supabase Storage
export async function uploadToSupabase(
  buffer: Buffer,
  originalName: string,
  bucket: string = 'sagedo-orders'
): Promise<UploadResult> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase server client unavailable: missing SUPABASE_KEY / SUPABASE_SERVICE_ROLE_KEY');
  }

  const timestamp = Date.now();
  const cleanName = originalName.replace(/[^a-zA-Z0-9.-]/g, '_');
  const path = `${timestamp}-${cleanName}`;

  const { error } = await client.storage
    .from(bucket)
    .upload(path, buffer, {
      contentType: 'application/octet-stream',
      upsert: false,
    });

  if (error) {
    console.error('Supabase upload error:', error);
    throw error;
  }

  const {
    data: { publicUrl },
  } = client.storage.from(bucket).getPublicUrl(path);

  return {
    url: publicUrl,
    path,
    originalName,
  };
}

// Upload multiple files
export async function uploadMultipleToSupabase(
  files: { buffer: Buffer; originalName: string }[],
  bucket: string = 'sagedo-orders'
): Promise<UploadResult[]> {
  const uploadPromises = files.map((file) =>
    uploadToSupabase(file.buffer, file.originalName, bucket)
  );
  return Promise.all(uploadPromises);
}

// Delete a file from Supabase Storage
export async function deleteFromSupabase(
  path: string,
  bucket: string = 'sagedo-orders'
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) {
    return false;
  }

  const { error } = await client.storage.from(bucket).remove([path]);

  if (error) {
    console.error('Supabase delete error:', error);
    return false;
  }
  return true;
}

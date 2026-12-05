/**
 * SAGEDO - Serverless Careers Application Endpoint
 * Path: api/careers.ts
 * Runtime: Vercel Serverless Function (Node.js)
 *
 * Follows the security & hardening pattern of api/testimonials.ts:
 * - POST only (405)
 * - 8KB payload limit (413)
 * - Honeypot spam check (400)
 * - In-memory per-IP rate limiting (429)
 * - Zod schema validation (400)
 * - Service-role Supabase insert into public.career_applications (201)
 * - Best-effort Telegram / Resend email / webhook alert if env vars are present
 */

import type { IncomingMessage, ServerResponse } from 'http';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

export interface VercelRequest extends IncomingMessage {
  query?: Partial<{ [key: string]: string | string[] }>;
  cookies?: Partial<{ [key: string]: string }>;
  body?: any;
}

export interface VercelResponse extends ServerResponse {
  send?: (body: any) => VercelResponse;
  json?: (jsonBody: any) => VercelResponse;
  status: (statusCode: number) => VercelResponse;
  redirect?: (statusOrUrl: string | number, url?: string) => VercelResponse;
}

const MAX_PAYLOAD_BYTES = 8192;

const careerApplicationSchema = z.object({
  name: z.string({ required_error: 'Full name is required' }).trim().min(1, 'Full name is required').max(150),
  email: z.string({ required_error: 'Email is required' }).trim().email('Valid email address is required').max(200),
  whatsapp: z
    .string({ required_error: 'WhatsApp number is required' })
    .trim()
    .refine((val) => {
      const cleaned = val.replace(/[\s\-()]/g, '');
      return /^\+?\d{10,15}$/.test(cleaned);
    }, 'Valid 10-digit WhatsApp number is required'),
  linkedin: z.string().trim().max(500).optional().default(''),
  portfolio: z.string().trim().max(500).optional().default(''),
  role: z.string({ required_error: 'Role is required' }).trim().min(1, 'Role selection is required').max(150),
  experience: z.string({ required_error: 'Experience is required' }).trim().min(1, 'Experience selection is required').max(100),
  whySagedo: z.string().trim().max(4000).optional(),
  why_sagedo: z.string().trim().max(4000).optional(),
  // Honeypot fields
  hp: z.string().max(100).optional(),
  website: z.string().max(100).optional(),
});

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

const rateLimitMap = new Map<string, RateLimitRecord>();
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 10;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const record = rateLimitMap.get(ip);

  if (rateLimitMap.size > 2000) {
    for (const [key, val] of rateLimitMap.entries()) {
      if (val.resetTime <= now) rateLimitMap.delete(key);
    }
  }

  if (!record || record.resetTime <= now) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }

  if (record.count >= MAX_REQUESTS_PER_WINDOW) {
    return true;
  }

  record.count += 1;
  return false;
}

function getClientIp(req: IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') return forwarded.split(',')[0].trim();
  if (Array.isArray(forwarded) && forwarded.length > 0) return forwarded[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

function escapeHtml(text: string | undefined | null): string {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

let cachedSupabase: SupabaseClient | null = null;

function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL || 'https://zsevqsmpvgoipwlhzjoy.supabase.co';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;

  if (!cachedSupabase) {
    cachedSupabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedSupabase;
}

function sendJson(res: VercelResponse, statusCode: number, data: Record<string, any>): void {
  const body = JSON.stringify(data);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', Buffer.byteLength(body, 'utf-8').toString());
  if (typeof res.status === 'function') {
    res.status(statusCode);
  } else {
    res.statusCode = statusCode;
  }
  res.end(body);
}

async function readRequestBody(req: VercelRequest): Promise<{ raw?: string; errorCode?: number }> {
  const contentLength = req.headers['content-length'];
  if (contentLength && parseInt(contentLength, 10) > MAX_PAYLOAD_BYTES) {
    return { errorCode: 413 };
  }

  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf-8') > MAX_PAYLOAD_BYTES) return { errorCode: 413 };
      return { raw: req.body };
    }
    if (typeof req.body === 'object') {
      const serialized = JSON.stringify(req.body);
      if (Buffer.byteLength(serialized, 'utf-8') > MAX_PAYLOAD_BYTES) return { errorCode: 413 };
      return { raw: serialized };
    }
  }

  return new Promise((resolve) => {
    let accumulated = '';
    let bytesRead = 0;

    req.on('data', (chunk: Buffer | string) => {
      const chunkBytes = typeof chunk === 'string' ? Buffer.byteLength(chunk, 'utf-8') : chunk.length;
      bytesRead += chunkBytes;
      if (bytesRead > MAX_PAYLOAD_BYTES) {
        resolve({ errorCode: 413 });
        req.destroy();
        return;
      }
      accumulated += chunk.toString();
    });

    req.on('end', () => resolve({ raw: accumulated }));
    req.on('error', () => resolve({ errorCode: 400 }));
  });
}

async function dispatchCareerAlerts(record: {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  linkedin: string;
  portfolio: string;
  role: string;
  experience: string;
  whySagedo: string;
}): Promise<void> {
  const tasks: Promise<any>[] = [];
  const adminEmail = process.env.ADMIN_EMAIL || 'mukul@sagedo.in';
  const resendApiKey = process.env.RESEND_API_KEY;
  const telegramToken = process.env.TELEGRAM_BOT_TOKEN;
  const telegramChatId = process.env.TELEGRAM_CHAT_ID;
  const webhookUrl = process.env.LEAD_ALERT_WEBHOOK_URL || process.env.WHATSAPP_WEBHOOK_URL;

  const summaryLines = [
    `Career Application #${record.id.slice(0, 8)}`,
    `Name: ${record.name}`,
    `Role: ${record.role} (${record.experience})`,
    `WhatsApp: ${record.whatsapp}`,
    `Email: ${record.email}`,
    `LinkedIn: ${record.linkedin || 'N/A'}`,
    `Portfolio: ${record.portfolio || 'N/A'}`,
    `Why SAGE DO: ${record.whySagedo}`,
  ];

  if (resendApiKey) {
    tasks.push(
      fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'SAGE DO <noreply@sagedo.in>',
          to: [adminEmail],
          reply_to: record.email,
          subject: `New Career Application: ${escapeHtml(record.role)} — ${escapeHtml(record.name)}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px;">
              <h2>New Career Application</h2>
              <p><strong>ID:</strong> ${escapeHtml(record.id)}</p>
              <p><strong>Name:</strong> ${escapeHtml(record.name)}</p>
              <p><strong>Role:</strong> ${escapeHtml(record.role)}</p>
              <p><strong>Experience:</strong> ${escapeHtml(record.experience)}</p>
              <p><strong>WhatsApp:</strong> ${escapeHtml(record.whatsapp)}</p>
              <p><strong>Email:</strong> ${escapeHtml(record.email)}</p>
              <p><strong>LinkedIn:</strong> ${escapeHtml(record.linkedin || 'Not provided')}</p>
              <p><strong>Portfolio:</strong> ${escapeHtml(record.portfolio || 'Not provided')}</p>
              <p><strong>Why SAGE DO:</strong> ${escapeHtml(record.whySagedo)}</p>
            </div>
          `,
        }),
        signal: AbortSignal.timeout(4000),
      })
    );
  }

  if (telegramToken && telegramChatId) {
    tasks.push(
      fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: telegramChatId,
          text: summaryLines.join('\n'),
        }),
        signal: AbortSignal.timeout(4000),
      })
    );
  }

  if (webhookUrl) {
    tasks.push(
      fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'career_application',
          ...record,
          source: 'sagedo.in/careers',
          submittedAt: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(3000),
      })
    );
  }

  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
  }

  const clientIp = getClientIp(req);
  if (isRateLimited(clientIp)) {
    return sendJson(res, 429, { error: 'Too many requests. Please try again later.' });
  }

  const { raw, errorCode } = await readRequestBody(req);
  if (errorCode) {
    const errorMsg = errorCode === 413 ? 'Payload too large. Maximum 8KB allowed.' : 'Bad request body.';
    return sendJson(res, errorCode, { error: errorMsg });
  }

  let parsedJson: any;
  try {
    parsedJson = raw ? JSON.parse(raw) : {};
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON payload.' });
  }

  if (parsedJson.hp || parsedJson.website) {
    return sendJson(res, 400, { error: 'Spam submission rejected.' });
  }

  const validation = careerApplicationSchema.safeParse(parsedJson);
  if (!validation.success) {
    const firstIssue = validation.error.issues[0];
    return sendJson(res, 400, { error: firstIssue ? firstIssue.message : 'Validation failed.' });
  }

  const d = validation.data;
  const whySagedo = (d.whySagedo || d.why_sagedo || '').trim();
  if (!whySagedo) {
    return sendJson(res, 400, { error: 'Please explain why you want to join SAGE DO.' });
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return sendJson(res, 500, { error: 'Server configuration error.' });
  }

  try {
    const { data, error: insertError } = await supabase
      .from('career_applications')
      .insert([
        {
          name: d.name,
          email: d.email,
          whatsapp: d.whatsapp,
          linkedin: d.linkedin || null,
          portfolio: d.portfolio || null,
          role: d.role,
          experience: d.experience,
          why_sagedo: whySagedo,
          status: 'new',
        },
      ])
      .select('id')
      .single();

    if (insertError || !data?.id) {
      console.error('Supabase career_applications insert failed:', insertError?.message || 'Missing ID');
      return sendJson(res, 500, { error: 'Failed to save application. Please use WhatsApp or try again.' });
    }

    await dispatchCareerAlerts({
      id: data.id,
      name: d.name,
      email: d.email,
      whatsapp: d.whatsapp,
      linkedin: d.linkedin,
      portfolio: d.portfolio,
      role: d.role,
      experience: d.experience,
      whySagedo,
    });

    return sendJson(res, 201, {
      success: true,
      id: data.id,
      message: 'Application received successfully.',
    });
  } catch (err: any) {
    console.error('Unexpected error in /api/careers:', err?.message || err);
    return sendJson(res, 500, { error: 'Internal server error while saving application.' });
  }
}

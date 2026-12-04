import Razorpay from 'razorpay';
import crypto from 'crypto';

// Lazy-loaded Razorpay instance to ensure env vars are ready
let razorpayInstance: Razorpay | null = null;
let cachedKeyId: string | null = null;

export type RazorpayKeyMode = 'test' | 'live' | 'unconfigured';

export function getRazorpayKeyPrefix(keyId: string | undefined | null): string {
  const trimmed = (keyId || '').trim();
  if (!trimmed) return 'unset';
  if (trimmed.startsWith('rzp_test_')) return 'rzp_test_';
  if (trimmed.startsWith('rzp_live_')) return 'rzp_live_';
  return 'unknown_prefix';
}

export function getRazorpayKeyMode(keyId?: string | null): RazorpayKeyMode {
  const resolved = (keyId ?? process.env.RAZORPAY_KEY_ID ?? '').trim();
  if (resolved.startsWith('rzp_test_')) return 'test';
  if (resolved.startsWith('rzp_live_')) return 'live';
  return 'unconfigured';
}

export function getPublicRazorpayKeyId(): string {
  return (process.env.RAZORPAY_KEY_ID || '').trim();
}

export function isRazorpayProductionEnv(): boolean {
  return process.env.VERCEL_ENV === 'production';
}

function getRazorpay(): Razorpay {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();

  if (!keyId || !keySecret) {
    throw new Error('Razorpay credentials not configured');
  }

  const mode = getRazorpayKeyMode(keyId);
  if (mode === 'live' && !isRazorpayProductionEnv()) {
    throw new Error('Refusing to use rzp_live_ Razorpay credentials outside production. Configure rzp_test_ keys.');
  }

  if (!razorpayInstance || cachedKeyId !== keyId) {
    console.log('Initializing Razorpay:', {
      keyPrefix: getRazorpayKeyPrefix(keyId),
      mode,
      hasSecret: Boolean(keySecret),
    });

    razorpayInstance = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
    cachedKeyId = keyId;
  }

  return razorpayInstance;
}

export interface RazorpayErrorReason {
  statusCode: number | null;
  code: string | null;
  description: string;
}

/**
 * Extracts a safe, bounded error summary from Razorpay SDK rejections without exposing keys.
 */
export function formatRazorpayError(err: unknown): RazorpayErrorReason {
  const anyErr = err as {
    statusCode?: unknown;
    status?: unknown;
    code?: unknown;
    message?: unknown;
    error?: { code?: unknown; description?: unknown; reason?: unknown };
  } | null | undefined;

  const statusCode =
    typeof anyErr?.statusCode === 'number'
      ? anyErr.statusCode
      : typeof anyErr?.status === 'number'
      ? anyErr.status
      : null;

  const code =
    typeof anyErr?.error?.code === 'string' && anyErr.error.code.trim()
      ? anyErr.error.code.trim()
      : typeof anyErr?.code === 'string' && anyErr.code.trim()
      ? anyErr.code.trim()
      : null;

  const rawDesc =
    anyErr?.error?.description ??
    anyErr?.error?.reason ??
    anyErr?.message ??
    'Unknown payment gateway error';

  const description =
    String(rawDesc)
      .replace(/rzp_(?:test|live)_[A-Za-z0-9]+/g, '[redacted-key]')
      .replace(/\bBasic\s+[A-Za-z0-9+/=]+/gi, 'Basic [redacted]')
      .replace(/\bkey_(?:id|secret)\s*[=:]\s*\S+/gi, '[redacted]')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120) || 'Unknown payment gateway error';

  return { statusCode, code, description };
}

export async function createPaymentOrder(amount: number, orderId: string) {
  const razorpay = getRazorpay();
  const amountPaise = Math.round(amount * 100);
  if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
    throw new Error('Invalid payment amount for Razorpay order creation');
  }

  try {
    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: `rcpt_${orderId.slice(0, 32)}`,
      notes: {
        orderId,
      },
    });
    return order;
  } catch (err) {
    console.error('Razorpay orders.create failed:', formatRazorpayError(err));
    throw err;
  }
}

export function verifyPaymentSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string
): boolean {
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!keySecret || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return false;
  }

  const text = `${razorpayOrderId}|${razorpayPaymentId}`;
  const generatedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(text)
    .digest('hex');

  const expectedBuf = Buffer.from(generatedSignature, 'utf8');
  const providedBuf = Buffer.from(razorpaySignature.trim(), 'utf8');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

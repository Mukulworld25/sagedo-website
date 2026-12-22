import https from 'https';
import { Resend } from 'resend';
import { CONTACT } from '../shared/contact.js';
import { getOrderStatusMeta, type AdminOrderStatus } from '../shared/orderWorkflow.js';

export interface AlertChannelResult {
  ok: boolean;
  status: number | null;
  error: string | null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let cachedResendKey: string | undefined = undefined;
let cachedResendClient: any = null;

function getResendClient() {
  const key = (process.env.RESEND_API_KEY || '').trim();
  if (!key) {
    return {
      emails: {
        send: async (params: any) => {
          console.log('[MOCK EMAIL] Would send to:', params.to, 'Subject:', params.subject);
          return { data: { id: 'mock-id' }, error: null };
        },
      },
    } as any;
  }
  if (!cachedResendClient || cachedResendKey !== key) {
    cachedResendKey = key;
    cachedResendClient = new Resend(key);
  }
  return cachedResendClient;
}

function sanitizeAlertText(raw: unknown, extraSecrets: Array<string | undefined | null> = []): string {
  let msg = String(raw || 'Unknown error');
  msg = msg
    .replace(/bot\d+:[A-Za-z0-9_-]+/gi, 'bot[redacted]')
    .replace(/\bre_[A-Za-z0-9_-]+/g, 're_[redacted]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]');
  for (const s of extraSecrets) {
    const clean = (s || '').trim();
    if (clean && clean.length >= 4) {
      msg = msg.split(clean).join('[redacted]');
    }
  }
  return msg.replace(/\s+/g, ' ').trim().slice(0, 200) || 'Unknown error';
}

function logResendFailure(context: string, error: unknown): { status: number | null; message: string } {
  const anyErr = error as { statusCode?: unknown; status?: unknown; name?: unknown; message?: unknown } | null | undefined;
  const status =
    typeof anyErr?.statusCode === 'number'
      ? anyErr.statusCode
      : typeof anyErr?.status === 'number'
      ? anyErr.status
      : null;
  const message = sanitizeAlertText(anyErr?.message ?? error, [process.env.RESEND_API_KEY]);
  console.error(`${context}:`, { status, name: anyErr?.name || null, message });
  return { status, message };
}

function defaultTelegramHttpsPost(
  token: string,
  chatId: string,
  text: string,
  timeoutMs: number
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({ chat_id: chatId, text });
    const req = https.request(
      {
        hostname: 'api.telegram.org',
        port: 443,
        path: `/bot${token}/sendMessage`,
        method: 'POST',
        family: 4, // Avoid IPv6 connect stalls on serverless AWS Mumbai (bom1)
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload, 'utf8'),
        },
        timeout: timeoutMs,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Telegram request timed out after ${timeoutMs}ms`));
    });
    req.on('error', (err) => reject(err));
    req.write(payload);
    req.end();
  });
}

export const emailDeps = {
  getResendClient,
  sendTelegramPost: defaultTelegramHttpsPost,
  telegramTimeoutMs: 7500,
};

let loggedStartupMissingTelegram = false;
function logMissingTelegramOnceOnStartup(token: string, chatId: string): void {
  if (loggedStartupMissingTelegram) return;
  loggedStartupMissingTelegram = true;
  const missing = [
    !token ? 'TELEGRAM_BOT_TOKEN' : null,
    !chatId ? 'TELEGRAM_CHAT_ID' : null,
  ].filter(Boolean);
  if (missing.length > 0 && process.env.NODE_ENV !== 'test') {
    console.warn(`Telegram startup check: missing env var(s): ${missing.join(', ')}`);
  }
}

// Lazy proxy preserving existing resend.emails.send calls while picking up runtime env keys
const resend = {
  emails: {
    send: (params: any) => emailDeps.getResendClient().emails.send(params),
  },
};

// Admin email for notifications
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'mukul@sagedo.in';

// ============================================
// Interfaces
// ============================================
// Utility to sanitize input for HTML emails (Anti-XSS / Anti-Injection)
export const escapeHtml = (text: string | undefined | null): string => {
  if (!text) return '';
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
};
export const sanitize = escapeHtml;

interface OrderEmailData {
  customerName: string;
  customerEmail: string;
  orderId: string;
  serviceName: string;
  amount: number;
  orderDate: string;
  isFree?: boolean;
  paymentId?: string;
  phone?: string;
  requirementsSummary?: string;
  skipAdminEmail?: boolean;
}

interface DeliveryEmailData extends OrderEmailData {
  deliveryNotes?: string;
  deliveryFileUrls?: string[];
}

interface PaymentEmailData extends OrderEmailData {
  paymentMethod: string;
}

// ============================================
// 1. ORDER CONFIRMATION EMAIL
// ============================================
export async function sendOrderConfirmationEmail(data: OrderEmailData) {
  const shortId = data.orderId.slice(0, 8);
  const amountText = data.isFree ? 'FREE (Golden Ticket Used)' : `INR ${data.amount}`;

  const subject = data.isFree
    ? `Order Confirmed (Golden Ticket) #${shortId} - SAGEDO`
    : `Order Confirmed #${shortId} - SAGEDO`;

  const customerHtml = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #1a1a2e; color: #ffffff; padding: 30px; border-radius: 16px;">
      <div style="text-align: center; margin-bottom: 24px;">
        <img src="https://sagedo.in/sagedo_logo_pro_clean.png" alt="SAGEDO" style="width: 60px; height: 60px;" />
        <p style="color: #f43f5e; font-weight: bold; margin: 8px 0 0 0; font-size: 18px;">SAGEDO</p>
      </div>
      <h1 style="color: #10b981; font-size: 24px; margin-bottom: 16px;">
        ${data.isFree ? 'Your Golden Ticket Order Is Confirmed' : 'Payment Received and Order Confirmed'}
      </h1>

      <p style="font-size: 16px; color: #e2e8f0;">Hi ${sanitize(data.customerName || 'Customer')},</p>

      <p style="font-size: 15px; color: #e2e8f0; line-height: 1.6;">
        Thank you for ordering with SAGEDO. Your order details are recorded below and our team has started reviewing your brief.
      </p>

      <div style="background: #2d2d44; padding: 20px; border-radius: 12px; margin: 20px 0; border-left: 4px solid #10b981;">
        <p style="margin: 6px 0; color: #e2e8f0;"><strong>Order ID:</strong> ${sanitize(data.orderId)} (#${shortId})</p>
        <p style="margin: 6px 0; color: #e2e8f0;"><strong>Package:</strong> ${sanitize(data.serviceName)}</p>
        <p style="margin: 6px 0; color: #e2e8f0;"><strong>Amount:</strong> ${sanitize(amountText)}</p>
        ${data.paymentId ? `<p style="margin: 6px 0; color: #e2e8f0;"><strong>Payment Reference:</strong> ${sanitize(data.paymentId)}</p>` : ''}
        <p style="margin: 6px 0; color: #e2e8f0;"><strong>Date:</strong> ${sanitize(data.orderDate)}</p>
      </div>

      <div style="background: #23233a; padding: 18px; border-radius: 12px; margin: 20px 0;">
        <p style="margin: 0 0 8px 0; color: #ffffff; font-weight: bold;">What happens next</p>
        <ol style="margin: 0; padding-left: 18px; color: #cbd5e1; font-size: 14px; line-height: 1.6;">
          <li>Our specialist reviews your requirements within 2 business hours.</li>
          <li>If anything needs clarification, we reach out by email or WhatsApp at ${CONTACT.phone}.</li>
          <li>Completed work and milestone updates appear directly in your dashboard.</li>
        </ol>
      </div>

      <p style="font-size: 14px; color: #e2e8f0;">
        Track your order: <a href="https://sagedo.in/dashboard" style="color: #f43f5e;">https://sagedo.in/dashboard</a><br>
        Refund policy: <a href="https://sagedo.in/refund-policy" style="color: #f43f5e;">https://sagedo.in/refund-policy</a>
      </p>

      <p style="margin-top: 28px; color: #94a3b8; font-size: 14px;">
        The ${CONTACT.brandName} Team<br>
        WhatsApp: ${CONTACT.phone}
      </p>
    </div>
  `;

  try {
    // Send to customer
    const { data: result, error } = await resend.emails.send({
      from: 'SAGEDO <noreply@sagedo.in>',
      to: [data.customerEmail],
      subject,
      html: customerHtml,
    });

    if (error) {
      const info = logResendFailure('Resend error (customer)', error);
      throw new Error(info.message);
    }
    console.log('Order confirmation email sent to:', data.customerEmail, 'ID:', result?.id);

    if (!data.skipAdminEmail) {
      const adminTarget = (process.env.ADMIN_EMAIL || ADMIN_EMAIL).trim();
      const { error: adminError } = await resend.emails.send({
        from: 'SAGEDO <noreply@sagedo.in>',
        to: [adminTarget],
        subject: `New Order #${shortId} - ${data.serviceName} - ${amountText}`,
        html: `
          <div style="font-family: Arial, sans-serif;">
            <h2>New Order Received</h2>
            <p><strong>Order ID:</strong> ${sanitize(data.orderId)}</p>
            <p><strong>Customer:</strong> ${sanitize(data.customerName)} (${sanitize(data.customerEmail)})</p>
            ${data.phone ? `<p><strong>Phone:</strong> ${sanitize(data.phone)}</p>` : ''}
            <p><strong>Service:</strong> ${sanitize(data.serviceName)}</p>
            <p><strong>Amount:</strong> ${sanitize(amountText)}</p>
            ${data.requirementsSummary ? `<p><strong>Requirements:</strong> ${sanitize(data.requirementsSummary)}</p>` : ''}
            <p><strong>Date:</strong> ${sanitize(data.orderDate)}</p>
          </div>
        `,
      });

      if (adminError) {
        logResendFailure('Resend error (admin)', adminError);
      }
    }
  } catch (error) {
    console.error('Failed to send order confirmation email:', error);
    throw error;
  }
}

// ============================================
// 2. PAYMENT SUCCESS EMAIL
// ============================================
export async function sendPaymentSuccessEmail(data: PaymentEmailData) {
  const shortId = data.orderId.slice(0, 8);

  try {
    const { error } = await resend.emails.send({
      from: 'SAGEDO <noreply@sagedo.in>',
      to: [data.customerEmail],
      subject: `Payment Confirmed #${shortId} - SAGEDO`,
      html: `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #1a1a2e; color: #ffffff; padding: 30px; border-radius: 16px;">
          <h1 style="color: #10b981; font-size: 28px;">💳 Payment Successful!</h1>
          <p style="color: #e2e8f0;">Hey ${sanitize(data.customerName)}! Your payment of ₹${data.amount} has been received.</p>
          <div style="background: #2d2d44; padding: 20px; border-radius: 12px; margin: 20px 0;">
            <p style="color: #e2e8f0;"><strong>Order ID:</strong> #${shortId}</p>
            <p style="color: #e2e8f0;"><strong>Service:</strong> ${sanitize(data.serviceName)}</p>
            <p style="color: #e2e8f0;"><strong>Amount:</strong> ₹${data.amount}</p>
            <p style="color: #e2e8f0;"><strong>Payment Method:</strong> ${sanitize(data.paymentMethod)}</p>
          </div>
          <p style="color: #94a3b8;">We're now working on your order! 🚀</p>
        </div>
      `,
    });

    if (error) {
      console.error('Payment email error:', error);
      throw new Error(error.message);
    }
    console.log('✉️ Payment success email sent to:', data.customerEmail);
  } catch (error) {
    console.error('Failed to send payment email:', error);
    throw error;
  }
}

// ============================================
// 3. ORDER DELIVERED EMAIL
// ============================================
export async function sendOrderDeliveredEmail(data: DeliveryEmailData) {
  const shortId = data.orderId.slice(0, 8);

  try {
    const { error } = await resend.emails.send({
      from: 'SAGEDO <noreply@sagedo.in>',
      to: [data.customerEmail],
      subject: `🎉 Order Delivered #${shortId} - SAGEDO`,
      html: `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #1a1a2e; color: #ffffff; padding: 30px; border-radius: 16px;">
          <div style="text-align: center; margin-bottom: 20px;">
            <img src="https://sagedo.in/sagedo_logo.png" alt="SAGEDO" style="width: 120px; height: auto;" />
          </div>
          <h1 style="color: #10b981; font-size: 28px;">🎉 Your Order is Delivered!</h1>
          <p style="color: #e2e8f0;">Hey ${data.customerName}! Great news - your order is complete!</p>
          
          <div style="background: #2d2d44; padding: 20px; border-radius: 12px; margin: 20px 0;">
            <p style="color: #e2e8f0;"><strong>Order ID:</strong> #${shortId}</p>
            <p style="color: #e2e8f0;"><strong>Service:</strong> ${data.serviceName}</p>
            ${data.deliveryNotes ? `<p style="color: #e2e8f0;"><strong>Notes:</strong> ${data.deliveryNotes}</p>` : ''}
          </div>
          
          ${data.deliveryFileUrls && data.deliveryFileUrls.length > 0 ? `
          <div style="background: #10b981; padding: 20px; border-radius: 12px; margin: 20px 0;">
            <p style="color: #ffffff; font-weight: bold; margin-bottom: 10px;">📎 Your Delivered Files:</p>
            ${data.deliveryFileUrls.map((url, i) => `
              <a href="${url}" style="display: block; color: #ffffff; background: rgba(255,255,255,0.2); padding: 10px 16px; border-radius: 8px; margin: 5px 0; text-decoration: none;">
                📄 Download File ${i + 1}
              </a>
            `).join('')}
          </div>
          ` : ''}
          
          <p style="color: #e2e8f0;">
            🔗 <a href="https://sagedo.in/dashboard" style="color: #f43f5e;">View in Dashboard</a>
          </p>
          
          <p style="color: #e2e8f0; margin-top: 20px;">
            📝 <a href="https://sagedo.in/about" style="color: #f43f5e;">Leave us feedback!</a>
          </p>
          
          <p style="margin-top: 32px; color: #94a3b8; font-size: 14px;">
            Thanks for choosing ${CONTACT.brandName}.<br>
            - The ${CONTACT.brandName} Team
          </p>
        </div>
      `,
    });

    if (error) {
      console.error('Delivery email error:', error);
      throw new Error(error.message);
    }
    console.log('✉️ Order delivered email sent to:', data.customerEmail);
  } catch (error) {
    console.error('Failed to send delivery email:', error);
    throw error;
  }
}

// ============================================
// 4. ACCOUNT DELETION EMAIL
// ============================================
export async function sendAccountDeletionEmail(email: string, name: string) {
  try {
    const { error } = await resend.emails.send({
      from: 'SAGEDO <noreply@sagedo.in>',
      to: [email],
      subject: 'Account Deleted - SAGEDO',
      html: `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #1a1a2e; color: #ffffff; padding: 30px; border-radius: 16px;">
          <h1 style="color: #f43f5e; font-size: 28px;">Account Deleted</h1>
          <p style="color: #e2e8f0;">Hey ${name},</p>
          <p style="color: #e2e8f0;">Your SAGEDO account has been permanently deleted as requested.</p>
          <p style="color: #94a3b8; margin-top: 20px;">We're sad to see you go! If you change your mind, you can always create a new account.</p>
          <p style="margin-top: 32px; color: #94a3b8; font-size: 14px;">— The ${CONTACT.brandName} Team</p>
        </div>
      `,
    });

    if (error) {
      console.error('Account deletion email error:', error);
    }
    console.log('✉️ Account deletion email sent to:', email);
  } catch (error) {
    console.error('Failed to send account deletion email:', error);
  }
}

// ============================================
// 5. PASSWORD RESET EMAIL
// ============================================
export async function sendPasswordResetEmail(email: string, name: string, resetToken: string) {
  const resetLink = `https://sagedo.in/reset-password?token=${resetToken}`;

  try {
    const { error } = await resend.emails.send({
      from: 'SAGEDO <noreply@sagedo.in>',
      to: [email],
      subject: 'Reset Your Password - SAGEDO',
      html: `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #1a1a2e; color: #ffffff; padding: 30px; border-radius: 16px;">
          <h1 style="color: #f43f5e; font-size: 28px;">Reset Your Password 🔐</h1>
          <p style="color: #e2e8f0;">Hey ${name},</p>
          <p style="color: #e2e8f0;">You requested to reset your password. Click the button below to create a new password:</p>
          
          <div style="text-align: center; margin: 32px 0;">
            <a href="${resetLink}" style="display: inline-block; background: linear-gradient(to right, #f43f5e, #ef4444); color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: bold;">
              Reset Password
            </a>
          </div>
          
          <p style="color: #94a3b8; font-size: 14px;">This link expires in 1 hour. If you didn't request this, you can safely ignore this email.</p>
          
          <p style="margin-top: 32px; color: #94a3b8; font-size: 14px;">— The ${CONTACT.brandName} Team</p>
        </div>
      `,
    });

    if (error) {
      console.error('Password reset email error:', error);
      throw new Error(error.message);
    }
    console.log('✉️ Password reset email sent to:', email);
  } catch (error) {
    console.error('Failed to send password reset email:', error);
    throw error;
  }

}


// ============================================
// 6. CONTACT FORM EMAIL (TO ADMIN)
// ============================================
export async function sendContactEmail(name: string, email: string, subject: string, message: string) {
  try {
    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeSubject = escapeHtml(subject);
    const safeMessage = escapeHtml(message);
    const trimmedReplyTo = String(email || '').trim();
    const adminTarget = (process.env.ADMIN_EMAIL || ADMIN_EMAIL).trim();

    if (!(process.env.RESEND_API_KEY || '').trim()) {
      console.warn('Contact email skipped: missing RESEND_API_KEY');
    }

    const emailPayload: Record<string, unknown> = {
      from: 'SAGEDO Contact <noreply@sagedo.in>',
      to: [adminTarget],
      subject: `New Contact Message: ${safeSubject}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e1e1e1; padding: 20px; border-radius: 8px;">
          <h2 style="color: #333;">New Contact Message Received</h2>
          <div style="background: #f9f9f9; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p><strong>Name:</strong> ${safeName}</p>
            <p><strong>Email / Contact:</strong> ${safeEmail}</p>
            <p><strong>Subject:</strong> ${safeSubject}</p>
          </div>
          <div style="margin: 20px 0;">
            <p style="font-weight: bold;">Message:</p>
            <p style="white-space: pre-wrap; color: #555;">${safeMessage}</p>
          </div>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="color: #888; font-size: 12px;">This message was sent via the SAGEDO website.</p>
        </div>
      `,
    };
    if (EMAIL_RE.test(trimmedReplyTo)) {
      emailPayload.replyTo = trimmedReplyTo;
    }

    const { error } = await resend.emails.send(emailPayload);

    if (error) {
      const info = logResendFailure('Contact email error', error);
      throw new Error(info.message);
    }
    console.log('Contact email sent to admin:', adminTarget);
  } catch (error) {
    console.error('Failed to send contact email:', sanitizeAlertText(error, [process.env.RESEND_API_KEY]));
    // Don't throw here, to avoid breaking the user experience if email fails but DB save works
  }
}


// ============================================
// 7. EMAIL VERIFICATION EMAIL
// ============================================
export async function sendVerificationEmail(email: string, name: string, token: string) {
  const verifyLink = `https://sagedo.in/verify-email?token=${token}`;

  try {
    const { error } = await resend.emails.send({
      from: 'SAGEDO <noreply@sagedo.in>',
      to: [email],
      subject: 'Verify your email - SAGEDO',
      html: `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #1a1a2e; color: #ffffff; padding: 30px; border-radius: 16px;">
          <h1 style="color: #f43f5e; font-size: 28px;">Verify Your Email 📧</h1>
          <p style="color: #e2e8f0;">Hey ${name},</p>
          <p style="color: #e2e8f0;">Welcome to SAGEDO! Please verify your email address to get started.</p>
          
          <div style="text-align: center; margin: 32px 0;">
            <a href="${verifyLink}" style="display: inline-block; background: linear-gradient(to right, #10b981, #059669); color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: bold;">
              Verify Email
            </a>
          </div>
          
          <p style="color: #94a3b8; font-size: 14px;">If you didn't create an account, you can safely ignore this email.</p>
          
          <p style="margin-top: 32px; color: #94a3b8; font-size: 14px;">— The ${CONTACT.brandName} Team</p>
        </div>
      `,
    });

    if (error) {
      console.error('Verification email error:', error);
      throw new Error(error.message);
    }
    console.log('✉️ Verification email sent to:', email);
  } catch (error) {
    console.error('Failed to send verification email:', error);
    throw error;
  }
}

// ============================================
// 8. WELCOME EMAIL (NEW USER)
// ============================================
export async function sendWelcomeEmail(email: string, name: string) {
  try {
    const { error } = await resend.emails.send({
      from: 'SAGEDO <noreply@sagedo.in>',
      to: [email],
      subject: 'Welcome to the Future of Work! 🚀 - SAGEDO',
      html: `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #1a1a2e; color: #ffffff; padding: 30px; border-radius: 16px;">
          <h1 style="color: #f43f5e; font-size: 28px;">Welcome to SAGEDO! 🌟</h1>
          <p style="color: #e2e8f0;">Hey ${name},</p>
          <p style="color: #e2e8f0;">Thanks for joining the revolution. You just took the first step towards smarter business execution.</p>
          
          <div style="background: #2d2d44; padding: 20px; border-radius: 12px; margin: 20px 0; border-left: 4px solid #10b981;">
            <p style="color: #ffffff; font-weight: bold; margin: 0 0 10px 0;">🚀 Quick Start Guide:</p>
            <ul style="color: #e2e8f0; padding-left: 20px; margin: 0;">
              <li style="margin-bottom: 8px;">Check your <strong>Dashboard</strong> for free AI tools.</li>
              <li style="margin-bottom: 8px;">Explore our <strong>Services</strong> to find the right execution package.</li>
              <li style="margin-bottom: 8px;">Need help? Reply to this email!</li>
            </ul>
          </div>

          <p style="color: #94a3b8;">
            <strong>Pro Tip:</strong> Book a <strong>Free Business Visibility Audit</strong> — we'll check your Google presence and give you a personalized growth roadmap. 
            <a href="https://sagedo.in/free-audit" style="color: #f43f5e; text-decoration: none;">Get your free audit here.</a>
          </p>
          
          <div style="text-align: center; margin: 32px 0;">
            <a href="https://sagedo.in/dashboard" style="display: inline-block; background: linear-gradient(to right, #f43f5e, #db2777); color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: bold;">
              Go to Dashboard
            </a>
          </div>
          
          <p style="margin-top: 32px; color: #94a3b8; font-size: 14px;">
            Questions? WhatsApp us: <strong>${CONTACT.phone}</strong>
            <br>— The ${CONTACT.brandName} Team
          </p>
        </div>
      `,
    });

    if (error) {
      console.error('Welcome email error:', error);
      throw new Error(error.message);
    }
    console.log('✉️ Welcome email sent to:', email);
  } catch (error) {
    console.error('Failed to send welcome email:', error);
    // Don't throw, just log
  }
}

// ============================================
// 9. SERVERLESS ADMIN ALERTS (TELEGRAM + EMAIL)
// Replaces legacy persistent socket admin broadcasts
// ============================================
export async function sendAdminTelegramAlertWithResult(text: string): Promise<AlertChannelResult> {
  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
  logMissingTelegramOnceOnStartup(token, chatId);

  if (!token || !chatId) {
    const missing = [
      !token ? 'TELEGRAM_BOT_TOKEN' : null,
      !chatId ? 'TELEGRAM_CHAT_ID' : null,
    ].filter(Boolean);
    const errMsg = `Missing ${missing.join(' and ')}`;
    console.warn(`Telegram admin alert skipped (per-request): ${errMsg}`);
    return { ok: false, status: null, error: errMsg };
  }

  try {
    const resp = await emailDeps.sendTelegramPost(token, chatId, text, emailDeps.telegramTimeoutMs);
    let parsed: any = null;
    try {
      parsed = JSON.parse(resp.body);
    } catch {}

    if (resp.status !== 200 || parsed?.ok === false) {
      const desc = sanitizeAlertText(
        parsed?.description || resp.body || `HTTP ${resp.status}`,
        [token, chatId]
      );
      console.error('Telegram admin alert failed HTTP response:', { status: resp.status, description: desc });
      return { ok: false, status: resp.status, error: desc };
    }

    return { ok: true, status: resp.status, error: null };
  } catch (error) {
    const errMsg = sanitizeAlertText(
      (error as any)?.message || error,
      [token, chatId]
    );
    console.error('Telegram admin alert failed:', { status: null, error: errMsg });
    return { ok: false, status: null, error: errMsg };
  }
}

export async function sendAdminTelegramAlert(text: string): Promise<void> {
  await sendAdminTelegramAlertWithResult(text);
}

export async function sendAdminTestEmail(): Promise<AlertChannelResult> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const adminTarget = (process.env.ADMIN_EMAIL || '').trim();
  if (!apiKey) {
    console.warn('Admin test email skipped: missing RESEND_API_KEY');
    return { ok: false, status: null, error: 'Missing RESEND_API_KEY' };
  }
  if (!adminTarget) {
    console.warn('Admin test email skipped: missing ADMIN_EMAIL');
    return { ok: false, status: null, error: 'Missing ADMIN_EMAIL' };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: 'SAGEDO <noreply@sagedo.in>',
      to: [adminTarget],
      subject: '[TEST ALERT] SAGEDO Admin Alert Self-Test',
      html: `<div style="font-family: Arial, sans-serif; padding: 16px;"><h2>SAGEDO TEST Alert</h2><p>This is an automated admin alert self-test triggered via POST /api/admin/test-alerts. No order was created.</p><p>Timestamp: ${new Date().toISOString()}</p></div>`,
    });

    if (error) {
      const info = logResendFailure('Admin test email error', error);
      return { ok: false, status: info.status, error: info.message };
    }

    console.log('Admin test email sent:', { id: data?.id || null });
    return { ok: true, status: 200, error: null };
  } catch (error) {
    const info = logResendFailure('Admin test email exception', error);
    return { ok: false, status: info.status, error: info.message };
  }
}

export function getSupportReplyTo(): string {
  const candidate = (process.env.SUPPORT_EMAIL || CONTACT.email || process.env.ADMIN_EMAIL || '').trim();
  return EMAIL_RE.test(candidate) ? candidate : 'hello@sagedo.in';
}

export function resolveSafeEmailTarget(params: {
  customerEmail: string;
  customerName?: string | null;
  subject: string;
  isTest?: boolean;
}): { to: string; subject: string; isTestTarget: boolean } {
  const cleanEmail = (params.customerEmail || '').trim();
  const cleanName = (params.customerName || '').trim();
  const isTestTarget = Boolean(
    params.isTest ||
    /^TEST/i.test(cleanName) ||
    /^test/i.test(cleanEmail)
  );
  const adminTarget = (process.env.ADMIN_EMAIL || ADMIN_EMAIL).trim();
  const to = isTestTarget && EMAIL_RE.test(adminTarget) ? adminTarget : cleanEmail;
  const subject =
    isTestTarget && !/^\[TEST\]/i.test(params.subject)
      ? `[TEST] ${params.subject}`
      : params.subject;
  return { to, subject, isTestTarget };
}

export interface OrderStatusUpdateEmailInput {
  customerName?: string | null;
  customerEmail: string;
  orderId: string;
  serviceName: string;
  previousStatus: string;
  nextStatus: AdminOrderStatus;
  note?: string | null;
  deliveryFileUrls?: string[];
  isTest?: boolean;
}

/**
 * Plain-English order status change notification sent to customer with Reply-To support and Refund Policy link.
 * Never throws so email delivery errors cannot block status updates.
 */
export async function sendOrderStatusUpdateEmail(
  data: OrderStatusUpdateEmailInput
): Promise<AlertChannelResult> {
  const shortId = data.orderId.slice(0, 8);
  const prevMeta = getOrderStatusMeta(data.previousStatus);
  const nextMeta = getOrderStatusMeta(data.nextStatus);
  const replyTo = getSupportReplyTo();
  const rawSubject = `Order #${shortId} is now ${nextMeta.label} - ${data.serviceName}`;
  const target = resolveSafeEmailTarget({
    customerEmail: data.customerEmail,
    customerName: data.customerName,
    subject: rawSubject,
    isTest: data.isTest,
  });

  if (!EMAIL_RE.test(target.to)) {
    return { ok: false, status: null, error: 'Invalid customer email' };
  }

  const cleanNote = (data.note || '').trim();
  const files = Array.isArray(data.deliveryFileUrls) ? data.deliveryFileUrls.filter(Boolean) : [];

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #111827; color: #f9fafb; padding: 28px; border-radius: 12px;">
      <p style="color: #f43f5e; font-weight: bold; margin: 0 0 12px 0; font-size: 16px;">${CONTACT.brandName}</p>
      <h1 style="font-size: 22px; margin: 0 0 14px 0; color: #ffffff;">Order update: ${sanitize(nextMeta.label)}</h1>
      <p style="font-size: 15px; color: #e5e7eb; line-height: 1.6;">
        Hi ${sanitize(data.customerName || 'there')},
      </p>
      <div style="background: #1f2937; padding: 16px; border-radius: 10px; margin: 16px 0;">
        <p style="margin: 4px 0; font-size: 14px; color: #e5e7eb;"><strong>Order:</strong> #${sanitize(shortId)} (${sanitize(data.serviceName)})</p>
        <p style="margin: 4px 0; font-size: 14px; color: #e5e7eb;"><strong>What changed:</strong> Status moved from ${sanitize(prevMeta.label)} to ${sanitize(nextMeta.label)}.</p>
        ${cleanNote ? `<p style="margin: 10px 0 0 0; font-size: 14px; color: #fde68a;"><strong>Note from our team:</strong> ${sanitize(cleanNote)}</p>` : ''}
      </div>
      <div style="background: #1f2937; padding: 16px; border-radius: 10px; margin: 16px 0;">
        <p style="margin: 0 0 6px 0; font-size: 14px; font-weight: bold; color: #ffffff;">What happens next</p>
        <p style="margin: 0; font-size: 14px; color: #d1d5db; line-height: 1.6;">${sanitize(nextMeta.whatHappensNext)}</p>
      </div>
      ${files.length > 0 && data.nextStatus === 'delivered' ? `
      <div style="background: #064e3b; padding: 16px; border-radius: 10px; margin: 16px 0;">
        <p style="margin: 0 0 8px 0; font-size: 14px; font-weight: bold; color: #ffffff;">Delivery links</p>
        ${files.map((u, idx) => `<p style="margin: 4px 0;"><a href="${sanitize(u)}" style="color: #a7f3d0;">Download file ${idx + 1}</a></p>`).join('')}
      </div>
      ` : ''}
      <p style="font-size: 14px; color: #d1d5db; line-height: 1.7;">
        View your order timeline: <a href="https://sagedo.in/orders" style="color: #fb7185;">https://sagedo.in/orders</a><br>
        Refund policy: <a href="https://sagedo.in/refund-policy" style="color: #fb7185;">https://sagedo.in/refund-policy</a>
      </p>
      <p style="margin-top: 22px; font-size: 13px; color: #9ca3af;">
        Just reply to this email (${sanitize(replyTo)}) if you need help.<br>
        The ${CONTACT.brandName} Team
      </p>
    </div>
  `;

  try {
    const { error } = await resend.emails.send({
      from: 'SAGEDO <noreply@sagedo.in>',
      to: [target.to],
      replyTo,
      subject: target.subject,
      html,
    });
    if (error) {
      const info = logResendFailure('Order status update email error', error);
      return { ok: false, status: info.status, error: info.message };
    }
    return { ok: true, status: 200, error: null };
  } catch (err) {
    const info = logResendFailure('Order status update email exception', err);
    return { ok: false, status: info.status, error: info.message };
  }
}

export interface OrderFeedbackRequestEmailInput {
  customerName?: string | null;
  customerEmail: string;
  orderId: string;
  serviceName: string;
  isReminder?: boolean;
  isTest?: boolean;
}

/**
 * Sends a single warm plain-English feedback invitation when delivered (and one reminder at day 3 if needed).
 * No spam, no promotions, English only, no em dashes.
 */
export async function sendOrderFeedbackRequestEmail(
  data: OrderFeedbackRequestEmailInput
): Promise<AlertChannelResult> {
  const shortId = data.orderId.slice(0, 8);
  const replyTo = getSupportReplyTo();
  const rawSubject = data.isReminder
    ? `Quick follow-up on your SAGEDO order #${shortId}`
    : `How did your SAGEDO order #${shortId} go?`;
  const target = resolveSafeEmailTarget({
    customerEmail: data.customerEmail,
    customerName: data.customerName,
    subject: rawSubject,
    isTest: data.isTest,
  });

  if (!EMAIL_RE.test(target.to)) {
    return { ok: false, status: null, error: 'Invalid customer email' };
  }

  const feedbackUrl = `https://sagedo.in/feedback?order=${encodeURIComponent(data.orderId)}`;
  const openingLine = data.isReminder
    ? `Just checking in once to see how ${sanitize(data.serviceName)} is working for you. If you have one minute, we would be grateful for your honest review.`
    : `Thank you for letting us help with ${sanitize(data.serviceName)}. If you have one minute, please share a few honest words about how it went.`;

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #111827; color: #f9fafb; padding: 28px; border-radius: 12px;">
      <p style="color: #f43f5e; font-weight: bold; margin: 0 0 12px 0; font-size: 16px;">${CONTACT.brandName}</p>
      <p style="font-size: 15px; color: #e5e7eb; line-height: 1.6;">
        Hi ${sanitize(data.customerName || 'there')},
      </p>
      <p style="font-size: 15px; color: #e5e7eb; line-height: 1.6;">
        ${openingLine}
      </p>
      <p style="margin: 22px 0;">
        <a href="${feedbackUrl}" style="display: inline-block; background: #e11d48; color: #ffffff; text-decoration: none; font-weight: bold; padding: 12px 20px; border-radius: 8px; font-size: 14px;">
          Share your feedback
        </a>
      </p>
      <p style="font-size: 13px; color: #9ca3af; line-height: 1.6;">
        Direct link: <a href="${feedbackUrl}" style="color: #fb7185;">${feedbackUrl}</a><br>
        Need a tweak? Reply to ${sanitize(replyTo)} anytime.<br>
        The ${CONTACT.brandName} Team
      </p>
    </div>
  `;

  try {
    const { error } = await resend.emails.send({
      from: 'SAGEDO <noreply@sagedo.in>',
      to: [target.to],
      replyTo,
      subject: target.subject,
      html,
    });
    if (error) {
      const info = logResendFailure('Feedback request email error', error);
      return { ok: false, status: info.status, error: info.message };
    }
    return { ok: true, status: 200, error: null };
  } catch (err) {
    const info = logResendFailure('Feedback request email exception', err);
    return { ok: false, status: info.status, error: info.message };
  }
}

export async function sendWeeklyDigestEmail(params: {
  subject: string;
  html: string;
}): Promise<AlertChannelResult> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const adminTarget = (process.env.ADMIN_EMAIL || ADMIN_EMAIL).trim();
  if (!EMAIL_RE.test(adminTarget)) {
    return { ok: false, status: null, error: 'Missing or invalid ADMIN_EMAIL' };
  }
  if (!apiKey && process.env.NODE_ENV === 'production') {
    return { ok: false, status: null, error: 'Missing RESEND_API_KEY' };
  }

  try {
    const { error } = await resend.emails.send({
      from: 'SAGEDO <noreply@sagedo.in>',
      to: [adminTarget],
      replyTo: getSupportReplyTo(),
      subject: params.subject.replace(/\u2014/g, '-'),
      html: params.html.replace(/\u2014/g, '-'),
    });
    if (error) {
      const info = logResendFailure('Weekly digest email error', error);
      return { ok: false, status: info.status, error: info.message };
    }
    return { ok: true, status: 200, error: null };
  } catch (err) {
    const info = logResendFailure('Weekly digest email exception', err);
    return { ok: false, status: info.status, error: info.message };
  }
}

export interface LeadFollowupEmailInput {
  leadName?: string | null;
  leadEmail: string;
  businessName?: string | null;
  leadSource: 'demo_request' | 'site_draft';
  step: 'day2' | 'day5';
  unsubscribeToken: string;
  isTest?: boolean;
}

/**
 * Plain-English consent-only lead follow-up email (day 2 or day 5).
 * English only, zero em dashes, includes one-click unsubscribe token link & RFC 8058 headers.
 */
export async function sendLeadFollowupEmail(
  data: LeadFollowupEmailInput
): Promise<AlertChannelResult> {
  const replyTo = getSupportReplyTo();
  const cleanBiz = (data.businessName || 'your business').replace(/[\u2013\u2014]/g, '-').trim();
  const isDraft = data.leadSource === 'site_draft';
  const rawSubject =
    data.step === 'day2'
      ? isDraft
        ? 'Your website draft is ready to review at SAGEDO'
        : 'Checking in on your SAGEDO preview request'
      : 'Final check-in from SAGEDO (no pressure)';

  const target = resolveSafeEmailTarget({
    customerEmail: data.leadEmail,
    customerName: data.leadName,
    subject: rawSubject,
    isTest: data.isTest,
  });

  if (!EMAIL_RE.test(target.to)) {
    return { ok: false, status: null, error: 'Invalid lead email' };
  }

  const unsubUrl = `https://sagedo.in/api/unsubscribe?token=${encodeURIComponent(data.unsubscribeToken)}`;
  const bodyCopy =
    data.step === 'day2'
      ? isDraft
        ? `Two days ago you saved a website draft with SAGEDO and asked us to follow up. If you want a human review or want to turn that draft into a live website, just reply to this email.`
        : `Two days ago you asked SAGEDO for a preview for ${sanitize(cleanBiz)}. If you have any questions about next steps or timelines, just reply to this email or check our fixed-price packages.`
      : `This is our last follow-up email about ${sanitize(cleanBiz)}. If the timing is not right, no problem at all. You can reach us anytime at ${CONTACT.phone} or reply here when you are ready.`;

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #111827; color: #f9fafb; padding: 28px; border-radius: 12px;">
      <p style="color: #f43f5e; font-weight: bold; margin: 0 0 12px 0; font-size: 16px;">${CONTACT.brandName}</p>
      <p style="font-size: 15px; color: #e5e7eb; line-height: 1.6;">
        Hi ${sanitize((data.leadName || 'there').replace(/[\u2013\u2014]/g, '-'))},
      </p>
      <p style="font-size: 15px; color: #e5e7eb; line-height: 1.6;">
        ${bodyCopy}
      </p>
      <p style="margin: 22px 0;">
        <a href="https://sagedo.in/orders" style="display: inline-block; background: #e11d48; color: #ffffff; text-decoration: none; font-weight: bold; padding: 12px 20px; border-radius: 8px; font-size: 14px;">
          View packages and start date
        </a>
      </p>
      <p style="font-size: 13px; color: #9ca3af; line-height: 1.6;">
        Questions? Reply to ${sanitize(replyTo)} or message us on WhatsApp at ${CONTACT.phone}.<br>
        The ${CONTACT.brandName} Team
      </p>
      <hr style="border: none; border-top: 1px solid #1f2937; margin: 20px 0;" />
      <p style="font-size: 12px; color: #9ca3af; line-height: 1.5;">
        You are receiving this email because you gave consent for follow-up updates on sagedo.in.<br>
        <a href="${unsubUrl}" style="color: #fb7185; text-decoration: underline;">Unsubscribe in one click</a>
      </p>
    </div>
  `.replace(/[\u2013\u2014]/g, '-');

  try {
    const { error } = await resend.emails.send({
      from: 'SAGEDO <noreply@sagedo.in>',
      to: [target.to],
      replyTo,
      subject: target.subject.replace(/[\u2013\u2014]/g, '-'),
      html,
      headers: {
        'List-Unsubscribe': `<${unsubUrl}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    });
    if (error) {
      const info = logResendFailure('Lead follow-up email error', error);
      return { ok: false, status: info.status, error: info.message };
    }
    return { ok: true, status: 200, error: null };
  } catch (err) {
    const info = logResendFailure('Lead follow-up email exception', err);
    return { ok: false, status: info.status, error: info.message };
  }
}

export async function notifyAdmins(subject: string, textBody: string): Promise<void> {
  await Promise.allSettled([
    sendAdminTelegramAlert(`${subject}\n\n${textBody}`),
    sendContactEmail('SAGEDO System', ADMIN_EMAIL, subject, textBody),
  ]);
}

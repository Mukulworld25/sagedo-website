import type { Express } from "express";
import crypto from "crypto";
import { waitUntil } from "@vercel/functions";
import { storage } from "./storage.js";
import { setupAuth, registerCustomer, loginUser, isAuthenticated, isAdmin, generate2FASecret, generate2FAQRCode, verify2FAToken } from "./auth.js";
import {
  createPaymentOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
  extractOrderPhoneAndSummary,
  getPublicRazorpayKeyId,
  getRazorpayKeyMode,
  isRazorpayProductionEnv,
  formatRazorpayError,
} from "./payment.js";
import { CONTACT } from "../shared/contact.js";
import {
  sendOrderConfirmationEmail,
  sendPaymentSuccessEmail,
  sendOrderDeliveredEmail,
  sendOrderStatusUpdateEmail,
  sendOrderFeedbackRequestEmail,
  sendLeadFollowupEmail,
  sendWeeklyDigestEmail,
  sendAccountDeletionEmail,
  sendContactEmail,
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendAdminTelegramAlert,
  sendAdminTelegramAlertWithResult,
  sendAdminTestEmail,
  notifyAdmins,
  escapeHtml,
} from "./email.js";
import {
  parseAdminOrderStatus,
  getOrderStatusMeta,
  getPackageChecklist,
  toCustomerSafeOrder,
} from "../shared/orderWorkflow.js";
import { verifyCronSecret, runFeedbackReminderCronJob, runLeadFollowupCronJob, runWeeklyDigestCronJob } from "./cron.js";
import { computeAvailability } from "../shared/availability.js";
import { registerWallOfFameRoutes } from "./wall-of-fame.js";
import { registerSiteDraftRoutes } from "./site-draft.js";
import { funnelDeps, registerFunnelRoutes, trackFunnelEventServer } from "./funnel.js";
import { registerMobileChatRoutes } from "./mobile-chat.js";
import { registerSpeedTestRoutes } from "./speed-test.js";
import { BrunoBrain } from "./bruno.js";
import { insertContactMessageSchema } from "../shared/schema.js";
import { getPricingPackage, calculateDueToday, normalizePaymentPlan, validateOrderSubmissionPrice } from "../shared/pricing.js";
import passport from 'passport';
import PDFDocument from 'pdfkit';
import multer from "multer";
import rateLimit from "express-rate-limit";
import { supabase, getSupabaseClient, uploadToSupabase, uploadMultipleToSupabase } from "./supabase.js";

export const freeDemoNotificationDeps = {
  sendContactEmail,
  sendAdminTelegramAlert,
  fetchFn: fetch,
  waitUntilFn: waitUntil,
  timeoutMs: 8000,
};

export const adminDeliveryDeps = {
  storage,
  sendOrderStatusUpdateEmail,
  sendOrderFeedbackRequestEmail,
  sendLeadFollowupEmail,
  sendWeeklyDigestEmail,
  sendAdminTelegramAlertWithResult,
};

export const paymentDeps = {
  storage,
  createPaymentOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
  sendOrderConfirmationEmail,
  sendContactEmail,
  sendAdminTelegramAlert,
  sendAdminTelegramAlertWithResult,
  sendAdminTestEmail,
  waitUntilFn: waitUntil,
  timeoutMs: 8000,
};

function scheduleBackgroundWork(promise: Promise<unknown>): void {
  try {
    paymentDeps.waitUntilFn(promise);
  } catch {
    void promise;
  }
}

async function triggerPaidOrderFulfilment(order: any, paymentId: string): Promise<void> {
  const user = order.userId
    ? await paymentDeps.storage.getUser(order.userId).catch(() => undefined)
    : undefined;
  const { phone, requirementsSummary } = extractOrderPhoneAndSummary(
    order.requirements,
    user?.mobileNumber
  );
  const shortId = String(order.id || '').slice(0, 8);
  const customerName = String(order.customerName || user?.name || 'Customer').trim() || 'Customer';
  const amountRupees = Number(order.amountPaid ?? 0);
  const orderDate = (order.createdAt ? new Date(order.createdAt) : new Date()).toLocaleDateString('en-IN');

  const adminSubject = `Paid Order Confirmed #${shortId} - ${order.serviceName} - INR ${amountRupees}`;
  const adminBody = [
    `Order ID: ${order.id}`,
    `Package: ${order.serviceName}`,
    `Amount: INR ${amountRupees}`,
    `Payment ID: ${paymentId}`,
    `Customer: ${customerName}`,
    `Email: ${order.customerEmail}`,
    `Phone: ${phone}`,
    `Requirements: ${requirementsSummary}`,
    `Date: ${orderDate}`,
  ].join('\n');

  const stepTimeout = paymentDeps.timeoutMs;
  const work = Promise.allSettled([
    runBoundedStep(
      order.id,
      'paid_telegram',
      () => paymentDeps.sendAdminTelegramAlert(`NEW PAID ORDER #${shortId}\n${adminBody}`),
      stepTimeout
    ),
    runBoundedStep(
      order.id,
      'paid_admin_email',
      () => paymentDeps.sendContactEmail(customerName, order.customerEmail, adminSubject, adminBody),
      stepTimeout
    ),
    runBoundedStep(
      order.id,
      'paid_customer_email',
      () =>
        paymentDeps.sendOrderConfirmationEmail({
          customerName,
          customerEmail: order.customerEmail,
          orderId: order.id,
          serviceName: order.serviceName,
          amount: amountRupees,
          orderDate,
          isFree: false,
          paymentId,
          phone,
          requirementsSummary,
          skipAdminEmail: true,
        }),
      stepTimeout
    ),
  ]);

  scheduleBackgroundWork(work);
}

async function triggerPaymentIssueAdminAlert(
  order: any,
  issueStatus: 'failed' | 'abandoned',
  paymentId?: string | null,
  reason?: string | null
): Promise<void> {
  const user = order.userId
    ? await paymentDeps.storage.getUser(order.userId).catch(() => undefined)
    : undefined;
  const { phone, requirementsSummary } = extractOrderPhoneAndSummary(
    order.requirements,
    user?.mobileNumber
  );
  const shortId = String(order.id || '').slice(0, 8);
  const customerName = String(order.customerName || user?.name || 'Customer').trim() || 'Customer';
  const amountRupees = Number(order.amountPaid ?? 0);
  const statusLabel = issueStatus === 'failed' ? 'Payment Failed' : 'Checkout Abandoned';
  const safeReason = reason ? String(reason).replace(/\s+/g, ' ').trim().slice(0, 120) : '';

  const adminSubject = `${statusLabel} #${shortId} - ${order.serviceName} - INR ${amountRupees}`;
  const adminBody = [
    `Order ID: ${order.id}`,
    `Status: ${issueStatus}`,
    `Package: ${order.serviceName}`,
    `Amount: INR ${amountRupees}`,
    paymentId ? `Payment ID: ${paymentId}` : null,
    safeReason ? `Reason: ${safeReason}` : null,
    `Customer: ${customerName}`,
    `Email: ${order.customerEmail}`,
    `Phone: ${phone}`,
    `Requirements: ${requirementsSummary}`,
  ]
    .filter(Boolean)
    .join('\n');

  const stepTimeout = paymentDeps.timeoutMs;
  const work = Promise.allSettled([
    runBoundedStep(
      order.id,
      `issue_telegram_${issueStatus}`,
      () => paymentDeps.sendAdminTelegramAlert(`${statusLabel.toUpperCase()} #${shortId}\n${adminBody}`),
      stepTimeout
    ),
    runBoundedStep(
      order.id,
      `issue_admin_email_${issueStatus}`,
      () => paymentDeps.sendContactEmail(customerName, order.customerEmail, adminSubject, adminBody),
      stepTimeout
    ),
  ]);

  scheduleBackgroundWork(work);
}

async function runBoundedStep(
  requestId: string,
  step: string,
  fn: () => Promise<void>,
  timeoutMs: number
): Promise<void> {
  const stepStart = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const workPromise = Promise.resolve().then(fn);
    workPromise.catch(() => {});
    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error(`StepTimeout(${timeoutMs}ms)`)), timeoutMs);
    });
    await Promise.race([workPromise, timeoutPromise]);
  } catch (err: any) {
    const errorType = err?.name && err.name !== "Error" ? err.name : err?.code || "StepError";
    console.error(JSON.stringify({
      event: "free_demo_step_failed",
      requestId,
      step,
      durationMs: Date.now() - stepStart,
      errorType,
    }));
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

declare module "express-session" {
  interface SessionData {
    user: any;
  }
}

// SECURITY: Rate Limiters
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 2000, // Limit each IP to 2000 requests per windowMs (Higher for static assets/polling)
  standardHeaders: true,
  legacyHeaders: false,
  message: "Too many requests from this IP, please try again after 15 minutes"
});

const demoLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: (req: any) => {
    const ip = req.ip || req.connection?.remoteAddress || '';
    if (ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1') {
      return 1000; // Allow automated test suites to run on localhost without false-positive 429 lockouts
    }
    return 10; // Enforce strict 10 req/15min for all external client IPs
  },
  skip: (req: any) => process.env.NODE_ENV === 'test' || Boolean(process.env.TEST_SECRET && req.headers['x-bypass-ratelimit'] === process.env.TEST_SECRET),
  standardHeaders: true,
  legacyHeaders: false,
  message: "Too many requests submitted. Please try again after 15 minutes or message us on WhatsApp."
});

const authLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // Limit each IP to 10 accounts/logins per hour (Stop brute force/spam)
  message: "Too many attempts, please try again later."
});

const orderLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20, // Limit each IP to 20 orders per hour (Stop order spam)
  message: "Too many orders created, please try again later."
});

// Configure multer for file uploads (5MB max limit enforced for P0 security)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max file size
  }
});

export async function registerRoutes(app: Express): Promise<void> {
  // Apply Global Rate Limiter
  app.use(globalLimiter);

  // Setup authentication
  await setupAuth(app);

  // Auth routes

  // Customer Registration
  app.post('/api/auth/register', authLimiter, async (req: any, res) => {
    try {
      let { email, password, name, firstName, lastName } = req.body;

      // Compatibility: If 'name' is missing but firstName/lastName exist, combine them.
      if (!name && (firstName || lastName)) {
        name = `${firstName || ''} ${lastName || ''}`.trim();
      }

      if (!email || !password || !name) {
        return res.status(400).json({ message: 'All fields required' });
      }

      const user = await registerCustomer(email, password, name);
      // Include ALL user fields in session, including welcome bonuses
      req.session.user = {
        id: user.id,
        email: user.email,
        name: user.name,
        isAdmin: false,
        tokenBalance: user.tokenBalance,
        hasGoldenTicket: user.hasGoldenTicket,
        hasWelcomeBonus: user.hasWelcomeBonus,
      };

      await Promise.allSettled([
        notifyAdmins(
          `🆕 New User Registered: ${user.name || user.email}`,
          `Name: ${user.name || 'N/A'}\nEmail: ${user.email}\nTime: ${new Date().toISOString()}`
        ),
        sendWelcomeEmail(user.email, user.name || 'Friend'),
      ]);

      res.json({ success: true, user: req.session.user });

    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });



  // Verify Email
  app.post('/api/auth/verify-email', async (req: any, res) => {
    try {
      const { token } = req.body;
      if (!token) return res.status(400).json({ message: 'Token required' });

      // Find user by token
      const user = await storage.getUserByVerificationToken(token);
      if (!user) {
        return res.status(400).json({ message: 'Invalid or expired verification token' });
      }

      // Verify
      await storage.verifyUserEmail(user.id);

      res.json({ success: true, message: 'Email verified successfully!' });
    } catch (error: any) {
      res.status(400).json({ message: 'Verification failed' });
    }
  });

  // Request Password Reset (Email Flow)
  app.post('/api/auth/request-reset', async (req: any, res) => {
    try {
      const { email } = req.body;
      const user = await storage.getUserByEmail(email);

      if (!user) {
        // For security, don't reveal if email exists
        return res.status(200).json({
          success: true,
          message: 'If this email exists, a reset link has been sent.'
        });
      }

      // Generate secure reset token (32 bytes = 64 hex chars)
      const crypto = await import('crypto');
      const resetToken = crypto.randomBytes(32).toString('hex');
      const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      // Store token in user record
      await storage.setResetToken(user.id, resetToken, resetTokenExpiry);

      // Send reset email
      await sendPasswordResetEmail(email, user.name || 'User', resetToken);

      res.json({
        success: true,
        message: 'Password reset link sent to your email!'
      });
    } catch (error: any) {
      console.error('Password reset error:', error);
      res.status(500).json({ message: 'Failed to send reset email. Please try again.' });
    }
  });

  // Reset Password (with token)
  app.post('/api/auth/reset-password', async (req: any, res) => {
    try {
      const { token, newPassword } = req.body;

      if (!token || !newPassword) {
        return res.status(400).json({ message: 'Token and new password required' });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({ message: 'Password must be at least 6 characters' });
      }

      // Find user by reset token
      const user = await storage.getUserByResetToken(token);

      if (!user) {
        return res.status(400).json({ message: 'Invalid or expired reset link' });
      }

      // Check if token is expired
      if (user.resetTokenExpiry && new Date(user.resetTokenExpiry) < new Date()) {
        return res.status(400).json({ message: 'Reset link has expired. Please request a new one.' });
      }

      // Hash new password and update
      const bcrypt = await import('bcrypt');
      const passwordHash = await bcrypt.hash(newPassword, 10);
      await storage.updateUserPassword(user.id, passwordHash);

      // Clear reset token
      await storage.clearResetToken(user.id);

      res.json({ success: true, message: 'Password reset successfully!' });
    } catch (error: any) {
      console.error('Reset password error:', error);
      res.status(500).json({ message: 'Failed to reset password. Please try again.' });
    }
  });

  // Login (Customer or Admin)
  app.post('/api/auth/login', authLimiter, async (req: any, res) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ message: 'Email and password required' });
      }

      const user = await loginUser(email, password);

      // Update login stats
      await storage.upsertUser({
        ...user,
        loginCount: ((user as any).loginCount || 0) + 1,
        lastLoginAt: new Date(),
      });

      req.session.user = {
        id: user.id,
        email: user.email,
        name: user.name || (user as any).firstName,
        isAdmin: user.isAdmin,
        tokenBalance: user.tokenBalance || 0,
        hasGoldenTicket: user.hasGoldenTicket || false,
        hasWelcomeBonus: user.hasWelcomeBonus || false,
      };

      res.json({ success: true, user: req.session.user });
    } catch (error: any) {
      res.status(401).json({ message: error.message });
    }
  });

  // Logout
  app.post('/api/auth/logout', (req: any, res) => {
    const clearAuthCookies = () => {
      res.clearCookie('connect.sid', { path: '/' });
      res.clearCookie('sagedo_sess', { path: '/' });
    };
    if (!req.session || typeof req.session.destroy !== 'function') {
      clearAuthCookies();
      return res.json({ success: true });
    }
    req.session.destroy((err: any) => {
      clearAuthCookies();
      if (err) return res.status(500).json({ message: 'Logout failed' });
      res.json({ success: true });
    });
  });

  // Get Current User - ALWAYS fetch fresh from DB to ensure sync
  app.get('/api/auth/user', async (req: any, res) => {
    if (!req.session.user) return res.json(null);

    try {
      const user = await storage.getUser(req.session.user.id);
      if (user) {
        // Sync session with fresh DB data
        req.session.user = {
          ...req.session.user,
          ...user,
          // Explicitly ensure booleans are correct
          isOnboardingCompleted: user.isOnboardingCompleted,
          isAdmin: user.isAdmin
        };
        // Explicitly sort JSON keys or just return user? Return session user to match type structure
        return res.json(req.session.user);
      }
      // If user not found in DB (rare), return session or null? Return null to force logout
      res.json(null);
    } catch (e) {
      console.error("Error fetching user:", e);
      res.json(req.session.user); // Fallback to session if DB fails
    }
  });

  // Update Profile Picture
  app.post('/api/user/profile-picture', async (req: any, res) => {
    if (!req.session.user) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    try {
      const { profileImageUrl } = req.body;

      if (!profileImageUrl) {
        return res.status(400).json({ message: 'Profile image URL required' });
      }

      const updatedUser = await storage.updateUser(req.session.user.id, {
        profileImageUrl
      });

      // Update session
      req.session.user = { ...req.session.user, profileImageUrl };

      res.json({ success: true, user: updatedUser });
    } catch (error) {
      console.error('Error updating profile picture:', error);
      res.status(500).json({ message: 'Failed to update profile picture' });
    }
  });

  // Delete Profile Picture
  app.delete('/api/user/profile-picture', async (req: any, res) => {
    if (!req.session.user) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    try {
      const updatedUser = await storage.updateUser(req.session.user.id, {
        profileImageUrl: null
      });

      // Update session
      req.session.user = { ...req.session.user, profileImageUrl: null };

      res.json({ success: true, user: updatedUser });
    } catch (error) {
      console.error('Error deleting profile picture:', error);
      res.status(500).json({ message: 'Failed to delete profile picture' });
    }
  });

  // Delete Account
  app.delete('/api/auth/account', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);

      if (user) {
        // Send confirmation email before deletion
        await sendAccountDeletionEmail(user.email, user.name || user.firstName || 'User');

        // Delete all user data
        await storage.deleteUser(userId);

        // Destroy session
        req.session.destroy();

        res.json({ success: true, message: 'Account deleted successfully' });
      } else {
        res.status(404).json({ message: 'User not found' });
      }
    } catch (error) {
      console.error('Error deleting account:', error);
      res.status(500).json({ message: 'Failed to delete account' });
    }
  });

  // Dashboard routes (protected)
  app.get('/api/dashboard/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      let user = await storage.getUser(userId);

      // Create user in database if they don't exist (from session-only login)
      if (!user) {
        user = await storage.upsertUser({
          id: userId,
          email: req.session.user.email,
          name: req.session.user.name,
          isAdmin: req.session.user.isAdmin || false,
          tokenBalance: 150,
          hasGoldenTicket: true,
          hasWelcomeBonus: true,
        });
        return res.json(user);
      }

      // Give welcome bonus if user hasn't received it yet
      if (!user.hasWelcomeBonus) {
        // Add token transaction
        await storage.addTokenTransaction({
          userId: user.id,
          amount: 150,
          type: 'welcome',
          description: 'Welcome bonus - FREE GPT + Golden Ticket',
        });
        // Update user with BOTH tokenBalance AND hasGoldenTicket
        const updatedUser = await storage.upsertUser({
          ...user,
          tokenBalance: (user.tokenBalance || 0) + 150,
          hasGoldenTicket: true,
          hasWelcomeBonus: true,
        });
        return res.json(updatedUser);
      }

      res.json(user);
    } catch (error) {
      console.error("Error fetching dashboard user:", error);
      res.status(500).json({ message: "Failed to fetch user data" });
    }
  });

  app.get('/api/dashboard/orders', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const orders = await adminDeliveryDeps.storage.getOrdersByUserId(userId);
      res.json(orders.map(toCustomerSafeOrder));
    } catch (error) {
      console.error("Error fetching user orders:", error);
      res.status(500).json({ message: "Failed to fetch orders" });
    }
  });

  // Token routes (protected) - with validation to prevent abuse
  app.post('/api/tokens/earn', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const { amount, type, description, referralEmail } = req.body;

      if (!amount || !type || !description) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      // Get user to check eligibility
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Validation based on token type
      if (type === 'daily_login') {
        // Check if already claimed today
        const today = new Date().toDateString();
        const lastLogin = user.lastLoginAt ? new Date(user.lastLoginAt).toDateString() : null;

        if (lastLogin === today) {
          return res.status(400).json({ message: "Daily bonus already claimed today! Come back tomorrow." });
        }

        // Update last login date
        await storage.updateUserLastLogin(userId);
      }
      else if (type === 'referral') {
        // Require referral email
        if (!referralEmail || !referralEmail.includes('@')) {
          return res.status(400).json({ message: "Please enter a valid email for the person you referred." });
        }

        // Check if same as user's email
        if (referralEmail.toLowerCase() === user.email.toLowerCase()) {
          return res.status(400).json({ message: "You cannot refer yourself!" });
        }

        // Check if already referred this email
        const existingReferral = await storage.checkReferral(userId, referralEmail);
        if (existingReferral) {
          return res.status(400).json({ message: "You have already claimed a referral bonus for this email." });
        }

        // Store referral
        await storage.addReferral(userId, referralEmail);
      }
      else if (type === 'survey') {
        // Check if survey already completed today
        const today = new Date().toDateString();
        const existingSurvey = await storage.getLastTokenTransactionByType(userId, 'survey');
        if (existingSurvey) {
          const surveyDate = new Date(existingSurvey.createdAt!).toDateString();
          if (surveyDate === today) {
            return res.status(400).json({ message: "Survey already completed today! Try again tomorrow." });
          }
        }
      }

      const transaction = await storage.addTokenTransaction({
        userId,
        amount,
        type,
        description,
      });

      res.json(transaction);
    } catch (error) {
      console.error("Error earning tokens:", error);
      res.status(500).json({ message: "Failed to earn tokens" });
    }
  });



  app.get('/api/services', async (req, res) => {
    try {
      const services = await storage.getAllServices();
      res.json(services);
    } catch (error) {
      console.warn("Database not configured - returning empty services");
      res.json([]);
    }
  });

  app.get('/api/services/:id', async (req, res) => {
    try {
      const service = await storage.getServiceById(req.params.id);
      if (!service) {
        return res.status(404).json({ message: "Service not found" });
      }
      res.json(service);
    } catch (error) {
      console.error("Error fetching service:", error);
      res.status(500).json({ message: "Failed to fetch service" });
    }
  });
  // Orders routes (public checkout - P0 security hardened against CWE-472)
  app.post('/api/orders', orderLimiter, async (req: any, res) => {
    try {
      const { customerName, customerEmail, packageId, serviceId, requirements, fileUrls, isFreeOrder, paymentPlan } = req.body;

      // SECURITY (CWE-472): Validate Package SKU against Canonical Pricing Single Source of Truth
      const targetPackageId = packageId || serviceId || req.body.package_id || req.body.sku;
      const canonicalPkg = getPricingPackage(targetPackageId) || getPricingPackage(req.body.serviceName);

      if (!canonicalPkg && !isFreeOrder) {
        return res.status(400).json({ message: "Invalid or missing package SKU ID" });
      }

      if ((!canonicalPkg || typeof canonicalPkg !== 'object' || typeof canonicalPkg.price !== 'number') && !isFreeOrder) {
        return res.status(400).json({ message: "Invalid or missing package SKU ID" });
      }

      const serviceName = canonicalPkg ? canonicalPkg.name : (req.body.serviceName || "SAGE DO Service");
      const officialPrice = typeof canonicalPkg?.price === 'number' ? canonicalPkg.price : 0;

      if (!isFreeOrder) {
        if (typeof officialPrice !== 'number' || officialPrice <= 0 || !Number.isFinite(officialPrice)) {
          return res.status(400).json({ message: "Invalid checkout value. Positive integer amount required." });
        }
      }

      // Server-side WhatsApp phone regex validation defense-in-depth
      if (req.body.deliveryPreference === 'whatsapp') {
        const cleanPhone = (req.body.whatsappNumber || '').replace(/[\s\-]/g, '');
        if (!/^(?:\+91|0)?[6-9]\d{9}$/.test(cleanPhone)) {
          return res.status(400).json({ message: "Invalid WhatsApp phone number" });
        }
      }

      if (!customerEmail || !serviceName) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      // Use session user if logged in and still present in DB; otherwise resolve/create guest user
      let userId = req.session?.user?.id;
      let userRecord = null;
      const normalizedEmail = String(customerEmail).trim().toLowerCase();

      if (userId && userId !== 'admin') {
        userRecord = await storage.getUser(userId);
      }

      if (!userRecord) {
        userRecord = await storage.getUserByEmail(normalizedEmail);
        if (userRecord) {
          userId = userRecord.id;
        } else {
          const guestId = `guest_${Date.now()}_${Math.random().toString(36).slice(2)}`;
          try {
            userRecord = await storage.upsertUser({
              id: guestId,
              email: normalizedEmail,
              name: customerName || "Guest User",
              profileImageUrl: "",
              isAdmin: false,
              tokenBalance: 0,
              hasGoldenTicket: false,
              hasWelcomeBonus: false,
            });
          } catch (upsertErr) {
            userRecord = await storage.getUserByEmail(normalizedEmail);
            if (!userRecord) throw upsertErr;
          }
          userId = userRecord.id;
        }
      }

      // SECURITY: Verify Golden Ticket / Starter Credit Eligibility
      // Client says "isFreeOrder", but do they HAVE a ticket?
      // Guest users cannot use Golden Ticket / Starter Credit (must login).
      const secureIsFree = isFreeOrder === true;

      if (secureIsFree) {
        if (!userRecord) {
          return res.status(401).json({ message: "Login required for Starter Credit" });
        }
        if (!userRecord.hasGoldenTicket) {
          // FRAUD ATTEMPT DETECTED
          console.warn(`Fraud Alert: User ${userId} tried to use Starter Credit without having one.`);
          return res.status(403).json({ message: "You do not have a Starter Credit / Golden Ticket!" });
        }
        // Verify Service Eligibility logic if needed (e.g. isGoldenEligible)
        if (targetPackageId && targetPackageId !== 'custom') {
          const service = await storage.getServiceById(targetPackageId);
          if (service && !service.isGoldenEligible) {
            return res.status(400).json({ message: "This service is not eligible for Starter Credit" });
          }
        }
      } else {
        // Reject zero or negative checkout values
        if (officialPrice <= 0) {
          return res.status(400).json({ message: "Invalid checkout value. Zero or negative amounts are not permitted." });
        }
        if (typeof officialPrice !== 'number' || officialPrice <= 0 || !Number.isFinite(officialPrice)) {
          return res.status(400).json({ message: "Invalid checkout value. Positive integer amount required." });
        }
      }

      const priceValidation = !secureIsFree && canonicalPkg
        ? validateOrderSubmissionPrice(canonicalPkg, req.body)
        : null;
      if (priceValidation && !priceValidation.valid) {
        return res.status(400).json({ message: priceValidation.message || "Invalid order amount or payment plan" });
      }
      const normalizedPlan = secureIsFree
        ? 'full'
        : (priceValidation?.normalizedPlan ?? normalizePaymentPlan(officialPrice, paymentPlan));
      const dueToday = secureIsFree
        ? 0
        : (priceValidation?.dueToday ?? calculateDueToday(officialPrice, normalizedPlan));

      const order = await storage.createOrder({
        userId,
        serviceId: canonicalPkg ? canonicalPkg.id : (targetPackageId || 'custom'),
        serviceName,
        customerEmail,
        customerName: customerName || null,
        requirements: requirements || null,
        fileUrls: fileUrls || [],
        status: 'pending',
        paidWithTokens: false,
        paidWithGolden: secureIsFree, // Use validated flag
        amountPaid: dueToday, // Strictly server-derived amount from pricing config
        paymentStatus: secureIsFree ? 'paid' : 'pending',
      });

      // Order created successfully
      console.log('New order created:', order.id, 'amountPaid:', dueToday, 'plan:', normalizedPlan);
      await storage.createOrderActivity({
        orderId: order.id,
        type: 'status_change',
        title: 'Order Received',
        message: secureIsFree
          ? 'Free starter credit order confirmed.'
          : `Order created for ${serviceName} (INR ${dueToday}).`,
        createdBy: 'system',
      }).catch((err) => console.error('Initial order activity log failed:', err));

      trackFunnelEventServer({
        eventName: 'order_started',
        page: '/orders',
        refId: canonicalPkg ? canonicalPkg.id : (targetPackageId || 'custom'),
        track: req.body?.track || null,
        ageBand: req.body?.ageBand || req.body?.age_band || null,
        workStyle: req.body?.workStyle || req.body?.work_style || null,
      });

      // Only send order confirmation email immediately for FREE orders
      // Paid orders receive confirmation & payment emails after verification in /api/payment/verify
      if (secureIsFree) {
        await sendOrderConfirmationEmail({
          customerName: customerName || 'Customer',
          customerEmail,
          orderId: order.id,
          serviceName,
          amount: 0,
          orderDate: new Date().toLocaleDateString('en-IN'),
          isFree: true
        }).catch(err => console.error('Email failed (non-blocking):', err));
      }

      res.json({
        ...toCustomerSafeOrder(order),
        totalContractValue: officialPrice,
        dueToday,
        paymentPlan: normalizedPlan,
      });
    } catch (error: any) {
      console.error("Error creating order:", error);
      res.status(500).json({ message: "Failed to create order", error: error?.message || String(error) });
    }
  });

  // Payment creation route (derives authoritative INR amount strictly from stored order / shared pricing)
  app.post('/api/payment/create-order', orderLimiter, async (req: any, res) => {
    try {
      const resolvedOrderId = (req.body.orderId || req.body.order_id || '').toString().trim();
      if (!resolvedOrderId) {
        return res.status(400).json({ message: 'orderId is required' });
      }

      const order = await paymentDeps.storage.getOrderById(resolvedOrderId);
      if (!order) {
        return res.status(404).json({ message: 'Order not found' });
      }

      if (order.paymentStatus === 'paid' || order.status === 'delivered') {
        return res.status(409).json({ message: 'Order has already been paid' });
      }

      if (order.status === 'cancelled' || order.paymentStatus === 'cancelled') {
        return res.status(400).json({ message: 'Cannot process payment for a cancelled order' });
      }

      const authoritativeRupees = Number(order.amountPaid ?? 0);
      if (!Number.isFinite(authoritativeRupees) || authoritativeRupees <= 0) {
        return res.status(400).json({ message: 'Invalid order amount for payment' });
      }

      const keyMode = getRazorpayKeyMode();
      if (keyMode === 'unconfigured') {
        return res.status(503).json({ message: 'Payment gateway is not configured' });
      }
      if (keyMode === 'live' && !isRazorpayProductionEnv()) {
        return res.status(400).json({
          message: 'Live Razorpay keys are blocked in non-production mode (VERCEL_ENV !== "production"). Configure rzp_test_ keys.',
          keyMode,
        });
      }

      const razorpayOrder = await paymentDeps.createPaymentOrder(authoritativeRupees, order.id);
      const publicKeyId = getPublicRazorpayKeyId();

      // Bind Razorpay order ID to internal order ID so verify and webhooks cannot substitute orders
      await paymentDeps.storage.createOrderActivity({
        orderId: order.id,
        type: 'payment_initiated',
        title: `Checkout Started (${razorpayOrder.id})`,
        message: razorpayOrder.id,
        createdBy: 'system',
      }).catch((err) => console.error('Order initiated activity log failed:', err));

      trackFunnelEventServer({
        eventName: 'checkout_opened',
        page: '/orders',
        refId: order.serviceId || resolvedOrderId,
        track: req.body?.track || null,
        ageBand: req.body?.ageBand || req.body?.age_band || null,
        workStyle: req.body?.workStyle || req.body?.work_style || null,
      });

      res.json({
        id: razorpayOrder.id,
        razorpayOrderId: razorpayOrder.id,
        razorpay_order_id: razorpayOrder.id,
        amount: razorpayOrder.amount,
        amount_paise: razorpayOrder.amount,
        amountRupees: authoritativeRupees,
        currency: razorpayOrder.currency || 'INR',
        keyId: publicKeyId,
        key_id: publicKeyId,
        keyMode,
        serviceName: order.serviceName,
      });
    } catch (error: any) {
      const reason = formatRazorpayError(error);
      console.error('Error creating Razorpay payment order:', reason);
      res.status(500).json({
        message: `Could not start payment. Please try again or contact us on WhatsApp at ${CONTACT.phone}`,
        whatsappUrl: CONTACT.whatsappUrl,
        reason,
      });
    }
  });

  // Payment verification route (verifies HMAC SHA-256 signature + order ownership, atomic idempotent fulfilment)
  app.post('/api/payment/verify', async (req: any, res) => {
    try {
      const razorpayOrderId = (req.body.razorpayOrderId || req.body.razorpay_order_id || '').toString().trim();
      const razorpayPaymentId = (req.body.razorpayPaymentId || req.body.razorpay_payment_id || '').toString().trim();
      const razorpaySignature = (req.body.razorpaySignature || req.body.razorpay_signature || '').toString().trim();
      const resolvedOrderId = (req.body.orderId || req.body.order_id || '').toString().trim();

      if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature || !resolvedOrderId) {
        return res.status(400).json({ success: false, message: 'Missing payment verification fields' });
      }

      const order = await paymentDeps.storage.getOrderById(resolvedOrderId);
      if (!order) {
        return res.status(404).json({ success: false, message: 'Order not found' });
      }

      const linkedByRpId = await paymentDeps.storage.findOrderByRazorpayOrderId(razorpayOrderId);
      if (linkedByRpId && linkedByRpId.id !== order.id) {
        return res.status(400).json({ success: false, verified: false, message: 'Razorpay order ID belongs to another order' });
      }

      const existingActivities = await paymentDeps.storage.getOrderActivities(order.id).catch(() => []);
      const initiatedIds = existingActivities
        .filter((a) => a.type === 'payment_initiated' && a.message)
        .map((a) => String(a.message).trim());
      if (initiatedIds.length > 0 && !initiatedIds.includes(razorpayOrderId)) {
        return res.status(400).json({ success: false, verified: false, message: 'Razorpay order ID does not match order session' });
      }

      const isValid = paymentDeps.verifyPaymentSignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);
      if (!isValid) {
        return res.status(400).json({ success: false, verified: false, message: 'Invalid payment signature' });
      }

      const { order: updatedOrder, transitioned } = await paymentDeps.storage.markOrderPaidIdempotent(
        order.id,
        razorpayPaymentId
      );

      if (!transitioned) {
        return res.json({
          success: true,
          verified: true,
          idempotent: true,
          order: updatedOrder,
          message: 'Payment already verified',
        });
      }

      await paymentDeps.storage.createOrderActivity({
        orderId: order.id,
        type: 'payment_verified',
        title: 'Payment Confirmed via Razorpay',
        message: `Razorpay payment ${razorpayPaymentId} verified for INR ${order.amountPaid || 0}.`,
        createdBy: 'system',
      }).catch(err => console.error('Order activity log failed:', err));

      await triggerPaidOrderFulfilment(updatedOrder, razorpayPaymentId);

      res.json({
        success: true,
        verified: true,
        idempotent: false,
        order: updatedOrder,
        emailTriggered: true,
        message: 'Payment verified successfully',
      });
    } catch (error: any) {
      console.error('Payment verification error:', error);
      res.status(500).json({ success: false, message: error?.message || 'Payment verification failed' });
    }
  });

  // Record failed or abandoned checkout cleanly and alert admin once (zero customer email spam)
  app.post('/api/payment/failed', async (req: any, res) => {
    try {
      const resolvedOrderId = (req.body.orderId || req.body.order_id || '').toString().trim();
      const paymentId = (req.body.paymentId || req.body.payment_id || '').toString().trim() || null;
      const reason = (req.body.reason || req.body.description || '').toString().trim() || null;

      if (!resolvedOrderId) {
        return res.status(400).json({ message: 'orderId is required' });
      }

      const order = await paymentDeps.storage.getOrderById(resolvedOrderId);
      if (!order) {
        return res.status(404).json({ message: 'Order not found' });
      }

      const { order: updatedOrder, transitioned } = await paymentDeps.storage.recordOrderPaymentIssueIdempotent(
        order.id,
        'failed',
        paymentId
      );

      if (transitioned) {
        await paymentDeps.storage.createOrderActivity({
          orderId: order.id,
          type: 'payment_failed',
          title: 'Payment Failed',
          message: reason || 'Checkout payment failed.',
          createdBy: 'system',
        }).catch(err => console.error('Order failed activity log error:', err));

        await triggerPaymentIssueAdminAlert(updatedOrder, 'failed', paymentId, reason);
      }

      return res.status(200).json({
        recorded: true,
        status: updatedOrder.paymentStatus,
        alerted: transitioned,
      });
    } catch (error: any) {
      console.error('Error recording payment failure:', error);
      return res.status(500).json({ message: 'Failed to record payment status' });
    }
  });

  app.post('/api/payment/abandoned', async (req: any, res) => {
    try {
      const resolvedOrderId = (req.body.orderId || req.body.order_id || '').toString().trim();
      if (!resolvedOrderId) {
        return res.status(400).json({ message: 'orderId is required' });
      }

      const order = await paymentDeps.storage.getOrderById(resolvedOrderId);
      if (!order) {
        return res.status(404).json({ message: 'Order not found' });
      }

      const { order: updatedOrder, transitioned } = await paymentDeps.storage.recordOrderPaymentIssueIdempotent(
        order.id,
        'abandoned'
      );

      if (transitioned) {
        await paymentDeps.storage.createOrderActivity({
          orderId: order.id,
          type: 'checkout_abandoned',
          title: 'Checkout Closed Before Payment',
          message: 'Customer dismissed Razorpay modal before completing payment.',
          createdBy: 'system',
        }).catch(err => console.error('Order abandoned activity log error:', err));

        await triggerPaymentIssueAdminAlert(updatedOrder, 'abandoned');
      }

      return res.status(200).json({
        recorded: true,
        status: updatedOrder.paymentStatus,
        alerted: transitioned,
      });
    } catch (error: any) {
      console.error('Error recording abandoned checkout:', error);
      return res.status(500).json({ message: 'Failed to record checkout dismissal' });
    }
  });

  // Razorpay server-to-server webhook (verifies X-Razorpay-Signature via RAZORPAY_WEBHOOK_SECRET)
  app.post('/api/payment/webhook', async (req: any, res) => {
    try {
      const signature = String(req.headers['x-razorpay-signature'] || '').trim();
      if (!signature) {
        return res.status(401).json({ message: 'Missing Razorpay webhook signature' });
      }

      const rawBody: Buffer | string = Buffer.isBuffer(req.rawBody)
        ? req.rawBody
        : typeof req.rawBody === 'string'
        ? req.rawBody
        : Buffer.isBuffer(req.body)
        ? req.body
        : typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body || {});

      if (!paymentDeps.verifyWebhookSignature(rawBody, signature)) {
        return res.status(401).json({ message: 'Invalid webhook signature' });
      }

      let eventPayload: any = req.body;
      if (!eventPayload || typeof eventPayload !== 'object' || Buffer.isBuffer(eventPayload)) {
        try {
          eventPayload = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : rawBody);
        } catch {
          return res.status(400).json({ message: 'Invalid webhook JSON payload' });
        }
      }

      const eventName = String(eventPayload?.event || '').trim();
      const paymentEntity = eventPayload?.payload?.payment?.entity || {};
      const orderEntity = eventPayload?.payload?.order?.entity || {};
      const rpPaymentId = String(paymentEntity?.id || '').trim();
      const rpOrderId = String(paymentEntity?.order_id || orderEntity?.id || '').trim();
      const notedOrderId = String(paymentEntity?.notes?.orderId || orderEntity?.notes?.orderId || '').trim();

      let order = notedOrderId ? await paymentDeps.storage.getOrderById(notedOrderId) : undefined;
      if (!order && rpOrderId) {
        order = await paymentDeps.storage.findOrderByRazorpayOrderId(rpOrderId);
      }

      if (!order) {
        return res.status(200).json({ received: true, ignored: 'order_not_found' });
      }

      if (eventName === 'payment.captured' || eventName === 'order.paid') {
        const expectedPaise = Math.round(Number(order.amountPaid ?? 0) * 100);
        const actualPaise = Number(paymentEntity?.amount ?? orderEntity?.amount ?? 0);
        if (expectedPaise > 0 && actualPaise > 0 && actualPaise < expectedPaise) {
          console.warn(`Webhook underpayment rejected for order ${order.id}: got ${actualPaise}, expected ${expectedPaise}`);
          return res.status(400).json({ message: 'Captured payment amount is below order total' });
        }

        const effectivePaymentId = rpPaymentId || rpOrderId || 'webhook_captured';
        const { order: updatedOrder, transitioned } = await paymentDeps.storage.markOrderPaidIdempotent(
          order.id,
          effectivePaymentId
        );

        if (transitioned) {
          await paymentDeps.storage.createOrderActivity({
            orderId: order.id,
            type: 'payment_verified',
            title: 'Payment Confirmed via Razorpay Webhook',
            message: `Webhook ${eventName} (${effectivePaymentId}) verified for INR ${order.amountPaid || 0}.`,
            createdBy: 'system',
          }).catch(err => console.error('Webhook order activity failed:', err));

          await triggerPaidOrderFulfilment(updatedOrder, effectivePaymentId);
        }

        return res.status(200).json({
          received: true,
          status: 'paid',
          idempotent: !transitioned,
          orderId: updatedOrder.id,
        });
      }

      if (eventName === 'payment.failed') {
        const failReason = String(
          paymentEntity?.error_description || paymentEntity?.error_reason || 'Razorpay payment.failed webhook'
        ).trim();

        const { order: updatedOrder, transitioned } = await paymentDeps.storage.recordOrderPaymentIssueIdempotent(
          order.id,
          'failed',
          rpPaymentId || null
        );

        if (transitioned) {
          await paymentDeps.storage.createOrderActivity({
            orderId: order.id,
            type: 'payment_failed',
            title: 'Payment Failed via Webhook',
            message: failReason,
            createdBy: 'system',
          }).catch(err => console.error('Webhook failed activity error:', err));

          await triggerPaymentIssueAdminAlert(updatedOrder, 'failed', rpPaymentId || null, failReason);
        }

        return res.status(200).json({
          received: true,
          status: updatedOrder.paymentStatus,
          idempotent: !transitioned,
          orderId: updatedOrder.id,
        });
      }

      return res.status(200).json({ received: true, ignored: eventName || 'unknown' });
    } catch (error: any) {
      console.error('Razorpay webhook error:', error);
      return res.status(500).json({ message: 'Webhook processing failed' });
    }
  });


  const resolveAuthorizedOrder = async (
    req: any,
    res: any,
    orderId: string,
    opts: { allowAdmin?: boolean } = { allowAdmin: true }
  ) => {
    const sessionUser = req.session?.user || (req.user as any);
    const currentUserId = sessionUser?.id;
    const isAdminUser = Boolean(sessionUser?.isAdmin);

    if (!currentUserId && !(opts.allowAdmin !== false && isAdminUser)) {
      res.status(401).json({ message: "Unauthorized" });
      return null;
    }

    const order = await adminDeliveryDeps.storage.getOrderById(orderId);
    if (!order) {
      res.status(404).json({ message: "Order not found" });
      return null;
    }

    const allowedByAdmin = opts.allowAdmin !== false && isAdminUser;
    if (!allowedByAdmin && (!currentUserId || order.userId !== currentUserId)) {
      res.status(403).json({ message: "Access denied" });
      return null;
    }

    return { order, currentUserId, isAdminUser };
  };

  app.get('/api/orders/:id', async (req: any, res) => {
    try {
      const authOrder = await resolveAuthorizedOrder(req, res, req.params.id);
      if (!authOrder) return;

      res.json(authOrder.isAdminUser ? authOrder.order : toCustomerSafeOrder(authOrder.order));
    } catch (error) {
      console.error("Error fetching order:", error);
      res.status(500).json({ message: "Failed to fetch order" });
    }
  });

  // Order Activities routes - for transparent order tracking (strictly owner or admin)
  app.get('/api/orders/:id/activities', async (req: any, res) => {
    try {
      const orderId = req.params.id;
      const authOrder = await resolveAuthorizedOrder(req, res, orderId);
      if (!authOrder) return;

      const activities = await adminDeliveryDeps.storage.getOrderActivities(orderId);

      // Mark as read if customer is viewing
      if (!authOrder.isAdminUser && authOrder.currentUserId) {
        await adminDeliveryDeps.storage.markActivitiesAsRead(orderId);
      }

      res.json(activities);
    } catch (error) {
      console.error("Error fetching order activities:", error);
      res.status(500).json({ message: "Failed to fetch activities" });
    }
  });

  // Admin: Add activity/update to an order
  app.post('/api/admin/orders/:id/activities', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const orderId = req.params.id;
      const { type, title, message } = req.body;

      if (!type || !title) {
        return res.status(400).json({ message: "Type and title are required" });
      }

      // Verify order exists
      const order = await adminDeliveryDeps.storage.getOrderById(orderId);
      if (!order) {
        return res.status(404).json({ message: "Order not found" });
      }

      const activity = await storage.createOrderActivity({
        orderId,
        type, // status_change, admin_message, info_needed
        title,
        message: message || null,
        createdBy: 'admin',
      });

      res.json(activity);
    } catch (error) {
      console.error("Error creating order activity:", error);
      res.status(500).json({ message: "Failed to create activity" });
    }
  });

  // Customer: Reply to an activity (future feature, basic implementation)
  app.post('/api/orders/:id/reply', isAuthenticated, async (req: any, res) => {
    try {
      const orderId = req.params.id;
      const { message } = req.body;
      const userId = req.session?.user?.id;

      if (!message) {
        return res.status(400).json({ message: "Message is required" });
      }

      // Verify order exists and belongs to user
      const order = await adminDeliveryDeps.storage.getOrderById(orderId);
      if (!order) {
        return res.status(404).json({ message: "Order not found" });
      }

      if (order.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const activity = await storage.createOrderActivity({
        orderId,
        type: 'customer_reply',
        title: 'Customer Reply',
        message,
        createdBy: 'customer',
      });

      res.json(activity);
    } catch (error) {
      console.error("Error creating customer reply:", error);
      res.status(500).json({ message: "Failed to send reply" });
    }
  });



  // BRUNO CHAT API (The Central Brain)
  app.post('/api/chat', async (req, res) => {
    const { message, profile } = req.body || {};
    const userId = req.session?.user?.id; // Can be undefined (Guest)

    if (!message) return res.status(400).json({ message: "Message required" });

    try {
      const response = await BrunoBrain.processMessage(
        userId,
        message,
        'standard',
        req.ip || req.socket?.remoteAddress || 'anonymous',
        profile
      );
      res.json(response);
    } catch (error) {
      console.error("Bruno Brain Error:", error);
      res.status(500).json({
        text: "My brain is freezing... 🥶 Can you try again?",
        options: ['Contact Support']
      });
    }
  });

  // Mobile App Version Check (Forced Update)
  app.get('/api/mobile-version', (req, res) => {
    res.json({
      forceUpdate: true, // Master switch
      minVersion: "1.0.1", // Minimum allowed version
      latestVersion: "1.0.1",
      updateUrl: "https://play.google.com/store/apps/details?id=com.sagedo.app", // Play Store URL
      // Fallback for direct APK download if needed:
      apkUrl: "https://expo.dev/accounts/sagedo/projects/sagedo-mobile-app/builds/4b734df8-3d0c-4600-8b31-1da5b45cbe1c"
    });
  });

  // Onboarding Survey Submission
  app.post('/api/user/onboarding', async (req, res) => {
    // Debug logging for 401 issues
    console.log(`[Onboarding] Request received. SessionId: ${req.sessionID}, IsAuth: ${req.isAuthenticated()}, User: ${(req.user as any)?.id}`);

    // Unified Auth Check
    if (!req.session.user) {
      console.log("[Onboarding] 401 Error - No Session User");
      return res.status(401).json({ message: "Not authenticated" });
    }

    const user = req.session.user;


    // Special handling for Virtual Admin User or Admin Role
    // REMOVED BYPASS: Admin is now a real DB user so state persists
    /* if (user.isAdmin || user.id === 'admin') {
      return res.json({ success: true, message: "Admin onboarding bypassed (Virtual User)" });
    } */


    try {
      // SECURITY: Ensure user exists in DB before proceeding
      const dbUser = await storage.getUser(user.id);
      if (!dbUser) return res.status(401).json({ message: "User record not found in database" });

      if (dbUser.isOnboardingCompleted) {
        return res.status(400).json({ success: false, message: "Onboarding already completed" });
      }

      const { profession, age, gender, aiProficiency, mobileNumber, referralSource, name } = req.body;

      // Update user's name if provided (simplified onboarding)
      if (name && name.trim()) {
        await storage.upsertUser({ ...dbUser, name: name.trim() });
        req.session.user.name = name.trim();
      }

      // 1. Update User Profile
      // Use local 'user' variable from session, not req.user
      const updatedUser = await storage.submitOnboarding(user.id, {
        profession,
        age: parseInt(age) || 0,
        gender,
        aiProficiency,
        mobileNumber,
        referralSource
      });

      // 2. Calculate Reward (50 per field)
      let reward = 0;
      if (profession && profession !== "Skipped") reward += 50;
      if (age && age > 0) reward += 50;
      if (gender && gender !== "Prefer not to say") reward += 50;
      if (aiProficiency && aiProficiency !== "Skipped") reward += 50;
      if (mobileNumber) reward += 50;
      if (referralSource && referralSource !== "Skipped") reward += 50;

      if (reward > 0) {
        await storage.addTokenTransaction({
          userId: user.id,
          amount: reward,
          type: 'survey',
          description: `Reward for completing onboarding survey (${reward / 50} fields)`
        });
      }

      // UPDATE SESSION before sending response so Express/serverless flushes the updated cookie
      req.session.user = { ...req.session.user, ...updatedUser, isOnboardingCompleted: true };

      if (profession && profession !== "Skipped") {
        await notifyAdmins(
          `📋 Onboarding Survey Completed: ${user.name || user.email}`,
          `Agent: ${user.name}\nProfession: ${profession}\nAge: ${age}\nReferral: ${referralSource}\nReward: ${reward} Tokens`
        );
      }

      res.json({ success: true, user: updatedUser, reward });
    } catch (error) {
      console.error("Onboarding error:", error);
      res.status(500).json({ error: "Failed to submit survey" });
    }
  });

  // File upload route - Now using Supabase Storage (5MB limit & Macro/Zip Auth Gate)
  app.post('/api/upload', (req: any, res: any, next: any) => {
    upload.array('files', 10)(req, res, (err: any) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ message: "File exceeds 5MB limit." });
        }
        return res.status(400).json({ message: err.message });
      } else if (err) {
        return res.status(400).json({ message: err.message });
      }
      next();
    });
  }, async (req: any, res: any) => {
    try {
      const files = req.files as Express.Multer.File[];

      if (!files || files.length === 0) {
        return res.status(400).json({ message: "No files provided" });
      }

      // SECURITY: 5MB File Limit, Allowed MIME Types & Malware/Macro Protection
      const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB max
      const allowedExtensions = ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.zip', '.txt'];
      const macroExtensions = ['.doc', '.zip'];
      const allowedMimeTypes = [
        'application/pdf',
        'application/msword', // .doc
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
        'image/jpeg',
        'image/png',
        'application/zip',
        'application/x-zip-compressed',
        'text/plain',
      ];

      const isUserAuthenticated = Boolean(req.session?.user || (req.isAuthenticated && req.isAuthenticated()) || req.user);
      const path = await import('path');

      for (const file of files) {
        // 1. Enforce 5MB limit
        if (file.size > MAX_FILE_SIZE) {
          return res.status(400).json({ message: `File "${file.originalname}" exceeds 5MB limit.` });
        }

        const ext = path.extname(file.originalname).toLowerCase();

        // 2. Enforce allowed extension and allowed MIME type
        if (!allowedExtensions.includes(ext) || (!allowedMimeTypes.includes(file.mimetype) && file.mimetype !== 'application/octet-stream')) {
          console.warn(`Blocked file upload: ${file.originalname} (Invalid extension: ${ext}, MIME: ${file.mimetype})`);
          return res.status(400).json({
            message: `Invalid file format or MIME type: ${file.originalname}. Allowed: PDF, DOC, DOCX, Images, ZIP, TXT.`
          });
        }

        // 3. Block unauthenticated macro/archive upload (.doc and .zip)
        if (macroExtensions.includes(ext) && !isUserAuthenticated) {
          console.warn(`Blocked unauthenticated macro/archive upload: ${file.originalname}`);
          return res.status(401).json({
            message: `Authentication required to upload ${ext} files for malware screening. Please log in first.`
          });
        }
      }

      // Check if Supabase is configured (we need at least URL, key might be optional if public but good practice)
      if (!process.env.SUPABASE_URL) {
        console.warn("Supabase not fully configured - returning mock URLs");
        const urls = files.map(file => `/uploads/${Date.now()}-${file.originalname}`);
        return res.json({ urls });
      }

      // Upload to Supabase Storage
      const uploadData = files.map(file => ({
        buffer: file.buffer,
        originalName: file.originalname,
      }));

      const results = await uploadMultipleToSupabase(uploadData);
      const urls = results.map(r => r.url);

      console.log('Files uploaded to Supabase:', urls);
      res.json({ urls });
    } catch (error) {
      console.error("Error uploading files:", error);
      res.status(500).json({ message: "Failed to upload files" });
    }
  });



  // Admin routes (protected with admin role check)
  app.post('/api/admin/test-alerts', isAuthenticated, isAdmin, async (_req, res) => {
    try {
      const testMessage = `[TEST ALERT] SAGEDO alert self-test at ${new Date().toISOString()}. No order created.`;
      const [tgSettled, emailSettled] = await Promise.allSettled([
        paymentDeps.sendAdminTelegramAlertWithResult(testMessage),
        paymentDeps.sendAdminTestEmail(),
      ]);

      const telegram =
        tgSettled.status === 'fulfilled'
          ? tgSettled.value
          : { ok: false, status: null, error: tgSettled.reason?.message || 'Telegram error' };

      const adminEmail =
        emailSettled.status === 'fulfilled'
          ? emailSettled.value
          : { ok: false, status: null, error: emailSettled.reason?.message || 'Email error' };

      res.status(200).json({
        ok: Boolean(telegram.ok && adminEmail.ok),
        telegram,
        adminEmail,
      });
    } catch (error: any) {
      console.error('Error running admin alert self-test:', error);
      res.status(500).json({ message: 'Failed to execute alert self-test' });
    }
  });

  app.get('/api/admin/orders-summary', isAuthenticated, isAdmin, async (_req, res) => {
    try {
      const rows = await paymentDeps.storage.getRecentOrdersSummary(20);
      res.json({ orders: rows, count: rows.length });
    } catch (error) {
      console.error("Error fetching admin orders summary:", error);
      res.status(500).json({ message: "Failed to fetch orders summary" });
    }
  });

  app.get('/api/admin/orders', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const orders = await adminDeliveryDeps.storage.getAllOrdersWithDetails();
      res.json(orders);
    } catch (error) {
      console.error("Error fetching admin orders:", error);
      res.status(500).json({ message: "Failed to fetch orders" });
    }
  });

  // Get single order details (for admin order detail view)
  app.get('/api/admin/orders/:id', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const order = await adminDeliveryDeps.storage.getOrderById(req.params.id);
      if (!order) {
        return res.status(404).json({ message: "Order not found" });
      }

      // Get customer info if userId exists
      let customer = null;
      if (order.userId) {
        customer = await adminDeliveryDeps.storage.getUser(order.userId);
      }

      res.json({
        ...order,
        customer: customer ? {
          id: customer.id,
          name: customer.name || (customer as any).firstName,
          email: customer.email,
          tokenBalance: customer.tokenBalance,
          hasGoldenTicket: customer.hasGoldenTicket,
        } : null
      });
    } catch (error) {
      console.error("Error fetching order details:", error);
      res.status(500).json({ message: "Failed to fetch order details" });
    }
  });
  app.patch('/api/admin/orders/:id', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { status: rawStatus, note, deliveryNotes, deliveryFileUrls } = req.body || {};
      const nextStatus = parseAdminOrderStatus(rawStatus);

      if (!nextStatus) {
        return res.status(400).json({
          message: "Valid status required (received, in_progress, delivered, cancelled)",
        });
      }

      const existingOrder = await adminDeliveryDeps.storage.getOrderById(req.params.id);
      if (!existingOrder) {
        return res.status(404).json({ message: "Order not found" });
      }

      const cleanNote = (
        typeof note === "string"
          ? note
          : typeof deliveryNotes === "string"
            ? deliveryNotes
            : ""
      ).trim() || undefined;

      const safeFiles = Array.isArray(deliveryFileUrls)
        ? deliveryFileUrls.filter((u): u is string => typeof u === "string" && u.trim().length > 0)
        : undefined;

      const statusChanged = existingOrder.status !== nextStatus;

      if (!statusChanged && !cleanNote && (!safeFiles || safeFiles.length === 0)) {
        return res.json({
          ...existingOrder,
          unchanged: true,
          statusEmailSent: false,
          feedbackEmailSent: false,
        });
      }

      const updatedOrder = await adminDeliveryDeps.storage.updateOrderStatus(
        req.params.id,
        nextStatus,
        cleanNote,
        safeFiles
      );

      const meta = getOrderStatusMeta(nextStatus);

      await adminDeliveryDeps.storage.createOrderActivity({
        orderId: req.params.id,
        type: statusChanged ? 'status_change' : 'admin_message',
        title: statusChanged ? meta.activityTitle : 'Update from SAGEDO Team',
        message: cleanNote || meta.defaultActivityMessage,
        createdBy: 'admin',
      });

      let statusEmailSent = false;
      let feedbackEmailSent = false;

      // Never duplicate status emails when the exact same status is submitted again,
      // and never fail the status change if email sending fails.
      if (statusChanged) {
        try {
          const statusEmailRes = await adminDeliveryDeps.sendOrderStatusUpdateEmail({
            customerName: updatedOrder.customerName || 'Customer',
            customerEmail: updatedOrder.customerEmail,
            orderId: updatedOrder.id,
            serviceName: updatedOrder.serviceName,
            previousStatus: existingOrder.status,
            nextStatus,
            note: cleanNote,
            deliveryFileUrls: safeFiles || updatedOrder.deliveryFileUrls || [],
          });
          statusEmailSent = statusEmailRes.ok;
        } catch (emailErr) {
          console.error("Order status email failed (non-blocking):", emailErr);
        }

        if (nextStatus === 'delivered') {
          try {
            const claimed = await adminDeliveryDeps.storage.claimInitialFeedbackEmailSent(req.params.id);
            if (claimed) {
              const fbRes = await adminDeliveryDeps.sendOrderFeedbackRequestEmail({
                customerName: updatedOrder.customerName || 'Customer',
                customerEmail: updatedOrder.customerEmail,
                orderId: updatedOrder.id,
                serviceName: updatedOrder.serviceName,
                isReminder: false,
              });
              feedbackEmailSent = fbRes.ok;
            }
          } catch (fbErr) {
            console.error("Delivered feedback request email failed (non-blocking):", fbErr);
          }
        }
      }

      res.json({
        ...updatedOrder,
        statusEmailSent,
        feedbackEmailSent,
      });
    } catch (error) {
      console.error("Error updating order:", error);
      res.status(500).json({ message: "Failed to update order" });
    }
  });

  app.patch('/api/admin/orders/:id/checklist', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const order = await adminDeliveryDeps.storage.getOrderById(req.params.id);
      if (!order) {
        return res.status(404).json({ message: "Order not found" });
      }

      const allowedIds = new Set(getPackageChecklist(order.serviceId).map((item) => item.id));
      const { itemId, checked, checklist } = req.body || {};
      const nextChecklist: Record<string, boolean> = {
        ...((order.adminChecklist && typeof order.adminChecklist === 'object') ? order.adminChecklist : {}),
      };

      if (typeof itemId === 'string') {
        if (!allowedIds.has(itemId) || typeof checked !== 'boolean') {
          return res.status(400).json({ message: "Valid checklist itemId and boolean checked state required" });
        }
        nextChecklist[itemId] = checked;
      } else if (checklist && typeof checklist === 'object' && !Array.isArray(checklist)) {
        for (const [k, v] of Object.entries(checklist)) {
          if (!allowedIds.has(k) || typeof v !== 'boolean') {
            return res.status(400).json({ message: `Invalid checklist entry: ${k}` });
          }
          nextChecklist[k] = v;
        }
      } else {
        return res.status(400).json({ message: "Provide itemId + checked or checklist object" });
      }

      const updated = await adminDeliveryDeps.storage.updateOrderAdminChecklist(order.id, nextChecklist);
      res.json({ ok: true, orderId: updated.id, adminChecklist: updated.adminChecklist || {} });
    } catch (error) {
      console.error("Error updating admin order checklist:", error);
      res.status(500).json({ message: "Failed to update checklist" });
    }
  });

  app.get('/api/admin/stats', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching admin stats:", error);
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  app.post('/api/admin/optimize-prices', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const result = await storage.optimizeServicePrices();
      res.json({ message: result });
    } catch (error) {
      console.error("Error optimizing prices:", error);
      res.status(500).json({ message: "Failed to optimize prices" });
    }
  });

  // Analytics routes
  app.post('/api/track-visit', async (req, res) => {
    try {
      const path = req.body.path || '/';

      await storage.logVisit({
        ipHash: null,
        userAgent: null,
        path,
      });

      res.json({ success: true });
    } catch (error) {
      // Don't fail the request if tracking fails
      console.error("Error tracking visit:", error);
      res.json({ success: false });
    }
  });

  app.post('/api/services/:id/click', async (req, res) => {
    try {
      await storage.incrementServiceClick(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error tracking service click:", error);
      res.status(500).json({ message: "Failed to track click" });
    }
  });

  // Feedback routes
  app.post('/api/feedback', async (req: any, res) => {
    try {
      const { message, rating } = req.body;
      const userId = req.user?.claims?.sub || req.session?.user?.id; // Optional user ID

      if (!message) {
        return res.status(400).json({ message: "Message is required" });
      }

      const feedback = await storage.createFeedback({
        message,
        rating: rating || null,
        userId: userId || null,
      });

      await notifyAdmins(
        `📝 New Feedback (${rating || 'N/A'}/5)`,
        `User ID: ${userId || 'anonymous'}\nMessage: ${message}`
      );

      res.json(feedback);
    } catch (error) {
      console.error("Error submitting feedback:", error);
      res.status(500).json({ message: "Failed to submit feedback" });
    }
  });

  app.get('/api/admin/feedback', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const feedbacks = await storage.getAllFeedbacks();
      res.json(feedbacks);
    } catch (error) {
      console.error("Error fetching feedback:", error);
      res.status(500).json({ message: "Failed to fetch feedback" });
    }
  });

  // Gallery routes (public)
  app.get('/api/gallery', async (req, res) => {
    try {
      const items = await storage.getVisibleGalleryItems();
      res.json(items);
    } catch (error) {
      console.error("Error fetching gallery:", error);
      res.status(500).json({ message: "Failed to fetch gallery" });
    }
  });

  // Admin Gallery routes
  app.post('/api/admin/gallery', isAuthenticated, isAdmin, upload.single('image'), async (req: any, res) => {
    try {
      const { title, description, type, clientName, clientRole, rating } = req.body;

      if (!title || !type) {
        return res.status(400).json({ message: "Title and type are required" });
      }

      // If image uploaded, you would handle it here (e.g., upload to cloud storage)
      // For now, we'll store image URL if provided
      const imageUrl = req.body.imageUrl || null;

      const item = await storage.createGalleryItem({
        title,
        content: description || null,
        imageUrl,
        type, // 'work_showcase' or 'testimonial'
        clientName: clientName || null,
        clientRole: clientRole || null,
        rating: rating ? parseInt(rating) : null,
        isVisible: true,
      });

      res.json(item);
    } catch (error) {
      console.error("Error creating gallery item:", error);
      res.status(500).json({ message: "Failed to create gallery item" });
    }
  });

  // Approve feedback as testimonial (adds to gallery)
  app.post('/api/admin/feedback/:id/approve', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { clientName, clientRole } = req.body;
      const feedbackId = req.params.id;

      // Get the feedback
      const feedbacks = await storage.getAllFeedbacks();
      const feedback = feedbacks.find(f => f.id === feedbackId);

      if (!feedback) {
        return res.status(404).json({ message: "Feedback not found" });
      }

      // Create a testimonial gallery item from feedback
      const item = await storage.createGalleryItem({
        title: "Client Testimonial",
        content: feedback.message,
        imageUrl: null,
        type: 'testimonial',
        clientName: clientName || 'Anonymous User',
        clientRole: clientRole || 'SAGE DO User',
        rating: feedback.rating,
        isVisible: true,
      });

      res.json({ success: true, testimonial: item });
    } catch (error) {
      console.error("Error approving feedback:", error);
      res.status(500).json({ message: "Failed to approve feedback" });
    }
  });

  // Admin: Reset analytics only (visitors, service clicks) - safer than full reset
  app.post('/api/admin/reset-analytics', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { db } = await import('./db.js');
      const { sql } = await import('drizzle-orm');

      // Clear site visits table
      await db.execute(sql`TRUNCATE TABLE site_visits`);

      // Reset service click counts to 0
      await db.execute(sql`UPDATE services SET click_count = 0`);

      // Reset user login counts to 0
      await db.execute(sql`UPDATE users SET login_count = 0`);

      // Reset Admin Onboarding (so survey appears again)
      await db.execute(sql`UPDATE users SET is_onboarding_completed = false WHERE id = 'admin'`);

      console.log('📊 ANALYTICS RESET: Visitors, click counts, and admin onboarding reset');

      res.json({
        success: true,
        message: 'Analytics cleared. Admin survey reset. Refresh page to see survey.'
      });
    } catch (error) {
      console.error("Error resetting analytics:", error);
      res.status(500).json({ message: "Failed to reset analytics" });
    }
  });



  // Contact Form
  app.post('/api/contact', async (req, res) => {
    try {
      const data = insertContactMessageSchema.parse(req.body);

      // Save to DB
      const message = await storage.createContactMessage(data);

      // Send email to admin
      await sendContactEmail(escapeHtml(data.name), escapeHtml(data.email), escapeHtml(data.subject), escapeHtml(data.message));

      res.json(message);
    } catch (error: any) {
      console.error('Contact form error:', error);
      res.status(400).json({ message: error.message || 'Failed to send message' });
    }
  });

  // Social Login Routes (with graceful error handling)
  app.get('/api/auth/google', (req, res, next) => {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
      return res.status(503).json({
        message: 'Google login is not configured. Please use email/password login or contact support.'
      });
    }
    passport.authenticate('google', { scope: ['profile', 'email'] })(req, res, next);
  });

  app.get('/api/auth/google/callback',
    (req, res, next) => {
      if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
        return res.redirect('/login?error=google_not_configured');
      }
      passport.authenticate('google', { failureRedirect: '/login?error=google_failed' })(req, res, next);
    },
    (req, res) => {
      res.redirect('/dashboard');
    }
  );

  app.get('/api/auth/github', (req, res, next) => {
    if (!process.env.GITHUB_CLIENT_ID || !process.env.GITHUB_CLIENT_SECRET) {
      return res.status(503).json({
        message: 'GitHub login is not configured. Please use email/password login or contact support.'
      });
    }
    passport.authenticate('github', { scope: ['user:email'] })(req, res, next);
  });

  app.get('/api/auth/github/callback',
    (req, res, next) => {
      if (!process.env.GITHUB_CLIENT_ID || !process.env.GITHUB_CLIENT_SECRET) {
        return res.redirect('/login?error=github_not_configured');
      }
      passport.authenticate('github', { failureRedirect: '/login?error=github_failed' })(req, res, next);
    },
    (req, res) => {
      res.redirect('/dashboard');
    }
  );

  // 2FA Routes
  app.post('/api/auth/2fa/setup', async (req: any, res) => {
    if (!req.user) return res.status(401).send('Unauthorized');

    const secret = generate2FASecret();
    const qrCode = await generate2FAQRCode(req.user.email, secret);

    // Ideally store secret temporarily in session until verified, but for simplicity saving to user pending verify or just handling in frontend
    req.session.temp2faSecret = secret;

    res.json({ secret, qrCode });
  });

  app.post('/api/auth/2fa/enable', async (req: any, res) => {
    if (!req.user || !req.session.temp2faSecret) return res.status(401).send('Unauthorized');

    const { token } = req.body;
    const verified = verify2FAToken(token, req.session.temp2faSecret);

    if (verified) {
      await storage.upsertUser({
        ...req.user,
        isTwoFactorEnabled: true,
        twoFactorSecret: req.session.temp2faSecret
      } as any);
      delete req.session.temp2faSecret;
      res.json({ success: true });
    } else {
      res.status(400).json({ message: 'Invalid token' });
    }
  });

  // 2FA Disable Route
  app.post('/api/auth/2fa/disable', async (req: any, res) => {
    if (!req.user) return res.status(401).send('Unauthorized');

    try {
      await storage.upsertUser({
        ...req.user,
        isTwoFactorEnabled: false,
        twoFactorSecret: null
      } as any);

      // Update session user
      req.user.isTwoFactorEnabled = false;
      req.user.twoFactorSecret = null;

      res.json({ success: true, message: '2FA disabled successfully' });
    } catch (error) {
      res.status(500).json({ message: 'Failed to disable 2FA' });
    }
  });

  // Invoice Route
  app.get('/api/orders/:id/invoice', async (req: any, res) => {
    if (!req.user) return res.status(401).send('Unauthorized');

    const order = await storage.getOrderById(req.params.id);
    if (!order) return res.status(404).send('Order not found');

    // Check ownership
    if (!req.user.isAdmin && order.userId !== req.user.id) {
      return res.status(403).send('Forbidden');
    }

    const doc = new PDFDocument();

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=invoice-${order.id}.pdf`);

    doc.pipe(res);

    doc.fontSize(25).text('Invoice', 50, 57);
    doc.fontSize(10).text(`Invoice Number: ${order.id}`, 200, 65, { align: 'right' });
    doc.text(`Date: ${new Date().toLocaleDateString()}`, 200, 80, { align: 'right' });
    doc.moveDown();

    doc.fontSize(12).text(`Customer: ${req.user.name}`, 50, 150);

    // Table Header
    doc.fontSize(10).text('Service', 50, 180).text('Price', 400, 180, { width: 100, align: 'right' });
    doc.moveTo(50, 195).lineTo(500, 195).stroke();

    // Table Row
    doc.fontSize(10).text(order.serviceName, 50, 210).text((order.amountPaid || 0).toString(), 400, 210, { width: 100, align: 'right' });

    doc.moveDown(4);
    doc.fontSize(14).text('Thank you for your business!', { align: 'center' });

    doc.end();
  });

  // Bruno /clear endpoint
  app.post('/api/bruno/clear', (req: any, res) => {
    try {
      const userId = req.session?.user?.id;
      BrunoBrain.clearHistory(userId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: 'Failed to clear history' });
    }
  });

  // =======================
  // FEEDBACK COLLECTION
  // =======================
  app.post('/api/feedback', async (req: any, res) => {
    try {
      const { rating, feedback, type } = req.body;
      const userId = req.session?.user?.id;
      const userEmail = req.session?.user?.email;

      console.log('📝 Feedback received:', { rating, feedback, type, userId, userEmail });

      await notifyAdmins(
        `📝 New Feedback (${rating || 'N/A'}/5)`,
        `Type: ${type || 'general'}\nUser: ${userEmail || userId || 'anonymous'}\nFeedback: ${feedback || ''}`
      );

      res.json({ success: true, message: 'Feedback received! Thank you!' });
    } catch (error) {
      console.error('Feedback error:', error);
      res.status(500).json({ error: 'Failed to submit feedback' });
    }
  });

  // =======================
  // BRUNO AI CHAT
  // =======================
  const handleBrunoPost = async (req: any, res: any) => {
    try {
      const { message, personality, profile } = req.body || {};

      if (!message || typeof message !== 'string') {
        return res.status(400).json({ text: "Please send a message!", options: [] });
      }

      const userId = req.session?.user?.id;
      const clientIp = req.ip || req.socket?.remoteAddress || 'anonymous';
      const response = await BrunoBrain.processMessage(
        userId,
        message.trim(),
        personality || 'standard',
        clientIp,
        profile
      );

      res.json(response);
    } catch (error) {
      console.error('Bruno chat error:', (error as any)?.name || 'Error');
      res.status(500).json({
        text: `I am having trouble right now. Please try again or reach our team on WhatsApp at ${CONTACT.phone}.`,
        options: ['Talk to Human', 'Try Again']
      });
    }
  };

  app.post('/api/bruno', handleBrunoPost);
  app.post('/api/bruno/chat', handleBrunoPost);

  // ═══════════════════════════════════════════════
  // MOBILE APP - OpenRouter Proxy (replaces Gemini)
  // Preserves exact { text, groundingMetadata: null } contract
  // ═══════════════════════════════════════════════
  registerMobileChatRoutes(app);



  // Redirect old audit subpaths to /free-audit (301)
  app.get('/free-audit/*', (_req, res) => {
    res.redirect(301, '/free-audit');
  });

  // ===== Free Preview Form Submission (TASK 1) =====
  app.post('/api/free-demo', demoLimiter, async (req: any, res) => {
    const startedAt = Date.now();
    const requestId = String(req.headers['x-vercel-id'] || crypto.randomUUID()).slice(0, 64);

    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const {
        name,
        business_name,
        city,
        whatsapp,
        email,
        website,
        interests,
        note,
        consent,
        email_followup_consent,
        honeypot,
        utm_source,
        utm_medium,
        utm_campaign,
        referrer
      } = body;

      // Anti-bot honeypot check: silently accept and discard if honeypot is filled
      if (honeypot) {
        console.warn(JSON.stringify({ event: 'free_demo_honeypot', requestId, durationMs: Date.now() - startedAt }));
        return res.json({ success: true, message: 'Preview request received' });
      }

      // Server-side validation (allow email/website as contact channel when lead comes from consented Bruno popup)
      const isBrunoPopupLead = utm_source === 'bruno_popup';
      if (!name || typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ message: 'Name is required' });
      }
      const normalizedBizName = (typeof business_name === 'string' && business_name.trim())
        ? business_name.trim()
        : (isBrunoPopupLead ? 'General Business Inquiry' : '');
      if (!normalizedBizName) {
        return res.status(400).json({ message: 'Business name is required' });
      }
      const normalizedCity = (typeof city === 'string' && city.trim())
        ? city.trim()
        : (isBrunoPopupLead ? 'Not specified' : '');
      if (!normalizedCity) {
        return res.status(400).json({ message: 'City is required' });
      }
      const phoneRegex = /^[+]?[0-9\s-]{10,15}$/;
      const cleanedPhone = (whatsapp || '').replace(/[\s-]/g, '');
      const hasValidPhone = typeof whatsapp === 'string' && phoneRegex.test(whatsapp.trim()) && cleanedPhone.replace(/\+/g, '').length >= 10;
      const hasEmailOrSite = isBrunoPopupLead && (
        (typeof email === 'string' && /\S+@\S+\.\S+/.test(email.trim())) ||
        (typeof website === 'string' && website.trim().length >= 3)
      );
      if (!hasValidPhone && !hasEmailOrSite) {
        return res.status(400).json({ message: 'Valid WhatsApp phone number (minimum 10 digits) is required' });
      }
      const contactIdentifier = hasValidPhone
        ? String(whatsapp).trim()
        : (typeof email === 'string' && email.trim()) || (typeof website === 'string' && website.trim()) || 'bruno-popup';
      if (!consent) {
        return res.status(400).json({ message: 'WhatsApp contact consent is required' });
      }

      const cleanEmail =
        typeof email === 'string' && /\S+@\S+\.\S+/.test(email.trim())
          ? email.trim().toLowerCase()
          : null;
      const hasEmailFollowupConsent = Boolean(cleanEmail && email_followup_consent === true);
      const enrichedNote = email
        ? [note ? note.trim() : null, `Email: ${email.trim()}`].filter(Boolean).join(' | ')
        : (note ? note.trim() : null);

      const stepTimeout = freeDemoNotificationDeps.timeoutMs;
      await runBoundedStep(requestId, 'db_insert', async () => {
        const { error: dbError } = await supabase
          .from('demo_requests')
          .insert([{
            name: name.trim(),
            business_name: normalizedBizName,
            city: normalizedCity,
            whatsapp: contactIdentifier,
            email: cleanEmail,
            email_followup_consent: hasEmailFollowupConsent,
            email_followup_consent_at: hasEmailFollowupConsent ? new Date().toISOString() : null,
            website: website ? website.trim() : null,
            interests: Array.isArray(interests) ? interests : [],
            note: enrichedNote,
            consent: Boolean(consent),
            utm_source: utm_source || null,
            utm_medium: utm_medium || null,
            utm_campaign: utm_campaign || null,
            referrer: referrer || null,
            status: 'new'
          }]);

        if (dbError) {
          throw new Error(dbError.code || dbError.message || 'SupabaseInsertError');
        }
      }, 5000);

      console.log(JSON.stringify({
        event: 'free_demo_saved',
        requestId,
        durationMs: Date.now() - startedAt,
      }));

      if (!res.headersSent) {
        res.status(200).json({ success: true, message: 'Preview request received', requestId });
      }

      const interestList = Array.isArray(interests) && interests.length > 0
        ? interests.join(', ')
        : 'None specified';
      const safeName = escapeHtml(name);
      const safeBusiness = escapeHtml(normalizedBizName);
      const safeCity = escapeHtml(normalizedCity);
      const safeWhatsapp = escapeHtml(contactIdentifier);
      const safeEmail = escapeHtml(email || 'Not provided');
      const safeWebsite = escapeHtml(website || 'Not provided');
      const safeInterests = escapeHtml(interestList);
      const safeNote = escapeHtml(note || 'None');
      const safeReferrer = escapeHtml(referrer || 'Direct');
      const safeUtm = `${escapeHtml(utm_source || '-')} / ${escapeHtml(utm_medium || '-')} / ${escapeHtml(utm_campaign || '-')}`;

      const webhookUrl = (process.env.LEAD_ALERT_WEBHOOK_URL || process.env.WHATSAPP_WEBHOOK_URL || '').trim();
      const leadAlertPayload = {
        name: name.trim(),
        email: (email || body.email || '').trim() || null,
        phone: contactIdentifier,
        whatsapp: contactIdentifier,
        businessName: normalizedBizName,
        business_name: normalizedBizName,
        city: normalizedCity,
        website: website ? website.trim() : null,
        timeline: isBrunoPopupLead ? 'Bruno Chat Inquiry' : '24-hour Free Preview',
        notes: note ? note.trim() : null,
        interests: Array.isArray(interests) ? interests : [],
        utm: { utm_source, utm_medium, utm_campaign, referrer },
        submittedAt: new Date().toISOString(),
        source: isBrunoPopupLead ? 'sagedo.in/bruno-popup' : 'sagedo.in/free-demo'
      };

      const backgroundNotifications = Promise.allSettled([
        runBoundedStep(requestId, 'email', () =>
          freeDemoNotificationDeps.sendContactEmail(
            safeName,
            safeWhatsapp,
            `🔥 ${isBrunoPopupLead ? 'BRUNO LEAD' : 'FREE PREVIEW REQUEST'}: ${safeBusiness} (${safeCity})`,
            `Name: ${safeName}\nBusiness: ${safeBusiness}\nCity: ${safeCity}\nContact: ${safeWhatsapp}\nEmail: ${safeEmail}\nWebsite: ${safeWebsite}\nInterests: ${safeInterests}\nTranscript / Note: ${safeNote}\nReferrer: ${safeReferrer}\nUTM: ${safeUtm}`
          ),
          stepTimeout
        ),
        runBoundedStep(requestId, 'telegram', () =>
          freeDemoNotificationDeps.sendAdminTelegramAlert(
            `🔥 ${isBrunoPopupLead ? 'BRUNO CHAT LEAD' : 'FREE PREVIEW REQUEST'}: ${normalizedBizName} (${normalizedCity})\nName: ${name.trim()}\nContact: ${contactIdentifier}\nEmail: ${email || 'Not provided'}\nWebsite: ${website || 'Not provided'}\nInterests: ${interestList}${note ? `\n\nTranscript:\n${note.trim().slice(0, 1800)}` : ''}`
          ),
          stepTimeout
        ),
        webhookUrl
          ? runBoundedStep(requestId, 'webhook', async () => {
              const resp = await freeDemoNotificationDeps.fetchFn(webhookUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(leadAlertPayload),
                signal: AbortSignal.timeout(stepTimeout),
              });
              if (!resp.ok) {
                throw new Error(`WebhookHTTP_${resp.status}`);
              }
            }, stepTimeout)
          : Promise.resolve(),
      ]);

      freeDemoNotificationDeps.waitUntilFn(backgroundNotifications);
    } catch (error: any) {
      console.error(JSON.stringify({
        event: 'free_demo_failed',
        requestId,
        step: 'handler',
        durationMs: Date.now() - startedAt,
        errorType: error?.name || 'Error',
      }));
      if (!res.headersSent) {
        res.status(500).json({ message: 'Failed to submit preview request' });
      }
    }
  });

  // Backward compatibility alias for /api/free-audit
  app.post('/api/free-audit', async (req: any, res) => {
    try {
      const { businessName, websiteUrl, socialHandle, biggestChallenge, whatsappNumber } = req.body;
      const phoneRegex = /^[+]?[0-9\s-]{10,15}$/;
      const cleanedPhone = (whatsappNumber || '').replace(/[\s-]/g, '');
      if (!businessName || !whatsappNumber || !phoneRegex.test(whatsappNumber.trim()) || cleanedPhone.replace(/\+/g, '').length < 10) {
        return res.status(400).json({ message: 'Business name and valid WhatsApp number (minimum 10 digits) are required' });
      }
      try {
        const safeBusiness = escapeHtml(businessName);
        const safePhone = escapeHtml(whatsappNumber);
        const safeWebsite = escapeHtml(websiteUrl || 'Not provided');
        const safeSocial = escapeHtml(socialHandle || 'Not provided');
        const safeChallenge = escapeHtml(biggestChallenge);
        await sendContactEmail(
          safeBusiness,
          safePhone,
          `🔥 FREE PREVIEW REQUEST: ${safeBusiness}`,
          `Business: ${safeBusiness}\nWebsite: ${safeWebsite}\nSocial: ${safeSocial}\nChallenge: ${safeChallenge}\nWhatsApp: ${safePhone}`
        );
      } catch (emailErr) {
        console.error('Admin notification email failed:', emailErr);
      }
      res.json({ success: true, message: 'Preview request received' });
    } catch (error: any) {
      res.status(500).json({ message: 'Failed to submit request' });
    }
  });

  // ===== Client Review / Testimonials Submission (TASK 2) =====
  app.post('/api/testimonials', demoLimiter, async (req: any, res) => {
    try {
      const { name, business, rating, written_review, media_url, media_type, consent } = req.body;

      if (!name || typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ message: 'Name is required' });
      }
      const normalizedBusiness = typeof business === 'string' ? business.trim() : '';
      const numRating = Number(rating);
      if (!numRating || numRating < 1 || numRating > 5) {
        return res.status(400).json({ message: 'Rating must be between 1 and 5' });
      }
      if (!written_review || typeof written_review !== 'string' || !written_review.trim()) {
        return res.status(400).json({ message: 'Written review is required' });
      }
      if (!consent) {
        return res.status(400).json({ message: 'Consent is required to publish review' });
      }

      console.log('⭐ New Testimonial submitted:', { name, business: normalizedBusiness, rating });

      const { data, error: dbError } = await supabase
        .from('testimonials')
        .insert([{
          name: name.trim(),
          business: normalizedBusiness,
          rating: numRating,
          written_review: written_review.trim(),
          media_url: media_url || null,
          media_type: media_type || null,
          consent: Boolean(consent),
          status: 'pending' // Admin must approve in Supabase dashboard
        }])
        .select();

      if (dbError) {
        console.error('Supabase testimonials insert error:', dbError);
      }

      // Notify admin via email
      try {
        const safeName = escapeHtml(name);
        const safeBusiness = escapeHtml(normalizedBusiness || 'Independent');
        const safeReview = escapeHtml(written_review);
        const safeMedia = escapeHtml(media_url || 'None');
        await sendContactEmail(
          safeName,
          'reviews@sagedo.in',
          `⭐ NEW REVIEW PENDING APPROVAL: ${safeName} (${safeBusiness}) - ${numRating} Stars`,
          `Name: ${safeName}\nBusiness: ${safeBusiness}\nRating: ${numRating} Stars\nReview: ${safeReview}\nMedia: ${safeMedia}\n\nPlease approve or reject this testimonial in the Supabase dashboard.`
        );
      } catch (emailErr) {
        console.error('Admin notification email failed for review:', emailErr);
      }

      res.json({ success: true, message: 'Review submitted for approval' });
    } catch (error: any) {
      console.error('Testimonial submission error:', error);
      res.status(500).json({ message: 'Failed to submit review' });
    }
  });

  // Get approved testimonials for public display
  app.get('/api/testimonials/approved', async (_req, res) => {
    try {
      const sb = getSupabaseClient();
      if (!sb) {
        return res.json([]);
      }
      const { data, error } = await sb
        .from('testimonials')
        .select('*')
        .eq('status', 'approved')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching approved testimonials:', error);
        return res.json([]);
      }
      res.json(data || []);
    } catch (error) {
      res.status(500).json({ message: 'Error retrieving testimonials' });
    }
  });

  // Upload review media fallback
  app.post('/api/upload-review-media', upload.single('file'), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'No file provided' });
      }
      const result = await uploadToSupabase(req.file.buffer, req.file.originalname, 'testimonials');
      res.json({ url: result.url });
    } catch (error: any) {
      console.error('Review media upload error:', error);
      res.status(500).json({ message: 'Upload failed' });
    }
  });

  // ===== Newsletter Subscription (GAP-26) =====
  app.post('/api/newsletter', async (req: any, res) => {
    try {
      const { email, source } = req.body;

      if (!email || !email.includes('@')) {
        return res.status(400).json({ message: 'Valid email is required' });
      }

      console.log('📧 Newsletter Subscription:', { email, source });

      // Send admin notification
      try {
        const safeEmail = escapeHtml(email);
        const safeSource = escapeHtml(source || 'unknown');
        await sendContactEmail(
          'Newsletter Subscriber',
          safeEmail,
          `📧 NEW Newsletter Subscriber: ${safeEmail}`,
          `Email: ${safeEmail}\nSource: ${safeSource}\nTime: ${new Date().toISOString()}`
        );
      } catch (emailErr) {
        console.error('Newsletter notification email failed:', emailErr);
      }

      res.json({ success: true, message: 'Subscribed successfully' });
    } catch (error: any) {
      console.error('Newsletter error:', error);
      res.status(500).json({ message: 'Failed to subscribe' });
    }
  });

  // Public Wall of Fame & Feedback routes (B7)
  registerWallOfFameRoutes(app);

  // Prompt-to-Website Draft generator routes (B9)
  registerSiteDraftRoutes(app);

  // Anonymous server-side funnel tracking routes (B9 6C)
  registerFunnelRoutes(app);

  // Real Google PageSpeed Insights speed test (Run 17 / P1.13)
  registerSpeedTestRoutes(app);

  // Admin segmented funnel analytics (groups < 20 visitors redacted)
  app.get('/api/admin/funnel', isAuthenticated, isAdmin, async (_req, res) => {
    try {
      const summary = await funnelDeps.storage.getFunnelAnalyticsSummary();
      return res.json(summary);
    } catch (error) {
      console.error("Error fetching admin funnel analytics:", error);
      return res.status(500).json({ message: "Failed to load funnel analytics" });
    }
  });

  // Admin on-demand "Send test digest"
  app.post('/api/admin/weekly-digest/test', isAuthenticated, isAdmin, async (_req, res) => {
    try {
      const result = await runWeeklyDigestCronJob({
        storage: adminDeliveryDeps.storage,
        sendDigestEmail: adminDeliveryDeps.sendWeeklyDigestEmail,
        sendDigestTelegram: adminDeliveryDeps.sendAdminTelegramAlertWithResult,
        isTest: true,
      });
      return res.json(result);
    } catch (error) {
      console.error("Test weekly digest failed:", error);
      return res.status(500).json({ ok: false, message: "Failed to send test digest" });
    }
  });

  // Public honest start-date availability (zero PII, computed from config + paid orders in progress)
  app.get('/api/availability', async (_req, res) => {
    try {
      const counts = await adminDeliveryDeps.storage.getActivePaidOrderCounts();
      const summary = computeAvailability({
        activeShortOrders: counts.activeShortOrders,
        activeBuildOrders: counts.activeBuildOrders,
      });
      res.setHeader('Cache-Control', 'public, max-age=60');
      return res.json({ ok: true, ...summary });
    } catch (error) {
      console.error("Availability lookup error:", error);
      const fallback = computeAvailability({ activeShortOrders: 0, activeBuildOrders: 0 });
      return res.json({ ok: true, ...fallback });
    }
  });

  // One-click email unsubscribe (GET for browser link click, POST for RFC 8058 mail clients)
  app.get('/api/unsubscribe', async (req, res) => {
    const token = String(req.query?.token || '').trim();
    try {
      const result = await adminDeliveryDeps.storage.unsubscribeByToken(token);
      if (!result.ok) {
        return res.status(400).type('html').send(
          `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Unsubscribe | SAGEDO</title></head><body style="font-family:Segoe UI,Arial,sans-serif;background:#0b0f17;color:#f8fafc;padding:40px;max-width:520px;margin:0 auto;"><h1>Invalid or expired link</h1><p>This unsubscribe link could not be verified. If you want to stop follow-up emails, please reply to hello@sagedo.in and we will remove your address right away.</p><p><a href="https://sagedo.in" style="color:#fb7185;">Back to SAGEDO</a></p></body></html>`
        );
      }
      return res.status(200).type('html').send(
        `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Unsubscribed | SAGEDO</title></head><body style="font-family:Segoe UI,Arial,sans-serif;background:#0b0f17;color:#f8fafc;padding:40px;max-width:520px;margin:0 auto;"><h1>You are unsubscribed</h1><p>You will not receive any more follow-up emails from SAGEDO at this address.</p><p><a href="https://sagedo.in" style="color:#fb7185;">Back to SAGEDO</a></p></body></html>`
      );
    } catch (error) {
      console.error("Unsubscribe GET error:", error);
      return res.status(500).type('html').send(
        `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Unsubscribe | SAGEDO</title></head><body style="font-family:Segoe UI,Arial,sans-serif;background:#0b0f17;color:#f8fafc;padding:40px;max-width:520px;margin:0 auto;"><h1>Something went wrong</h1><p>Please try again in a moment or email hello@sagedo.in to unsubscribe.</p></body></html>`
      );
    }
  });

  app.post('/api/unsubscribe', async (req, res) => {
    const token = String(req.query?.token || req.body?.token || '').trim();
    try {
      const result = await adminDeliveryDeps.storage.unsubscribeByToken(token);
      if (!result.ok) {
        return res.status(400).json({ ok: false, message: "Invalid or expired unsubscribe token" });
      }
      return res.status(200).json({ ok: true, message: "Unsubscribed" });
    } catch (error) {
      console.error("Unsubscribe POST error:", error);
      return res.status(500).json({ ok: false, message: "Failed to unsubscribe" });
    }
  });

  // Daily Vercel Cron: 3-day feedback reminders + consent-only day 2 / day 5 lead follow-ups
  // (No extra Vercel cron added so we stay within the Hobby 2-cron limit.)
  const handleFeedbackReminderCron = async (req: any, res: any) => {
    if (!verifyCronSecret(req.headers.authorization, process.env.CRON_SECRET)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    try {
      const summary = await runFeedbackReminderCronJob({
        storage: adminDeliveryDeps.storage,
        sendFeedbackEmail: adminDeliveryDeps.sendOrderFeedbackRequestEmail,
      });
      let leadFollowups: { ok: boolean; checked: number; sent: number; skipped: number; errors: number };
      try {
        leadFollowups = await runLeadFollowupCronJob({
          storage: adminDeliveryDeps.storage,
          sendLeadFollowupEmail: adminDeliveryDeps.sendLeadFollowupEmail,
        });
      } catch (followupErr) {
        console.error("Lead follow-up cron failed:", followupErr);
        leadFollowups = { ok: false, checked: 0, sent: 0, skipped: 0, errors: 1 };
      }
      return res.json({ ...summary, leadFollowups });
    } catch (error) {
      console.error("Feedback reminder cron failed:", error);
      return res.status(500).json({ message: "Cron job failed" });
    }
  };
  app.get('/api/cron/feedback-reminders', handleFeedbackReminderCron);
  app.post('/api/cron/feedback-reminders', handleFeedbackReminderCron);

  // Weekly Vercel Cron (Mondays 09:00 IST = 03:30 UTC): aggregate digest email + Telegram
  const handleWeeklyDigestCron = async (req: any, res: any) => {
    const cronSecret = (process.env.CRON_SECRET || "").trim();
    if (!cronSecret) {
      console.error("Weekly digest cron disabled: CRON_SECRET env var is unset");
      return res.status(503).json({ ok: false, message: "CRON_SECRET is not configured" });
    }
    if (!verifyCronSecret(req.headers.authorization, cronSecret)) {
      return res.status(401).json({ ok: false, message: "Unauthorized" });
    }
    try {
      const isTest = req.query?.test === "1" || req.query?.test === "true" || req.body?.test === true;
      const result = await runWeeklyDigestCronJob({
        storage: adminDeliveryDeps.storage,
        sendDigestEmail: adminDeliveryDeps.sendWeeklyDigestEmail,
        sendDigestTelegram: adminDeliveryDeps.sendAdminTelegramAlertWithResult,
        isTest,
      });
      return res.json(result);
    } catch (error) {
      console.error("Weekly digest cron failed:", error);
      return res.status(500).json({ ok: false, message: "Weekly digest cron failed" });
    }
  };
  app.get('/api/cron/weekly-digest', handleWeeklyDigestCron);
  app.post('/api/cron/weekly-digest', handleWeeklyDigestCron);
}

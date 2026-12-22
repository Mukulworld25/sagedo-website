import { sql } from 'drizzle-orm';
import { relations } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  integer,
  text,
  boolean,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import type { SiteDraftSpec } from "./site-draft.js";
import type { SpeedTestResult } from "./speed-test.js";

// Session storage table (required for Replit Auth)
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// Users table
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique().notNull(),
  passwordHash: varchar("password_hash"),
  name: varchar("name"),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  tokenBalance: integer("token_balance").default(0).notNull(),
  hasGoldenTicket: boolean("has_golden_ticket").default(false).notNull(),
  hasWelcomeBonus: boolean("has_welcome_bonus").default(false).notNull(),
  isAdmin: boolean("is_admin").default(false).notNull(),
  loginCount: integer("login_count").default(0).notNull(),
  lastLoginAt: timestamp("last_login_at"),
  resetToken: varchar("reset_token"),
  resetTokenExpiry: timestamp("reset_token_expiry"),
  isEmailVerified: boolean("is_email_verified").default(false).notNull(),
  verificationToken: varchar("verification_token"),
  googleId: varchar("google_id"),
  githubId: varchar("github_id"),
  isTwoFactorEnabled: boolean("is_two_factor_enabled").default(false).notNull(),
  twoFactorSecret: varchar("two_factor_secret"),
  subscriptionTier: varchar("subscription_tier", { length: 20 }).default("starter").notNull(), // 'starter' or 'pro'

  // Onboarding / Survey Fields
  profession: varchar("profession"),
  age: integer("age"),
  gender: varchar("gender"),
  aiProficiency: varchar("ai_proficiency"),
  mobileNumber: varchar("mobile_number"),
  referralSource: varchar("referral_source"),  // How did you find us?
  pushToken: varchar("push_token"), // Store Expo Push Token
  isOnboardingCompleted: boolean("is_onboarding_completed").default(false).notNull(),

  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Services catalog
export const services = pgTable("services", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description").notNull(),
  price: integer("price").notNull(), // in rupees
  category: varchar("category", { length: 50 }).notNull(), // Business, Startup Launch, Scale Business, AI Automation
  imageUrl: text("image_url"),
  isGoldenEligible: boolean("is_golden_eligible").default(false).notNull(),
  deliveryTime: text("delivery_time"), // e.g., "24 hours", "2-3 days"
  clickCount: integer("click_count").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Orders
export const orders = pgTable("orders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  serviceId: varchar("service_id"),
  serviceName: text("service_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  customerName: text("customer_name"),
  requirements: text("requirements"),
  fileUrls: text("file_urls").array(),
  status: varchar("status", { length: 50 }).default("pending").notNull(), // pending, processing, finalizing, delivered
  paidWithTokens: boolean("paid_with_tokens").default(false),
  paidWithGolden: boolean("paid_with_golden").default(false),
  amountPaid: integer("amount_paid").default(0),
  paymentId: varchar("payment_id"), // Razorpay payment ID
  paymentStatus: varchar("payment_status", { length: 50 }).default("pending"), // pending, paid, failed
  deliveryPreference: varchar("delivery_preference", { length: 20 }).default("platform"), // platform, email
  deliveryFileUrls: text("delivery_file_urls").array(), // Files uploaded by admin for delivery
  deliveryNotes: text("delivery_notes"),
  deliveredAt: timestamp("delivered_at"),
  adminChecklist: jsonb("admin_checklist").$type<Record<string, boolean>>().default(sql`'{}'::jsonb`),
  feedbackEmailSentAt: timestamp("feedback_email_sent_at"),
  feedbackReminderSentAt: timestamp("feedback_reminder_sent_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Token transactions
export const tokenTransactions = pgTable("token_transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  amount: integer("amount").notNull(), // positive for earn, negative for spend
  type: varchar("type", { length: 50 }).notNull(), // welcome, referral, survey, daily_login, spend
  description: text("description").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Gallery items (testimonials and work showcase)
export const gallery = pgTable("gallery", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  type: varchar("type", { length: 50 }).notNull(), // testimonial, work_showcase
  title: text("title"),
  content: text("content"),
  imageUrl: text("image_url"),
  clientName: text("client_name"),
  clientRole: text("client_role"),
  rating: integer("rating"), // 1-5 stars for testimonials
  isVisible: boolean("is_visible").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Site visits tracking
export const siteVisits = pgTable("site_visits", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ipHash: varchar("ip_hash"), // Hashed IP for privacy
  userAgent: text("user_agent"),
  path: varchar("path"),
  visitedAt: timestamp("visited_at").defaultNow(),
});

// Feedback system
export const feedbacks = pgTable("feedbacks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id), // Nullable for anonymous feedback
  message: text("message").notNull(),
  rating: integer("rating"), // 1-5 stars
  createdAt: timestamp("created_at").defaultNow(),
});

// Track emails that have used welcome bonus (prevents abuse on account delete/recreate)
export const usedEmails = pgTable("used_emails", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique().notNull(),
  reason: varchar("reason", { length: 50 }).default("welcome_bonus"), // welcome_bonus, golden_ticket_used
  usedAt: timestamp("used_at").defaultNow(),
});

// Contact/Support messages
export const contactMessages = pgTable("contact_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: varchar("email").notNull(),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  status: varchar("status", { length: 20 }).default("new"), // new, read, replied
  createdAt: timestamp("created_at").defaultNow(),
});

// Order Activity/Updates for transparent tracking
export const orderActivities = pgTable("order_activities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: varchar("order_id").references(() => orders.id).notNull(),
  type: varchar("type", { length: 50 }).notNull(), // status_change, admin_message, customer_reply, info_needed
  title: varchar("title", { length: 255 }), // e.g., "Work Started", "Need Information"
  message: text("message"), // Optional detailed message
  isRead: boolean("is_read").default(false), // Has customer seen this?
  createdBy: varchar("created_by", { length: 50 }).default("system"), // system, admin, customer
  createdAt: timestamp("created_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  orders: many(orders),
  transactions: many(tokenTransactions),
}));

export const ordersRelations = relations(orders, ({ one }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
  service: one(services, {
    fields: [orders.serviceId],
    references: [services.id],
  }),
}));

export const tokenTransactionsRelations = relations(tokenTransactions, ({ one }) => ({
  user: one(users, {
    fields: [tokenTransactions.userId],
    references: [users.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertServiceSchema = createInsertSchema(services).omit({
  id: true,
  createdAt: true,
});

export const insertOrderSchema = createInsertSchema(orders).omit({
  id: true,
  adminChecklist: true,
  feedbackEmailSentAt: true,
  feedbackReminderSentAt: true,
  createdAt: true,
  updatedAt: true,
});

export const insertTokenTransactionSchema = createInsertSchema(tokenTransactions).omit({
  id: true,
  createdAt: true,
});

export const insertGallerySchema = createInsertSchema(gallery).omit({
  id: true,
  createdAt: true,
});

export const insertSiteVisitSchema = createInsertSchema(siteVisits).omit({
  id: true,
  visitedAt: true,
});


export const insertFeedbackSchema = createInsertSchema(feedbacks).omit({
  id: true,
  createdAt: true,
});

export const insertContactMessageSchema = createInsertSchema(contactMessages).omit({
  id: true,
  createdAt: true,
  status: true,
});

export const insertOrderActivitySchema = createInsertSchema(orderActivities).omit({
  id: true,
  createdAt: true,
  isRead: true,
});

// Demo requests (Free Preview)
export const demoRequests = pgTable("demo_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  createdAt: timestamp("created_at").defaultNow(),
  name: text("name").notNull(),
  businessName: text("business_name").notNull(),
  city: text("city").notNull(),
  whatsapp: text("whatsapp").notNull(),
  website: text("website"),
  interests: text("interests").array(),
  note: text("note"),
  email: text("email"),
  emailFollowupConsent: boolean("email_followup_consent").default(false).notNull(),
  emailFollowupConsentAt: timestamp("email_followup_consent_at"),
  consent: boolean("consent").default(false).notNull(),
  utmSource: text("utm_source"),
  utmMedium: text("utm_medium"),
  utmCampaign: text("utm_campaign"),
  referrer: text("referrer"),
  status: text("status").default("new").notNull(),
});

export const insertDemoRequestSchema = createInsertSchema(demoRequests).omit({
  id: true,
  createdAt: true,
  status: true,
});

// Testimonials (Client Reviews)
export const testimonials = pgTable("testimonials", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  createdAt: timestamp("created_at").defaultNow(),
  name: text("name").notNull(),
  business: text("business").notNull(),
  rating: integer("rating").notNull(),
  writtenReview: text("written_review").notNull(),
  mediaUrl: text("media_url"),
  mediaType: text("media_type"),
  consent: boolean("consent").default(false).notNull(),
  status: text("status").default("pending").notNull(),
});

export const insertTestimonialSchema = createInsertSchema(testimonials).omit({
  id: true,
  createdAt: true,
  status: true,
});

// B7 Wall of Fame public entries (approved defaults false; RLS + API never auto-approve)
export const wallOfFameEntries = pgTable("wall_of_fame_entries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  name: text("name").notNull(),
  role: text("role"),
  business: text("business").notNull(),
  city: text("city").notNull(),
  rating: integer("rating").notNull(),
  shortText: text("short_text").notNull(),
  photoFree: boolean("photo_free").default(true).notNull(),
  consentPublic: boolean("consent_public").default(false).notNull(),
  approved: boolean("approved").default(false).notNull(),
  status: varchar("status", { length: 20 }).default("pending").notNull(),
  orderId: varchar("order_id"),
});

// B9 Prompt-to-Website drafts (unguessable ID, 14-day expiration, RLS disabled for public list)
export const siteDrafts = pgTable("site_drafts", {
  id: varchar("id", { length: 32 }).primaryKey(),
  specJson: jsonb("spec_json").$type<SiteDraftSpec>().notNull(),
  prompt: text("prompt").notNull(),
  city: text("city"),
  ipHash: varchar("ip_hash", { length: 64 }),
  leadName: text("lead_name"),
  leadEmail: text("lead_email"),
  leadPhone: text("lead_phone"),
  consent: boolean("consent").default(false).notNull(),
  status: varchar("status", { length: 32 }).default("draft").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
});

export const insertWallOfFameEntrySchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80, "Name must be at most 80 characters"),
  role: z.string().trim().max(80, "Role must be at most 80 characters").optional().or(z.literal("")),
  business: z.string().trim().min(2, "Business name must be at least 2 characters").max(100, "Business name must be at most 100 characters"),
  city: z.string().trim().min(2, "City must be at least 2 characters").max(60, "City must be at most 60 characters"),
  rating: z.coerce.number().int().min(1, "Rating must be between 1 and 5").max(5, "Rating must be between 1 and 5"),
  shortText: z.string().trim().min(10, "Review must be at least 10 characters").max(500, "Review must be at most 500 characters"),
  consent: z.literal(true, { errorMap: () => ({ message: "Explicit public consent is required" }) }),
  orderId: z.string().trim().max(64).optional().or(z.literal("")),
});

// Types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type Service = typeof services.$inferSelect;
export type InsertService = z.infer<typeof insertServiceSchema>;

export type Order = typeof orders.$inferSelect;
export type InsertOrder = z.infer<typeof insertOrderSchema>;

export type TokenTransaction = typeof tokenTransactions.$inferSelect;
export type InsertTokenTransaction = z.infer<typeof insertTokenTransactionSchema>;

export type Gallery = typeof gallery.$inferSelect;
export type InsertGallery = z.infer<typeof insertGallerySchema>;

export type SiteVisit = typeof siteVisits.$inferSelect;
export type InsertSiteVisit = z.infer<typeof insertSiteVisitSchema>;

export type Feedback = typeof feedbacks.$inferSelect;
export type InsertFeedback = z.infer<typeof insertFeedbackSchema>;

export type ContactMessage = typeof contactMessages.$inferSelect;
export type InsertContactMessage = z.infer<typeof insertContactMessageSchema>;

export type OrderActivity = typeof orderActivities.$inferSelect;
export type InsertOrderActivity = z.infer<typeof insertOrderActivitySchema>;

export type DemoRequest = typeof demoRequests.$inferSelect;
export type InsertDemoRequest = z.infer<typeof insertDemoRequestSchema>;

export type Testimonial = typeof testimonials.$inferSelect;
export type InsertTestimonial = z.infer<typeof insertTestimonialSchema>;

export type WallOfFameEntry = typeof wallOfFameEntries.$inferSelect;
export type InsertWallOfFameEntry = {
  name: string;
  role?: string | null;
  business: string;
  city: string;
  rating: number;
  shortText: string;
  orderId?: string | null;
};

export type SiteDraft = typeof siteDrafts.$inferSelect;
export type InsertSiteDraftRecord = {
  id: string;
  specJson: SiteDraftSpec;
  prompt: string;
  city?: string | null;
  ipHash?: string | null;
  expiresAt: Date;
};

// Server-side anonymous funnel events (no PII, RLS public insert only)
export const funnelEvents = pgTable("funnel_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  eventName: varchar("event_name", { length: 64 }).notNull(),
  page: varchar("page", { length: 120 }).default("/").notNull(),
  refId: varchar("ref_id", { length: 120 }),
  track: varchar("track", { length: 32 }),
  ageBand: varchar("age_band", { length: 32 }),
  workStyle: varchar("work_style", { length: 32 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type FunnelEvent = typeof funnelEvents.$inferSelect;
export type InsertFunnelEventRecord = {
  eventName: string;
  page?: string;
  refId?: string | null;
  track?: string | null;
  ageBand?: string | null;
  workStyle?: string | null;
};

// Aggregated weekly PII-scrubbed Bruno question counts (RLS enabled, service role only)
export const brunoQuestions = pgTable("bruno_questions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  week: varchar("week", { length: 16 }).notNull(),
  text: text("text").notNull(),
  count: integer("count").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type BrunoQuestion = typeof brunoQuestions.$inferSelect;

// Anonymous consented visitor onboarding signals for Bruno tracks & weekly digest (RLS enabled, service role only)
export const visitorSignals = pgTable("visitor_signals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionHash: varchar("session_hash", { length: 64 }).notNull(),
  ageBand: varchar("age_band", { length: 32 }),
  businessType: text("business_type"),
  website: text("website"),
  city: text("city"),
  workStyle: varchar("work_style", { length: 32 }),
  track: varchar("track", { length: 32 }).default("fast_visual").notNull(),
  needsTags: jsonb("needs_tags").$type<string[]>().default(sql`'[]'::jsonb`).notNull(),
  consentAt: timestamp("consent_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type VisitorSignal = typeof visitorSignals.$inferSelect;
export type UpsertVisitorSignalInput = {
  sessionHash: string;
  ageBand?: string | null;
  businessType?: string | null;
  website?: string | null;
  city?: string | null;
  workStyle?: string | null;
  track: string;
  needsTags?: string[];
  consentAt?: Date | null;
};

// 24-hour cache of Google PageSpeed Insights lab/field results (RLS enabled, service role only)
export const speedTestCache = pgTable("speed_test_cache", {
  url: varchar("url", { length: 512 }).primaryKey(),
  resultJson: jsonb("result_json").$type<SpeedTestResult>().notNull(),
  fetchedAt: timestamp("fetched_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
});

export type SpeedTestCacheRow = typeof speedTestCache.$inferSelect;

// One-click email unsubscribes (RLS enabled, service role only)
export const emailUnsubscribes = pgTable("email_unsubscribes", {
  email: varchar("email", { length: 255 }).primaryKey(),
  token: varchar("token", { length: 128 }).notNull(),
  source: varchar("source", { length: 64 }).default("lead_followup").notNull(),
  reason: text("reason"),
  unsubscribedAt: timestamp("unsubscribed_at").defaultNow().notNull(),
});

export type EmailUnsubscribe = typeof emailUnsubscribes.$inferSelect;

// Consent-only lead follow-up email log (RLS enabled, service role only; max 3 per email ever)
export const leadFollowupEmails = pgTable("lead_followup_emails", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  leadSource: varchar("lead_source", { length: 32 }).notNull(),
  leadId: varchar("lead_id", { length: 128 }).notNull(),
  leadEmail: varchar("lead_email", { length: 255 }).notNull(),
  step: varchar("step", { length: 16 }).notNull(),
  status: varchar("status", { length: 24 }).default("claimed").notNull(),
  unsubscribeToken: varchar("unsubscribe_token", { length: 128 }).notNull(),
  claimedAt: timestamp("claimed_at").defaultNow().notNull(),
  sentAt: timestamp("sent_at"),
});

export type LeadFollowupEmail = typeof leadFollowupEmails.$inferSelect;



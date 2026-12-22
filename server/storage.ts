import {
  users,
  services,
  orders,
  tokenTransactions,
  gallery,
  type User,
  type UpsertUser,
  type Service,
  type InsertService,
  type Order,
  type InsertOrder,
  type TokenTransaction,
  type InsertTokenTransaction,
  type Gallery,
  type InsertGallery,
  type SiteVisit,
  type InsertSiteVisit,
  siteVisits,
  type Feedback,
  type InsertFeedback,
  feedbacks,
  type ContactMessage,
  type InsertContactMessage,
  contactMessages,
  type OrderActivity,
  type InsertOrderActivity,
  orderActivities,
  type WallOfFameEntry,
  type InsertWallOfFameEntry,
  wallOfFameEntries,
  type SiteDraft,
  type InsertSiteDraftRecord,
  siteDrafts,
  type InsertFunnelEventRecord,
  funnelEvents,
  brunoQuestions,
  visitorSignals,
  type VisitorSignal,
  type UpsertVisitorSignalInput,
  speedTestCache,
  emailUnsubscribes,
  leadFollowupEmails,
  demoRequests,
  type EmailUnsubscribe,
} from "../shared/schema.js";
import type { SpeedTestResult } from "../shared/speed-test.js";
import {
  classifyOrderWorkBucket,
  isPaidOrderInProgress,
} from "../shared/availability.js";
import {
  computeWoWComparison,
  applyFunnelPrivacyThreshold,
  getIstWeekKey,
  summarizeSegmentedFunnelFromData,
  type DigestMetricComparison,
  type WeeklyDigestMetrics,
  type SegmentedFunnelCohort,
  type FunnelAnalyticsSummary,
} from "../shared/funnel.js";
export {
  computeWoWComparison,
  applyFunnelPrivacyThreshold,
  getIstWeekKey,
  summarizeSegmentedFunnelFromData,
  type DigestMetricComparison,
  type WeeklyDigestMetrics,
  type SegmentedFunnelCohort,
  type FunnelAnalyticsSummary,
};
import type { SiteDraftSpec } from "../shared/site-draft.js";
import { db, isDatabaseConfigured, pool } from "./db.js";
import { eq, desc, sql, gte, and, gt, lt, lte, isNotNull, isNull, inArray } from "drizzle-orm";

export interface OrderSummaryItem {
  id: string;
  status: string;
  paymentStatus: string | null;
  serviceId: string | null;
  serviceName: string;
  amountPaid: number | null;
  customerName: string | null;
  customerEmail: string;
  createdAt: Date | null;
}

export interface EligibleFollowupLead {
  leadSource: "demo_request" | "site_draft";
  leadId: string;
  leadName: string;
  leadEmail: string;
  businessName: string;
  createdAt: Date;
  sentSteps: string[];
  totalSentForEmail: number;
}

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: any): Promise<User>;
  upsertUser(user: UpsertUser): Promise<User>;
  deleteUser(id: string): Promise<void>;
  getUserByVerificationToken(token: string): Promise<User | undefined>;
  verifyUserEmail(userId: string): Promise<void>;
  submitOnboarding(userId: string, data: Partial<User>): Promise<User>; // New Onboarding Method
  updateUser(id: string, data: Partial<User>): Promise<User>;

  // Service operations
  getAllServices(): Promise<Service[]>;
  getServiceById(id: string): Promise<Service | undefined>;
  createService(service: InsertService): Promise<Service>;
  optimizeServicePrices(): Promise<string>;

  // Order operations
  getAllOrders(): Promise<Order[]>;
  getAllOrdersWithDetails(): Promise<any[]>;
  getRecentOrdersSummary(limit?: number): Promise<OrderSummaryItem[]>;
  getOrderById(id: string): Promise<Order | undefined>;
  getOrdersByUserId(userId: string): Promise<Order[]>;
  findOrderByRazorpayOrderId(razorpayOrderId: string): Promise<Order | undefined>;
  createOrder(order: InsertOrder): Promise<Order>;
  updateOrderStatus(
    id: string,
    status: string,
    deliveryNotes?: string,
    deliveryFileUrls?: string[]
  ): Promise<Order>;
  updateOrderAdminChecklist(id: string, checklist: Record<string, boolean>): Promise<Order>;
  claimInitialFeedbackEmailSent(orderId: string): Promise<boolean>;
  findDeliveredOrdersNeedingFeedbackReminder(olderThan: Date): Promise<Order[]>;
  claimFeedbackReminderSent(orderId: string): Promise<boolean>;
  markOrderPaid(id: string, paymentId: string): Promise<Order>;
  markOrderPaidIdempotent(id: string, paymentId: string): Promise<{ order: Order; transitioned: boolean }>;
  recordOrderPaymentIssueIdempotent(
    id: string,
    issueStatus: 'failed' | 'abandoned',
    paymentId?: string | null
  ): Promise<{ order: Order; transitioned: boolean }>;

  // Token operations
  getUserTokenBalance(userId: string): Promise<number>;
  addTokenTransaction(transaction: InsertTokenTransaction): Promise<TokenTransaction>;
  getTokenTransactionsByUserId(userId: string): Promise<TokenTransaction[]>;

  // Gallery operations
  getAllGalleryItems(): Promise<Gallery[]>;
  getVisibleGalleryItems(): Promise<Gallery[]>;
  createGalleryItem(item: InsertGallery): Promise<Gallery>;

  // Analytics operations
  logVisit(visit: InsertSiteVisit): Promise<void>;
  incrementServiceClick(serviceId: string): Promise<void>;
  getDashboardStats(): Promise<{
    totalLogins: number;
    totalVisitors: number;
    mostClickedServices: Service[];
    recentVisitors: SiteVisit[];
  }>;

  // Feedback operations
  createFeedback(feedback: InsertFeedback): Promise<Feedback>;
  getAllFeedbacks(): Promise<Feedback[]>;
  createContactMessage(message: InsertContactMessage): Promise<ContactMessage>;

  // Wall of Fame operations
  getApprovedWallOfFameEntries(): Promise<WallOfFameEntry[]>;
  getAllWallOfFameEntries(): Promise<WallOfFameEntry[]>;
  createWallOfFameEntry(entry: InsertWallOfFameEntry): Promise<WallOfFameEntry>;
  moderateWallOfFameEntry(id: string, decision: "approved" | "rejected"): Promise<WallOfFameEntry | undefined>;

  // Site Draft operations (B9)
  countRecentSiteDraftsByIp(ipHash: string, since: Date): Promise<number>;
  createSiteDraft(entry: InsertSiteDraftRecord): Promise<SiteDraft>;
  getActiveSiteDraftById(id: string): Promise<SiteDraft | undefined>;
  attachSiteDraftLead(
    id: string,
    lead: { leadName: string; leadEmail: string; leadPhone?: string | null; updatedSpec?: SiteDraftSpec }
  ): Promise<SiteDraft | undefined>;
  purgeExpiredSiteDrafts(): Promise<number>;

  // Funnel tracking (anonymous counters + segmented cohorts)
  recordFunnelEvent(entry: InsertFunnelEventRecord): Promise<void>;
  getFunnelAnalyticsSummary(): Promise<FunnelAnalyticsSummary>;

  // Bruno weekly questions + consented visitor signals (Run 15)
  recordBrunoQuestion(week: string, text: string): Promise<void>;
  upsertVisitorSignal(input: UpsertVisitorSignalInput): Promise<VisitorSignal>;
  getVisitorSignalBySessionHash(sessionHash: string): Promise<VisitorSignal | undefined>;
  getWeeklyDigestMetrics(now?: Date): Promise<WeeklyDigestMetrics>;

  // Real PageSpeed Insights cache (24h TTL, RLS enabled)
  getSpeedTestCache(normalizedUrl: string, now?: Date): Promise<SpeedTestResult | undefined>;
  setSpeedTestCache(normalizedUrl: string, result: SpeedTestResult, expiresAt: Date): Promise<void>;

  // Availability queue counts (paid orders currently in progress, zero PII)
  getActivePaidOrderCounts(): Promise<{ activeShortOrders: number; activeBuildOrders: number }>;

  // Lead follow-up emails (consent-only, max 3 per email ever, one-click unsubscribe)
  listEligibleFollowupLeads(): Promise<EligibleFollowupLead[]>;
  isEmailUnsubscribed(email: string): Promise<boolean>;
  hasOrderForEmail(email: string): Promise<boolean>;
  countFollowupEmailsForEmail(email: string): Promise<number>;
  claimLeadFollowupEmail(input: {
    leadSource: "demo_request" | "site_draft";
    leadId: string;
    leadEmail: string;
    step: string;
    unsubscribeToken: string;
  }): Promise<boolean>;
  markLeadFollowupEmailStatus(
    leadSource: "demo_request" | "site_draft",
    leadId: string,
    step: string,
    status: "sent" | "failed"
  ): Promise<void>;
  unsubscribeByToken(token: string): Promise<{ ok: boolean; email?: string }>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    if (!db) throw new Error('Database not configured');
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const normalized = email.trim().toLowerCase();
    const [user] = await db.select().from(users).where(sql`lower(${users.email}) = ${normalized}`);
    return user;
  }

  async createUser(userData: any): Promise<User> {
    const [user] = await db.insert(users).values(userData).returning();
    return user;
  }

  async getUserByGoogleId(googleId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.googleId, googleId));
    return user;
  }

  async getUserByGithubId(githubId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.githubId, githubId));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const normalizedEmail = userData.email ? userData.email.trim().toLowerCase() : userData.email;
    const [user] = await db
      .insert(users)
      .values({
        ...userData,
        email: normalizedEmail,
        // Use passed values, only default to 0/false if not provided
        tokenBalance: userData.tokenBalance ?? 0,
        hasGoldenTicket: userData.hasGoldenTicket ?? false,
        hasWelcomeBonus: userData.hasWelcomeBonus ?? false,
      })
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          email: normalizedEmail,
          // Only update these if they are explicitly provided in userData (not undefined)
          tokenBalance: userData.tokenBalance !== undefined ? userData.tokenBalance : sql`token_balance`,
          hasGoldenTicket: userData.hasGoldenTicket !== undefined ? userData.hasGoldenTicket : sql`has_golden_ticket`,
          hasWelcomeBonus: userData.hasWelcomeBonus !== undefined ? userData.hasWelcomeBonus : sql`has_welcome_bonus`,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async updateUser(id: string, data: Partial<User>): Promise<User> {
    const [updatedUser] = await db
      .update(users)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return updatedUser;
  }

  async deleteUser(id: string): Promise<void> {
    // Delete all related data first (cascade delete)
    await db.delete(tokenTransactions).where(eq(tokenTransactions.userId, id));
    await db.delete(orders).where(eq(orders.userId, id));
    await db.delete(users).where(eq(users.id, id));
  }

  async getUserByVerificationToken(token: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.verificationToken, token));
    return user;
  }

  async verifyUserEmail(userId: string): Promise<void> {
    await db.update(users)
      .set({
        isEmailVerified: true,
        verificationToken: null,
        updatedAt: new Date()
      })
      .where(eq(users.id, userId));
  }

  async submitOnboarding(userId: string, data: any): Promise<User> {
    const [updatedUser] = await db
      .update(users)
      .set({
        ...data,
        isOnboardingCompleted: true,
        updatedAt: new Date()
      })
      .where(eq(users.id, userId))
      .returning();
    return updatedUser;
  }

  // Password reset operations
  async setResetToken(userId: string, token: string, expiry: Date): Promise<void> {
    await db
      .update(users)
      .set({ resetToken: token, resetTokenExpiry: expiry })
      .where(eq(users.id, userId));
  }

  async getUserByResetToken(token: string): Promise<User | undefined> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.resetToken, token));
    return user;
  }

  async updateUserPassword(userId: string, passwordHash: string): Promise<void> {
    await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, userId));
  }

  async clearResetToken(userId: string): Promise<void> {
    await db
      .update(users)
      .set({ resetToken: null, resetTokenExpiry: null })
      .where(eq(users.id, userId));
  }

  // Service operations
  async getAllServices(): Promise<Service[]> {
    return await db.select().from(services);
  }

  async getServiceById(id: string): Promise<Service | undefined> {
    const [service] = await db.select().from(services).where(eq(services.id, id));
    return service;
  }

  async createService(service: InsertService): Promise<Service> {
    const [newService] = await db.insert(services).values(service).returning();
    return newService;
  }

  async optimizeServicePrices(): Promise<string> {
    // 1. Get all services
    const allServices = await this.getAllServices();
    let updatedCount = 0;

    for (const service of allServices) {
      let price = service.price;
      let newPrice = price;

      // Strategy: Round to nearest 99 or 49
      // If price is 100 -> 99
      // If price is 300 -> 299
      // If price is 500 -> 499
      // If price is 1000 -> 999

      // Algorithm:
      // If price ends in 00, subtract 1.
      if (price % 100 === 0 && price > 0) {
        newPrice = price - 1;
      }
      // If price ends in 50, subtract 1 (49)
      else if (price % 50 === 0 && price % 100 !== 0) {
        newPrice = price - 1;
      }

      if (newPrice !== price) {
        await db.update(services).set({ price: newPrice }).where(eq(services.id, service.id));
        updatedCount++;
      }
    }
    return `Optimized ${updatedCount} service prices to Charm Pricing (ends in 9).`;
  }

  // Order operations
  async getAllOrders(): Promise<Order[]> {
    return await db.select().from(orders).orderBy(desc(orders.createdAt));
  }

  async getAllOrdersWithDetails(): Promise<any[]> {
    return await db
      .select({
        id: orders.id,
        userId: orders.userId,
        serviceId: orders.serviceId,
        serviceName: orders.serviceName,
        customerEmail: orders.customerEmail,
        customerName: orders.customerName,
        customerMobile: users.mobileNumber, // Joined field
        requirements: orders.requirements,
        fileUrls: orders.fileUrls,
        status: orders.status,
        paymentStatus: orders.paymentStatus,
        amountPaid: orders.amountPaid,
        createdAt: orders.createdAt,
        updatedAt: orders.updatedAt,
        deliveredAt: orders.deliveredAt,
        deliveryPreference: orders.deliveryPreference,
        deliveryFileUrls: orders.deliveryFileUrls,
        deliveryNotes: orders.deliveryNotes,
        adminChecklist: orders.adminChecklist,
        feedbackEmailSentAt: orders.feedbackEmailSentAt,
        feedbackReminderSentAt: orders.feedbackReminderSentAt,
      })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .orderBy(desc(orders.createdAt));
  }

  async getOrderById(id: string): Promise<Order | undefined> {
    const [order] = await db.select().from(orders).where(eq(orders.id, id));
    return order;
  }

  async getOrdersByUserId(userId: string): Promise<Order[]> {
    return await db
      .select()
      .from(orders)
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.createdAt));
  }

  async createOrder(order: InsertOrder): Promise<Order> {
    const [newOrder] = await db.insert(orders).values(order).returning();
    return newOrder;
  }

  async updateOrderStatus(id: string, status: string, deliveryNotes?: string, deliveryFileUrls?: string[]): Promise<Order> {
    const updateData: any = { status, updatedAt: new Date() };
    if (deliveryNotes !== undefined) {
      updateData.deliveryNotes = deliveryNotes;
    }
    if (deliveryFileUrls && deliveryFileUrls.length > 0) {
      updateData.deliveryFileUrls = deliveryFileUrls;
    }
    if (status === "delivered" || status === "completed") {
      updateData.deliveredAt = new Date();
    }

    const [updatedOrder] = await db
      .update(orders)
      .set(updateData)
      .where(eq(orders.id, id))
      .returning();
    if (!updatedOrder) {
      throw new Error("Order not found");
    }
    return updatedOrder;
  }

  async updateOrderAdminChecklist(id: string, checklist: Record<string, boolean>): Promise<Order> {
    const [updated] = await db
      .update(orders)
      .set({ adminChecklist: checklist, updatedAt: new Date() })
      .where(eq(orders.id, id))
      .returning();
    if (!updated) {
      throw new Error("Order not found");
    }
    return updated;
  }

  async claimInitialFeedbackEmailSent(orderId: string): Promise<boolean> {
    const rows = await db
      .update(orders)
      .set({ feedbackEmailSentAt: new Date() })
      .where(and(eq(orders.id, orderId), isNull(orders.feedbackEmailSentAt)))
      .returning({ id: orders.id });
    return rows.length > 0;
  }

  async findDeliveredOrdersNeedingFeedbackReminder(olderThan: Date): Promise<Order[]> {
    const candidates = await db
      .select()
      .from(orders)
      .where(
        and(
          inArray(orders.status, ["delivered", "completed"]),
          isNotNull(orders.deliveredAt),
          lte(orders.deliveredAt, olderThan),
          isNotNull(orders.feedbackEmailSentAt),
          isNull(orders.feedbackReminderSentAt)
        )
      )
      .orderBy(desc(orders.deliveredAt));

    if (candidates.length === 0) return [];

    const [wallRows, fbRows] = await Promise.all([
      db.select().from(wallOfFameEntries),
      db.select().from(feedbacks),
    ]);

    return candidates.filter((order: Order) => {
      const deliveredTime = order.deliveredAt ? new Date(order.deliveredAt).getTime() : 0;
      const orderName = (order.customerName || "").trim().toLowerCase();

      const hasWallEntry = wallRows.some((w: WallOfFameEntry) => {
        if (w.orderId && w.orderId === order.id) return true;
        if (orderName && (w.name || "").trim().toLowerCase() === orderName) {
          return w.createdAt ? new Date(w.createdAt).getTime() >= deliveredTime : false;
        }
        return false;
      });
      if (hasWallEntry) return false;

      const hasUserFeedback = fbRows.some((f: Feedback) => {
        if (!f.userId || f.userId !== order.userId) return false;
        return f.createdAt ? new Date(f.createdAt).getTime() >= deliveredTime : false;
      });
      return !hasUserFeedback;
    });
  }

  async claimFeedbackReminderSent(orderId: string): Promise<boolean> {
    const rows = await db
      .update(orders)
      .set({ feedbackReminderSentAt: new Date() })
      .where(and(eq(orders.id, orderId), isNull(orders.feedbackReminderSentAt)))
      .returning({ id: orders.id });
    return rows.length > 0;
  }

  async markOrderPaid(id: string, paymentId: string): Promise<Order> {
    const result = await this.markOrderPaidIdempotent(id, paymentId);
    return result.order;
  }

  async markOrderPaidIdempotent(id: string, paymentId: string): Promise<{ order: Order; transitioned: boolean }> {
    const [updatedOrder] = await db
      .update(orders)
      .set({
        paymentStatus: 'paid',
        paymentId,
        status: sql`CASE WHEN ${orders.status} IN ('pending', 'cancelled', 'failed') THEN 'processing' ELSE ${orders.status} END`,
        updatedAt: new Date(),
      })
      .where(and(eq(orders.id, id), sql`COALESCE(${orders.paymentStatus}, 'pending') <> 'paid'`))
      .returning();

    if (updatedOrder) {
      return { order: updatedOrder, transitioned: true };
    }

    const existing = await this.getOrderById(id);
    if (!existing) {
      throw new Error("Order not found");
    }
    return { order: existing, transitioned: false };
  }

  async recordOrderPaymentIssueIdempotent(
    id: string,
    issueStatus: 'failed' | 'abandoned',
    paymentId?: string | null
  ): Promise<{ order: Order; transitioned: boolean }> {
    const updateValues: Record<string, unknown> = {
      paymentStatus: issueStatus,
      updatedAt: new Date(),
    };
    if (paymentId && paymentId.trim()) {
      updateValues.paymentId = paymentId.trim();
    }

    const [updatedOrder] = await db
      .update(orders)
      .set(updateValues)
      .where(
        and(
          eq(orders.id, id),
          sql`COALESCE(${orders.paymentStatus}, 'pending') NOT IN ('paid', ${issueStatus})`
        )
      )
      .returning();

    if (updatedOrder) {
      return { order: updatedOrder, transitioned: true };
    }

    const existing = await this.getOrderById(id);
    if (!existing) {
      throw new Error("Order not found");
    }
    return { order: existing, transitioned: false };
  }

  async findOrderByRazorpayOrderId(razorpayOrderId: string): Promise<Order | undefined> {
    const cleanRpId = String(razorpayOrderId || '').trim();
    if (!cleanRpId) return undefined;

    const [activity] = await db
      .select()
      .from(orderActivities)
      .where(and(eq(orderActivities.type, 'payment_initiated'), eq(orderActivities.message, cleanRpId)))
      .orderBy(desc(orderActivities.createdAt))
      .limit(1);

    if (!activity?.orderId) return undefined;
    return this.getOrderById(activity.orderId);
  }

  async getRecentOrdersSummary(limit: number = 20): Promise<OrderSummaryItem[]> {
    const safeLimit = Math.min(Math.max(1, Math.floor(limit)), 100);
    return await db
      .select({
        id: orders.id,
        status: orders.status,
        paymentStatus: orders.paymentStatus,
        serviceId: orders.serviceId,
        serviceName: orders.serviceName,
        amountPaid: orders.amountPaid,
        customerName: orders.customerName,
        customerEmail: orders.customerEmail,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .orderBy(desc(orders.createdAt))
      .limit(safeLimit);
  }

  // Token operations
  async getUserTokenBalance(userId: string): Promise<number> {
    const user = await this.getUser(userId);
    return user?.tokenBalance || 0;
  }

  async addTokenTransaction(transaction: InsertTokenTransaction): Promise<TokenTransaction> {
    const [newTransaction] = await db
      .insert(tokenTransactions)
      .values(transaction)
      .returning();

    // Update user's token balance
    const user = await this.getUser(transaction.userId);
    if (user) {
      const newBalance = (user.tokenBalance || 0) + transaction.amount;
      await db
        .update(users)
        .set({ tokenBalance: newBalance })
        .where(eq(users.id, transaction.userId));
    }

    return newTransaction;
  }

  async getTokenTransactionsByUserId(userId: string): Promise<TokenTransaction[]> {
    return await db
      .select()
      .from(tokenTransactions)
      .where(eq(tokenTransactions.userId, userId))
      .orderBy(desc(tokenTransactions.createdAt));
  }

  // Gallery operations
  async getAllGalleryItems(): Promise<Gallery[]> {
    return await db.select().from(gallery).orderBy(desc(gallery.createdAt));
  }

  async getVisibleGalleryItems(): Promise<Gallery[]> {
    return await db
      .select()
      .from(gallery)
      .where(eq(gallery.isVisible, true))
      .orderBy(desc(gallery.createdAt));
  }

  async createGalleryItem(item: InsertGallery): Promise<Gallery> {
    const [newItem] = await db.insert(gallery).values(item).returning();
    return newItem;
  }

  // Analytics operations
  async logVisit(visit: InsertSiteVisit): Promise<void> {
    await db.insert(siteVisits).values(visit);
  }

  async incrementServiceClick(serviceId: string): Promise<void> {
    await db
      .update(services)
      .set({ clickCount: sql`${services.clickCount} + 1` })
      .where(eq(services.id, serviceId));
  }

  async getDashboardStats() {
    // Total users count
    const [userStats] = await db
      .select({ count: sql<number>`count(*)` })
      .from(users);

    // Today's signups (users created today)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [todaySignups] = await db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(gte(users.createdAt, today));

    // Total logins (sum of loginCount from users)
    const [loginStats] = await db
      .select({ total: sql<number>`sum(${users.loginCount})` })
      .from(users);

    // Total visitors (count of siteVisits)
    const [visitorStats] = await db
      .select({ count: sql<number>`count(*)` })
      .from(siteVisits);

    // Most clicked services
    const mostClickedServices = await db
      .select()
      .from(services)
      .orderBy(desc(services.clickCount))
      .limit(5);

    // Recent visitors
    const recentVisitors = await db
      .select()
      .from(siteVisits)
      .orderBy(desc(siteVisits.visitedAt))
      .limit(10);

    // Recent signups (for click-to-view)
    const recentSignups = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        mobileNumber: users.mobileNumber, // Added for Admin CRM
        createdAt: users.createdAt
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(20); // Increased limit as per user request for "list"

    return {
      totalUsers: Number(userStats?.count || 0),
      todaySignups: Number(todaySignups?.count || 0),
      totalLogins: Number(loginStats?.total || 0),
      totalVisitors: Number(visitorStats?.count || 0),
      mostClickedServices,
      recentVisitors,
      recentSignups,
    };
  }

  // Feedback operations
  async createFeedback(feedback: InsertFeedback): Promise<Feedback> {
    const [newFeedback] = await db.insert(feedbacks).values(feedback).returning();
    return newFeedback;
  }

  async getAllFeedbacks(): Promise<Feedback[]> {
    return await db.select().from(feedbacks).orderBy(desc(feedbacks.createdAt));
  }

  async createContactMessage(message: InsertContactMessage): Promise<ContactMessage> {
    const [newMessage] = await db.insert(contactMessages).values(message).returning();
    return newMessage;
  }

  // Order Activity operations
  async createOrderActivity(activity: InsertOrderActivity): Promise<OrderActivity> {
    const [newActivity] = await db.insert(orderActivities).values(activity).returning();
    return newActivity;
  }

  async getOrderActivities(orderId: string): Promise<OrderActivity[]> {
    return await db
      .select()
      .from(orderActivities)
      .where(eq(orderActivities.orderId, orderId))
      .orderBy(desc(orderActivities.createdAt));
  }

  async markActivitiesAsRead(orderId: string): Promise<void> {
    await db
      .update(orderActivities)
      .set({ isRead: true })
      .where(eq(orderActivities.orderId, orderId));
  }

  async getUnreadActivityCount(orderId: string): Promise<number> {
    const [result] = await db
      .select({ count: sql<number>`count(*)` })
      .from(orderActivities)
      .where(eq(orderActivities.orderId, orderId))
      .where(eq(orderActivities.isRead, false));
    return Number(result?.count || 0);
  }

  // Email abuse prevention - track emails that have used welcome bonus
  async isEmailUsed(email: string): Promise<boolean> {
    const { usedEmails } = await import("../shared/schema.js");
    const [result] = await db.select().from(usedEmails).where(eq(usedEmails.email, email.toLowerCase()));
    return !!result;
  }

  async markEmailUsed(email: string, reason: string = 'welcome_bonus'): Promise<void> {
    const { usedEmails } = await import("../shared/schema.js");
    await db.insert(usedEmails).values({
      email: email.toLowerCase(),
      reason
    }).onConflictDoNothing();
  }

  // Token validation methods
  async updateUserLastLogin(userId: string): Promise<void> {
    await db.update(users).set({
      lastLoginAt: new Date(),
    }).where(eq(users.id, userId));
  }

  async checkReferral(userId: string, referralEmail: string): Promise<boolean> {
    // Check token transactions for existing referral
    const [existing] = await db.select()
      .from(tokenTransactions)
      .where(eq(tokenTransactions.userId, userId))
      .where(eq(tokenTransactions.type, 'referral'))
      .where(sql`${tokenTransactions.description} ILIKE ${'%' + referralEmail.toLowerCase() + '%'}`);
    return !!existing;
  }

  async addReferral(userId: string, referralEmail: string): Promise<void> {
    // We just store the referral email in the description - no separate table needed
    // The transaction will be added by the calling code
  }

  async getLastTokenTransactionByType(userId: string, type: string): Promise<TokenTransaction | undefined> {
    const [result] = await db.select()
      .from(tokenTransactions)
      .where(eq(tokenTransactions.userId, userId))
      .where(eq(tokenTransactions.type, type))
      .orderBy(desc(tokenTransactions.createdAt))
      .limit(1);
    return result;
  }

  // Wall of Fame operations (always forces approved=false, status='pending' on creation)
  async getApprovedWallOfFameEntries(): Promise<WallOfFameEntry[]> {
    return await db
      .select()
      .from(wallOfFameEntries)
      .where(and(eq(wallOfFameEntries.approved, true), eq(wallOfFameEntries.status, "approved")))
      .orderBy(desc(wallOfFameEntries.createdAt));
  }

  async getAllWallOfFameEntries(): Promise<WallOfFameEntry[]> {
    return await db
      .select()
      .from(wallOfFameEntries)
      .orderBy(desc(wallOfFameEntries.createdAt));
  }

  async createWallOfFameEntry(entry: InsertWallOfFameEntry): Promise<WallOfFameEntry> {
    const [created] = await db
      .insert(wallOfFameEntries)
      .values({
        name: entry.name.trim(),
        role: entry.role?.trim() ? entry.role.trim() : null,
        business: entry.business.trim(),
        city: entry.city.trim(),
        rating: entry.rating,
        shortText: entry.shortText.trim(),
        orderId: entry.orderId?.trim() ? entry.orderId.trim() : null,
        photoFree: true,
        consentPublic: true,
        approved: false,
        status: "pending",
      })
      .returning();
    return created;
  }

  async moderateWallOfFameEntry(
    id: string,
    decision: "approved" | "rejected"
  ): Promise<WallOfFameEntry | undefined> {
    const [updated] = await db
      .update(wallOfFameEntries)
      .set({
        approved: decision === "approved",
        status: decision,
      })
      .where(eq(wallOfFameEntries.id, id))
      .returning();
    return updated;
  }

  // Site Draft operations (B9 - expires after 14 days, read strictly by id)
  async countRecentSiteDraftsByIp(ipHash: string, since: Date): Promise<number> {
    const [res] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(siteDrafts)
      .where(and(eq(siteDrafts.ipHash, ipHash), gte(siteDrafts.createdAt, since)));
    return Number(res?.count || 0);
  }

  async createSiteDraft(entry: InsertSiteDraftRecord): Promise<SiteDraft> {
    const [created] = await db
      .insert(siteDrafts)
      .values({
        id: entry.id,
        specJson: entry.specJson,
        prompt: entry.prompt,
        city: entry.city ?? null,
        ipHash: entry.ipHash ?? null,
        consent: false,
        status: "draft",
        expiresAt: entry.expiresAt,
      })
      .returning();
    return created;
  }

  async getActiveSiteDraftById(id: string): Promise<SiteDraft | undefined> {
    const now = new Date();
    const [row] = await db
      .select()
      .from(siteDrafts)
      .where(and(eq(siteDrafts.id, id), gt(siteDrafts.expiresAt, now)));
    return row;
  }

  async attachSiteDraftLead(
    id: string,
    lead: { leadName: string; leadEmail: string; leadPhone?: string | null; updatedSpec?: SiteDraftSpec }
  ): Promise<SiteDraft | undefined> {
    const now = new Date();
    const updateValues: Record<string, unknown> = {
      leadName: lead.leadName.trim(),
      leadEmail: lead.leadEmail.trim().toLowerCase(),
      leadPhone: lead.leadPhone?.trim() ? lead.leadPhone.trim() : null,
      consent: true,
      status: "lead_submitted",
    };
    if (lead.updatedSpec) {
      updateValues.specJson = lead.updatedSpec;
    }
    const [updated] = await db
      .update(siteDrafts)
      .set(updateValues)
      .where(and(eq(siteDrafts.id, id), gt(siteDrafts.expiresAt, now)))
      .returning();
    return updated;
  }

  async purgeExpiredSiteDrafts(): Promise<number> {
    const now = new Date();
    const deleted = await db
      .delete(siteDrafts)
      .where(lt(siteDrafts.expiresAt, now))
      .returning({ id: siteDrafts.id });
    return deleted.length;
  }

  async recordFunnelEvent(entry: InsertFunnelEventRecord): Promise<void> {
    if (!db) return;
    await db.insert(funnelEvents).values({
      eventName: entry.eventName,
      page: entry.page || "/",
      refId: entry.refId ?? null,
      track: entry.track ?? null,
      ageBand: entry.ageBand ?? null,
      workStyle: entry.workStyle ?? null,
    });
  }

  async getFunnelAnalyticsSummary(): Promise<FunnelAnalyticsSummary> {
    if (!db) {
      return summarizeSegmentedFunnelFromData([], []);
    }
    const [eventsRows, signalRows] = await Promise.all([
      db
        .select({
          eventName: funnelEvents.eventName,
          track: funnelEvents.track,
          ageBand: funnelEvents.ageBand,
        })
        .from(funnelEvents),
      db
        .select({
          track: visitorSignals.track,
          ageBand: visitorSignals.ageBand,
        })
        .from(visitorSignals),
    ]);
    return summarizeSegmentedFunnelFromData(eventsRows, signalRows);
  }

  async recordBrunoQuestion(week: string, text: string): Promise<void> {
    if (!db) return;
    await db
      .insert(brunoQuestions)
      .values({ week, text, count: 1 })
      .onConflictDoUpdate({
        target: [brunoQuestions.week, brunoQuestions.text],
        set: { count: sql`${brunoQuestions.count} + 1` },
      });
  }

  async upsertVisitorSignal(input: UpsertVisitorSignalInput): Promise<VisitorSignal> {
    if (!db) throw new Error("Database not configured");
    const [existing] = await db
      .select()
      .from(visitorSignals)
      .where(eq(visitorSignals.sessionHash, input.sessionHash));

    if (existing) {
      const [updated] = await db
        .update(visitorSignals)
        .set({
          ageBand: input.ageBand !== undefined ? input.ageBand : existing.ageBand,
          businessType: input.businessType !== undefined ? input.businessType : existing.businessType,
          website: input.website !== undefined ? input.website : existing.website,
          city: input.city !== undefined ? input.city : existing.city,
          workStyle: input.workStyle !== undefined ? input.workStyle : existing.workStyle,
          track: input.track || existing.track,
          needsTags:
            input.consentAt && Array.isArray(input.needsTags)
              ? Array.from(new Set([...(existing.needsTags || []), ...input.needsTags])).slice(0, 12)
              : existing.needsTags,
          consentAt: existing.consentAt || input.consentAt || null,
        })
        .where(eq(visitorSignals.id, existing.id))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(visitorSignals)
      .values({
        sessionHash: input.sessionHash,
        ageBand: input.ageBand ?? null,
        businessType: input.businessType ?? null,
        website: input.website ?? null,
        city: input.city ?? null,
        workStyle: input.workStyle ?? null,
        track: input.track || "fast_visual",
        needsTags: input.consentAt && Array.isArray(input.needsTags) ? input.needsTags.slice(0, 12) : [],
        consentAt: input.consentAt ?? null,
      })
      .returning();
    return created;
  }

  async getVisitorSignalBySessionHash(sessionHash: string): Promise<VisitorSignal | undefined> {
    if (!db) return undefined;
    const [row] = await db
      .select()
      .from(visitorSignals)
      .where(eq(visitorSignals.sessionHash, sessionHash));
    return row;
  }

  async getWeeklyDigestMetrics(now: Date = new Date()): Promise<WeeklyDigestMetrics> {
    const end = now;
    const startCurrent = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
    const startPrev = new Date(end.getTime() - 14 * 24 * 60 * 60 * 1000);
    const weekKey = getIstWeekKey(new Date(end.getTime() - 24 * 60 * 60 * 1000));

    if (!pool) {
      return {
        weekKey,
        periodStartIso: startCurrent.toISOString(),
        periodEndIso: end.toISOString(),
        consentedVisitors: computeWoWComparison(0, 0),
        topPages: [],
        brunoChats: { ...computeWoWComparison(0, 0), questionAsks: 0 },
        leads: { ...computeWoWComparison(0, 0), bySource: [], byTrack: [] },
        buildMySiteStarts: { ...computeWoWComparison(0, 0), completed: 0 },
        orders: { ...computeWoWComparison(0, 0), paidCount: 0, revenueInr: 0 },
        topBrunoQuestions: [],
      };
    }

    const safeCount = async (queryText: string, params: unknown[]): Promise<number> => {
      try {
        const res = await pool.query(queryText, params);
        return Number(res.rows?.[0]?.c || 0);
      } catch {
        return 0;
      }
    };

    const [visCurr, visPrev] = await Promise.all([
      safeCount(`SELECT count(*)::int AS c FROM site_visits WHERE visited_at >= $1 AND visited_at <= $2`, [
        startCurrent,
        end,
      ]),
      safeCount(`SELECT count(*)::int AS c FROM site_visits WHERE visited_at >= $1 AND visited_at < $2`, [
        startPrev,
        startCurrent,
      ]),
    ]);

    const topPagesRes = await pool
      .query(
        `SELECT coalesce(path, '/') AS path, count(*)::int AS c
         FROM site_visits
         WHERE visited_at >= $1 AND visited_at <= $2
         GROUP BY 1
         ORDER BY c DESC
         LIMIT 10`,
        [startCurrent, end]
      )
      .catch(() => ({ rows: [] }));

    const [brunoCurr, brunoPrev, brunoQuestionsCurrRes] = await Promise.all([
      safeCount(
        `SELECT count(*)::int AS c FROM funnel_events WHERE event_name = 'bruno_opened' AND created_at >= $1 AND created_at <= $2`,
        [startCurrent, end]
      ),
      safeCount(
        `SELECT count(*)::int AS c FROM funnel_events WHERE event_name = 'bruno_opened' AND created_at >= $1 AND created_at < $2`,
        [startPrev, startCurrent]
      ),
      pool
        .query(
          `SELECT text, count::int AS count
           FROM bruno_questions
           WHERE week = $1
           ORDER BY count DESC, created_at DESC
           LIMIT 10`,
          [weekKey]
        )
        .catch(() => ({ rows: [] })),
    ]);

    const questionAsks = await safeCount(
      `SELECT coalesce(sum(count), 0)::int AS c FROM bruno_questions WHERE week = $1`,
      [weekKey]
    );

    const [draftStartCurr, draftStartPrev, draftCompletedCurr] = await Promise.all([
      safeCount(
        `SELECT count(*)::int AS c FROM funnel_events WHERE event_name = 'draft_started' AND created_at >= $1 AND created_at <= $2`,
        [startCurrent, end]
      ),
      safeCount(
        `SELECT count(*)::int AS c FROM funnel_events WHERE event_name = 'draft_started' AND created_at >= $1 AND created_at < $2`,
        [startPrev, startCurrent]
      ),
      safeCount(
        `SELECT count(*)::int AS c FROM funnel_events WHERE event_name = 'draft_completed' AND created_at >= $1 AND created_at <= $2`,
        [startCurrent, end]
      ),
    ]);

    const [ordersCurrRow, ordersPrevCount] = await Promise.all([
      pool
        .query(
          `SELECT count(*)::int AS c,
                  count(*) FILTER (WHERE payment_status = 'paid')::int AS paid_c,
                  coalesce(sum(CASE WHEN payment_status = 'paid' THEN amount_paid ELSE 0 END), 0)::int AS rev
           FROM orders
           WHERE created_at >= $1 AND created_at <= $2`,
          [startCurrent, end]
        )
        .then((r: { rows?: any[] }) => r.rows?.[0] || { c: 0, paid_c: 0, rev: 0 })
        .catch(() => ({ c: 0, paid_c: 0, rev: 0 })),
      safeCount(`SELECT count(*)::int AS c FROM orders WHERE created_at >= $1 AND created_at < $2`, [
        startPrev,
        startCurrent,
      ]),
    ]);

    // Leads by source (demo_requests, book_call_requests, site_drafts, contact_messages)
    const demoSourcesRes = await pool
      .query(
        `SELECT coalesce(nullif(trim(utm_source), ''), 'free_demo') AS source, count(*)::int AS c
         FROM demo_requests
         WHERE created_at >= $1 AND created_at <= $2
         GROUP BY 1
         ORDER BY c DESC`,
        [startCurrent, end]
      )
      .catch(() => ({ rows: [] }));

    const [bookCurr, bookPrev, contactCurr, contactPrev, draftLeadCurr, draftLeadPrev, demoPrevTotal] =
      await Promise.all([
        safeCount(
          `SELECT count(*)::int AS c FROM book_call_requests WHERE created_at >= $1 AND created_at <= $2`,
          [startCurrent, end]
        ),
        safeCount(
          `SELECT count(*)::int AS c FROM book_call_requests WHERE created_at >= $1 AND created_at < $2`,
          [startPrev, startCurrent]
        ),
        safeCount(
          `SELECT count(*)::int AS c FROM contact_messages WHERE created_at >= $1 AND created_at <= $2`,
          [startCurrent, end]
        ),
        safeCount(
          `SELECT count(*)::int AS c FROM contact_messages WHERE created_at >= $1 AND created_at < $2`,
          [startPrev, startCurrent]
        ),
        safeCount(
          `SELECT count(*)::int AS c FROM site_drafts WHERE consent = true AND created_at >= $1 AND created_at <= $2`,
          [startCurrent, end]
        ),
        safeCount(
          `SELECT count(*)::int AS c FROM site_drafts WHERE consent = true AND created_at >= $1 AND created_at < $2`,
          [startPrev, startCurrent]
        ),
        safeCount(
          `SELECT count(*)::int AS c FROM demo_requests WHERE created_at >= $1 AND created_at < $2`,
          [startPrev, startCurrent]
        ),
      ]);

    const bySourceMap = new Map<string, number>();
    let demoCurrTotal = 0;
    for (const row of demoSourcesRes.rows as Array<{ source: string; c: number }>) {
      const c = Number(row.c || 0);
      demoCurrTotal += c;
      bySourceMap.set(row.source, (bySourceMap.get(row.source) || 0) + c);
    }
    if (bookCurr > 0) bySourceMap.set("book_call", bookCurr);
    if (draftLeadCurr > 0) bySourceMap.set("build_my_site", draftLeadCurr);
    if (contactCurr > 0) bySourceMap.set("contact_or_partners", contactCurr);

    const leadsCurr = demoCurrTotal + bookCurr + draftLeadCurr + contactCurr;
    const leadsPrev = demoPrevTotal + bookPrev + draftLeadPrev + contactPrev;

    const trackCountsRes = await pool
      .query(
        `SELECT coalesce(track, 'unknown') AS track, count(*)::int AS c
         FROM visitor_signals
         WHERE created_at >= $1 AND created_at <= $2
         GROUP BY 1
         ORDER BY c DESC`,
        [startCurrent, end]
      )
      .catch(() => ({ rows: [] }));

    return {
      weekKey,
      periodStartIso: startCurrent.toISOString(),
      periodEndIso: end.toISOString(),
      consentedVisitors: computeWoWComparison(visCurr, visPrev),
      topPages: (topPagesRes.rows as Array<{ path: string; c: number }>).map((r) => ({
        path: String(r.path || "/"),
        count: Number(r.c || 0),
      })),
      brunoChats: { ...computeWoWComparison(brunoCurr, brunoPrev), questionAsks },
      leads: {
        ...computeWoWComparison(leadsCurr, leadsPrev),
        bySource: Array.from(bySourceMap.entries()).map(([source, count]) => ({ source, count })),
        byTrack: (trackCountsRes.rows as Array<{ track: string; c: number }>).map((r) => ({
          track: String(r.track || "unknown"),
          count: Number(r.c || 0),
        })),
      },
      buildMySiteStarts: {
        ...computeWoWComparison(draftStartCurr, draftStartPrev),
        completed: draftCompletedCurr,
      },
      orders: {
        ...computeWoWComparison(Number(ordersCurrRow.c || 0), ordersPrevCount),
        paidCount: Number(ordersCurrRow.paid_c || 0),
        revenueInr: Number(ordersCurrRow.rev || 0),
      },
      topBrunoQuestions: (brunoQuestionsCurrRes.rows as Array<{ text: string; count: number }>).map(
        (r) => ({
          text: String(r.text || ""),
          count: Number(r.count || 0),
        })
      ),
    };
  }

  async getSpeedTestCache(normalizedUrl: string, now: Date = new Date()): Promise<SpeedTestResult | undefined> {
    if (!db) return undefined;
    const [row] = await db
      .select({ resultJson: speedTestCache.resultJson })
      .from(speedTestCache)
      .where(and(eq(speedTestCache.url, normalizedUrl), gt(speedTestCache.expiresAt, now)));
    return row?.resultJson;
  }

  async setSpeedTestCache(normalizedUrl: string, result: SpeedTestResult, expiresAt: Date): Promise<void> {
    if (!db) return;
    const fetchedAt = new Date();
    await db
      .insert(speedTestCache)
      .values({
        url: normalizedUrl,
        resultJson: result,
        fetchedAt,
        expiresAt,
      })
      .onConflictDoUpdate({
        target: speedTestCache.url,
        set: {
          resultJson: result,
          fetchedAt,
          expiresAt,
        },
      });
  }

  async getActivePaidOrderCounts(): Promise<{ activeShortOrders: number; activeBuildOrders: number }> {
    if (!db) return { activeShortOrders: 0, activeBuildOrders: 0 };
    const rows = await db
      .select({
        serviceId: orders.serviceId,
        serviceName: orders.serviceName,
        status: orders.status,
        paymentStatus: orders.paymentStatus,
      })
      .from(orders)
      .where(sql`lower(coalesce(${orders.paymentStatus}, '')) = 'paid'`);

    let activeShortOrders = 0;
    let activeBuildOrders = 0;
    for (const row of rows) {
      if (!isPaidOrderInProgress({ paymentStatus: row.paymentStatus, status: row.status })) {
        continue;
      }
      const bucket = classifyOrderWorkBucket(row.serviceId, row.serviceName);
      if (bucket === "build") activeBuildOrders += 1;
      else activeShortOrders += 1;
    }
    return { activeShortOrders, activeBuildOrders };
  }

  async isEmailUnsubscribed(email: string): Promise<boolean> {
    if (!db) return false;
    const clean = email.trim().toLowerCase();
    if (!clean) return false;
    const [row] = await db
      .select({ email: emailUnsubscribes.email })
      .from(emailUnsubscribes)
      .where(eq(emailUnsubscribes.email, clean));
    return Boolean(row);
  }

  async hasOrderForEmail(email: string): Promise<boolean> {
    if (!db) return false;
    const clean = email.trim().toLowerCase();
    if (!clean) return false;
    const [row] = await db
      .select({ id: orders.id })
      .from(orders)
      .where(sql`lower(${orders.customerEmail}) = ${clean}`)
      .limit(1);
    return Boolean(row);
  }

  async countFollowupEmailsForEmail(email: string): Promise<number> {
    if (!db) return 0;
    const clean = email.trim().toLowerCase();
    if (!clean) return 0;
    const [res] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(leadFollowupEmails)
      .where(
        and(
          eq(leadFollowupEmails.leadEmail, clean),
          inArray(leadFollowupEmails.status, ["claimed", "sent"])
        )
      );
    return Number(res?.count || 0);
  }

  async listEligibleFollowupLeads(): Promise<EligibleFollowupLead[]> {
    if (!db || !pool) return [];
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const [demoRows, draftRows, sentRows, unsubRows, orderRows] = await Promise.all([
      pool
        .query(
          `SELECT id::text AS id, name, business_name, email, created_at
           FROM demo_requests
           WHERE consent = true
             AND email_followup_consent = true
             AND email IS NOT NULL
             AND trim(email) <> ''`
        )
        .then((r: { rows?: any[] }) => r.rows || [])
        .catch(() => []),
      db
        .select({
          id: siteDrafts.id,
          leadName: siteDrafts.leadName,
          leadEmail: siteDrafts.leadEmail,
          prompt: siteDrafts.prompt,
          createdAt: siteDrafts.createdAt,
        })
        .from(siteDrafts)
        .where(and(eq(siteDrafts.consent, true), isNotNull(siteDrafts.leadEmail)))
        .catch(() => []),
      db
        .select({
          leadSource: leadFollowupEmails.leadSource,
          leadId: leadFollowupEmails.leadId,
          leadEmail: leadFollowupEmails.leadEmail,
          step: leadFollowupEmails.step,
          status: leadFollowupEmails.status,
        })
        .from(leadFollowupEmails)
        .where(inArray(leadFollowupEmails.status, ["claimed", "sent"]))
        .catch(() => []),
      db
        .select({ email: emailUnsubscribes.email })
        .from(emailUnsubscribes)
        .catch(() => []),
      db
        .select({ email: orders.customerEmail })
        .from(orders)
        .catch(() => []),
    ]);

    const unsubSet = new Set(unsubRows.map((u: { email: string }) => u.email.trim().toLowerCase()));
    const orderedSet = new Set(orderRows.map((o: { email: string }) => (o.email || "").trim().toLowerCase()));

    const stepsByLead = new Map<string, string[]>();
    const countByEmail = new Map<string, number>();
    for (const s of sentRows) {
      const k = `${s.leadSource}::${s.leadId}`;
      const list = stepsByLead.get(k) || [];
      list.push(s.step);
      stepsByLead.set(k, list);
      const em = (s.leadEmail || "").trim().toLowerCase();
      if (em) countByEmail.set(em, (countByEmail.get(em) || 0) + 1);
    }

    const results: EligibleFollowupLead[] = [];
    for (const d of demoRows) {
      const email = String(d.email || "").trim().toLowerCase();
      if (!EMAIL_RE.test(email) || unsubSet.has(email) || orderedSet.has(email)) continue;
      results.push({
        leadSource: "demo_request",
        leadId: String(d.id),
        leadName: String(d.name || "there").trim(),
        leadEmail: email,
        businessName: String(d.business_name || "your business").trim(),
        createdAt: d.created_at ? new Date(d.created_at) : new Date(),
        sentSteps: stepsByLead.get(`demo_request::${d.id}`) || [],
        totalSentForEmail: countByEmail.get(email) || 0,
      });
    }

    for (const d of draftRows) {
      const email = String(d.leadEmail || "").trim().toLowerCase();
      if (!EMAIL_RE.test(email) || unsubSet.has(email) || orderedSet.has(email)) continue;
      results.push({
        leadSource: "site_draft",
        leadId: String(d.id),
        leadName: String(d.leadName || "there").trim(),
        leadEmail: email,
        businessName: "your website draft",
        createdAt: d.createdAt ? new Date(d.createdAt) : new Date(),
        sentSteps: stepsByLead.get(`site_draft::${d.id}`) || [],
        totalSentForEmail: countByEmail.get(email) || 0,
      });
    }

    return results;
  }

  async claimLeadFollowupEmail(input: {
    leadSource: "demo_request" | "site_draft";
    leadId: string;
    leadEmail: string;
    step: string;
    unsubscribeToken: string;
  }): Promise<boolean> {
    if (!db) return false;
    const cleanEmail = input.leadEmail.trim().toLowerCase();
    const existingCount = await this.countFollowupEmailsForEmail(cleanEmail);
    if (existingCount >= 3) return false;

    const inserted = await db
      .insert(leadFollowupEmails)
      .values({
        leadSource: input.leadSource,
        leadId: input.leadId,
        leadEmail: cleanEmail,
        step: input.step,
        status: "claimed",
        unsubscribeToken: input.unsubscribeToken,
      })
      .onConflictDoNothing()
      .returning({ id: leadFollowupEmails.id });

    return inserted.length > 0;
  }

  async markLeadFollowupEmailStatus(
    leadSource: "demo_request" | "site_draft",
    leadId: string,
    step: string,
    status: "sent" | "failed"
  ): Promise<void> {
    if (!db) return;
    await db
      .update(leadFollowupEmails)
      .set({
        status,
        sentAt: status === "sent" ? new Date() : null,
      })
      .where(
        and(
          eq(leadFollowupEmails.leadSource, leadSource),
          eq(leadFollowupEmails.leadId, leadId),
          eq(leadFollowupEmails.step, step)
        )
      );
  }

  async unsubscribeByToken(token: string): Promise<{ ok: boolean; email?: string }> {
    if (!db) return { ok: false };
    const cleanToken = String(token || "").trim();
    if (cleanToken.length < 16) return { ok: false };

    const [row] = await db
      .select({
        leadEmail: leadFollowupEmails.leadEmail,
        unsubscribeToken: leadFollowupEmails.unsubscribeToken,
      })
      .from(leadFollowupEmails)
      .where(eq(leadFollowupEmails.unsubscribeToken, cleanToken))
      .limit(1);

    if (!row?.leadEmail) {
      const [already] = await db
        .select({ email: emailUnsubscribes.email })
        .from(emailUnsubscribes)
        .where(eq(emailUnsubscribes.token, cleanToken))
        .limit(1);
      if (already?.email) {
        return { ok: true, email: already.email };
      }
      return { ok: false };
    }

    const email = row.leadEmail.trim().toLowerCase();
    await db
      .insert(emailUnsubscribes)
      .values({
        email,
        token: cleanToken,
        source: "lead_followup",
      })
      .onConflictDoNothing();

    return { ok: true, email };
  }
}

import { MemStorage } from "./memStorage.js";

export const storageMode: "postgres" | "memory" = isDatabaseConfigured ? "postgres" : "memory";
console.log(`Storage check: DATABASE_URL is ${isDatabaseConfigured ? "SET" : "NOT SET"} (storage=${storageMode})`);
if (storageMode === "memory") {
  if (process.env.VERCEL_ENV === "production") {
    console.error("CRITICAL: DATABASE_URL missing or placeholder in production; Express routes will return 503.");
  } else {
    console.warn("Warning: DATABASE_URL not configured; using in-memory MemStorage fallback in non-production.");
  }
}
export const storage = isDatabaseConfigured ? new DatabaseStorage() : new MemStorage();

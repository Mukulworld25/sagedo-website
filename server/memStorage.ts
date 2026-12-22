import {
    type User,
    type InsertUser,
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
    type Feedback,
    type InsertFeedback,
    type ContactMessage,
    type InsertContactMessage,
    type OrderActivity,
    type InsertOrderActivity,
    type WallOfFameEntry,
    type InsertWallOfFameEntry,
    type SiteDraft,
    type InsertSiteDraftRecord,
} from "../shared/schema.js";
import type {
    FunnelEvent,
    InsertFunnelEventRecord,
    VisitorSignal,
    UpsertVisitorSignalInput,
    BrunoQuestion,
} from "../shared/schema.js";
import type { SiteDraftSpec } from "../shared/site-draft.js";
import type { SpeedTestResult } from "../shared/speed-test.js";
import type {
    EligibleFollowupLead,
    IStorage,
    OrderSummaryItem,
} from "./storage.js";
import {
    classifyOrderWorkBucket,
    isPaidOrderInProgress,
} from "../shared/availability.js";
import {
    type WeeklyDigestMetrics,
    type FunnelAnalyticsSummary,
    computeWoWComparison,
    getIstWeekKey,
    summarizeSegmentedFunnelFromData,
} from "../shared/funnel.js";
import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';

export class MemStorage implements IStorage {
    private users: Map<string, User> = new Map();
    private services: Map<string, Service> = new Map();
    private orders: Map<string, Order> = new Map();
    private tokenTransactions: Map<string, TokenTransaction> = new Map();
    private gallery: Map<string, Gallery> = new Map();
    private siteVisits: SiteVisit[] = [];
    private feedbacks: Feedback[] = [];
    private contactMessages: ContactMessage[] = [];
    private orderActivities: Map<string, OrderActivity[]> = new Map();
    private wallOfFameEntries: WallOfFameEntry[] = [];
    private siteDrafts: Map<string, SiteDraft> = new Map();
    private funnelEventsList: FunnelEvent[] = [];
    private brunoQuestionsMap: Map<string, BrunoQuestion> = new Map();
    private visitorSignalsMap: Map<string, VisitorSignal> = new Map();
    private speedTestCacheMap: Map<string, { result: SpeedTestResult; expiresAt: Date }> = new Map();
    private usedEmails: Set<string> = new Set();
    private demoRequestsList: Array<{
        id: string;
        name: string;
        businessName: string;
        email: string;
        consent: boolean;
        emailFollowupConsent: boolean;
        createdAt: Date;
    }> = [];
    private emailUnsubscribesMap: Map<string, { email: string; token: string; unsubscribedAt: Date }> = new Map();
    private leadFollowupEmailsList: Array<{
        leadSource: "demo_request" | "site_draft";
        leadId: string;
        leadEmail: string;
        step: string;
        status: "claimed" | "sent" | "failed";
        unsubscribeToken: string;
        claimedAt: Date;
        sentAt: Date | null;
    }> = [];

    constructor() {
        this.seedData();
    }

    private seedData() {
        // Admin User
        const adminId = 'admin';
        const hash = bcrypt.hashSync('admin123', 10);
        const admin: User = {
            id: adminId,
            email: 'admin@sagedo.in',
            name: 'Admin User',
            firstName: null,
            lastName: null,
            profileImageUrl: null,
            passwordHash: hash,
            isAdmin: true,
            tokenBalance: 1000,
            hasGoldenTicket: true,
            hasWelcomeBonus: true,
            isEmailVerified: true,
            verificationToken: null,
            resetToken: null,
            resetTokenExpiry: null,
            googleId: null,
            githubId: null,
            isOnboardingCompleted: true,
            isTwoFactorEnabled: false,
            twoFactorSecret: null,
            subscriptionTier: "starter",
            profession: null,
            age: null,
            gender: null,
            aiProficiency: null,
            mobileNumber: null,
            referralSource: null,
            pushToken: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            loginCount: 5,
            lastLoginAt: new Date(),
        };
        this.users.set(adminId, admin);

        // Seed Services (Indian Market Optimized 2025)
        const servicesList = [
            // Business (High Value, Trust)
            { id: '1', name: 'Business Logo & Branding', description: 'Professional Logo, Visiting Cards & Letterhead', fullDescription: 'Complete branding kit for your business.', price: 9999, category: 'Business', imageUrl: 'https://images.unsplash.com/photo-1626785774573-4b799315345d?w=400&h=300&fit=crop', isGoldenEligible: true, freeEligible: false, deliveryTime: '3-4 Days', revisionsIncluded: 3, clickCount: 45 },
            { id: '2', name: 'Business Website (5 Pages)', description: 'Full Website for your Company', fullDescription: 'Get your business online with a professional 5-page website.', price: 14999, category: 'Business', imageUrl: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400&h=300&fit=crop', isGoldenEligible: false, freeEligible: false, deliveryTime: '7 Days', revisionsIncluded: 3, clickCount: 32 },
            { id: '3', name: 'Google & Insta Ads Setup', description: 'Run Ads to get more Customers', fullDescription: 'We set up high-converting ads for you.', price: 7999, category: 'Business', imageUrl: 'https://images.unsplash.com/photo-1557838923-2985c318be48?w=400&h=300&fit=crop', isGoldenEligible: true, freeEligible: false, deliveryTime: '2 Days', revisionsIncluded: 2, clickCount: 28 },

            // Startup Launch (High Impact)
            { id: '13', name: 'Startup Pitch Deck', description: 'Investor-ready 10-slide Pitch Deck', fullDescription: 'Get your startup funded with a stunning pitch deck.', price: 4999, category: 'Startup Launch', imageUrl: 'https://images.unsplash.com/photo-1556761175-5973dc0f32d7?w=400&h=300&fit=crop', isGoldenEligible: true, freeEligible: false, deliveryTime: '3 Days', revisionsIncluded: 2, clickCount: 65 },
            { id: '14', name: 'SaaS Wireframing', description: 'UX/UI Wireframes for your App', fullDescription: 'High-fidelity wireframes for your next big idea.', price: 6999, category: 'Startup Launch', imageUrl: 'https://images.unsplash.com/photo-1581291518633-83b4ebd1d83e?w=400&h=300&fit=crop', isGoldenEligible: true, freeEligible: false, deliveryTime: '4 Days', revisionsIncluded: 2, clickCount: 50 },

            // Scale Business (Growth)
            { id: '21', name: 'SEO Setup & Optimization', description: 'Get Found on Google', fullDescription: 'Comprehensive SEO audit and setup.', price: 3999, category: 'Scale Business', imageUrl: 'https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=400&h=300&fit=crop', isGoldenEligible: true, freeEligible: false, deliveryTime: '3 Days', revisionsIncluded: 2, clickCount: 40 },
            { id: '22', name: 'LinkedIn Personal Branding', description: 'Build Authority on LinkedIn', fullDescription: 'Executive LinkedIn optimization.', price: 1999, category: 'Scale Business', imageUrl: 'https://images.unsplash.com/photo-1611944212129-29977ae1398c?w=400&h=300&fit=crop', isGoldenEligible: true, freeEligible: false, deliveryTime: '2 Days', revisionsIncluded: 2, clickCount: 35 },

            // AI Automation
            { id: '31', name: 'WhatsApp Sales Bot', description: 'Automate Lead Capture & FAQ', fullDescription: 'AI-powered WhatsApp automation.', price: 6999, category: 'AI Automation', imageUrl: 'https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=400&h=300&fit=crop', isGoldenEligible: false, freeEligible: false, deliveryTime: '3 Days', revisionsIncluded: 1, clickCount: 20 },
        ];

        servicesList.forEach(s => {
            this.services.set(s.id, { ...s, whatYouGet: [], process: [] } as any);
        });

        // Seed Orders
        const order1: Order = {
            id: uuidv4(),
            userId: adminId,
            serviceId: '1',
            serviceName: 'Business Logo & Branding',
            customerEmail: 'admin@sagedo.in',
            customerName: 'Admin User',
            requirements: 'Test order',
            fileUrls: [],
            status: 'completed',
            paidWithTokens: false,
            paidWithGolden: false,
            amountPaid: 15000,
            paymentId: 'pay_123',
            paymentStatus: 'captured',
            deliveryPreference: 'platform',
            deliveryNotes: 'Here is your file.',
            deliveryFileUrls: [],
            deliveredAt: new Date(),
            adminChecklist: {},
            feedbackEmailSentAt: null,
            feedbackReminderSentAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        this.orders.set(order1.id, order1);
    }

    // User
    async getUser(id: string): Promise<User | undefined> { return this.users.get(id); }
    async getUserByEmail(email: string): Promise<User | undefined> {
        const normalized = email.trim().toLowerCase();
        return Array.from(this.users.values()).find(u => (u.email || '').toLowerCase() === normalized);
    }
    async createUser(user: any): Promise<User> {
        const newUser = { ...user, id: user.id || uuidv4(), createdAt: new Date() };
        this.users.set(newUser.id, newUser);
        return newUser;
    }
    async upsertUser(user: UpsertUser): Promise<User> {
        const normalizedEmail = user.email ? user.email.trim().toLowerCase() : undefined;
        const existing = Array.from(this.users.values()).find(u =>
            (user.id && u.id === user.id) || (normalizedEmail && (u.email || '').toLowerCase() === normalizedEmail)
        );
        const id = existing ? existing.id : (user.id || uuidv4());
        const newUser = { ...existing, ...user, email: normalizedEmail ?? existing?.email, id } as User;
        this.users.set(id, newUser);
        return newUser;
    }
    async updateUser(id: string, data: Partial<User>): Promise<User> {
        const u = this.users.get(id);
        if (!u) throw new Error('User not found');
        const updated = { ...u, ...data, updatedAt: new Date() };
        this.users.set(id, updated);
        return updated;
    }
    async deleteUser(id: string): Promise<void> { this.users.delete(id); }
    async getUserByVerificationToken(token: string): Promise<User | undefined> { return undefined; }
    async verifyUserEmail(userId: string): Promise<void> {
        const u = this.users.get(userId);
        if (u) { u.isEmailVerified = true; this.users.set(userId, u); }
    }
    async submitOnboarding(userId: string, data: Partial<User>): Promise<User> {
        const u = this.users.get(userId);
        if (!u) throw new Error('User not found');
        const updated = { ...u, ...data, isOnboardingCompleted: true };
        this.users.set(userId, updated);
        return updated;
    }
    async getUserByGoogleId(id: string): Promise<User | undefined> { return undefined; }
    async getUserByGithubId(id: string): Promise<User | undefined> { return undefined; }

    // Services
    async getAllServices(): Promise<Service[]> { return Array.from(this.services.values()); }
    async getServiceById(id: string): Promise<Service | undefined> { return this.services.get(id); }
    async createService(service: InsertService): Promise<Service> {
        const s = { ...service, id: uuidv4() } as Service;
        this.services.set(s.id, s);
        return s;
    }

    // Orders
    async getAllOrders(): Promise<Order[]> { return Array.from(this.orders.values()); }
    async getOrderById(id: string): Promise<Order | undefined> { return this.orders.get(id); }
    async getOrdersByUserId(userId: string): Promise<Order[]> {
        return Array.from(this.orders.values()).filter(o => o.userId === userId);
    }
    async createOrder(order: InsertOrder): Promise<Order> {
        if (!this.users.has(order.userId)) {
            throw new Error('insert or update on table "orders" violates foreign key constraint "orders_user_id_users_id_fk"');
        }
        const newOrder = {
            ...order,
            id: uuidv4(),
            adminChecklist: {},
            feedbackEmailSentAt: null,
            feedbackReminderSentAt: null,
            deliveredAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
        } as Order;
        this.orders.set(newOrder.id, newOrder);
        return newOrder;
    }
    async updateOrderStatus(id: string, status: string, deliveryNotes?: string, deliveryFileUrls?: string[]): Promise<Order> {
        const o = this.orders.get(id);
        if (!o) throw new Error('Order not found');
        o.status = status;
        o.updatedAt = new Date();
        if (deliveryNotes !== undefined) {
            o.deliveryNotes = deliveryNotes;
        }
        if (deliveryFileUrls && deliveryFileUrls.length > 0) {
            o.deliveryFileUrls = deliveryFileUrls;
        }
        if (status === 'delivered' || status === 'completed') {
            o.deliveredAt = new Date();
        }
        this.orders.set(id, o);
        return o;
    }
    async updateOrderAdminChecklist(id: string, checklist: Record<string, boolean>): Promise<Order> {
        const o = this.orders.get(id);
        if (!o) throw new Error('Order not found');
        o.adminChecklist = { ...checklist };
        o.updatedAt = new Date();
        this.orders.set(id, o);
        return o;
    }
    async claimInitialFeedbackEmailSent(orderId: string): Promise<boolean> {
        const o = this.orders.get(orderId);
        if (!o || o.feedbackEmailSentAt) return false;
        o.feedbackEmailSentAt = new Date();
        this.orders.set(orderId, o);
        return true;
    }
    async findDeliveredOrdersNeedingFeedbackReminder(olderThan: Date): Promise<Order[]> {
        const candidates = Array.from(this.orders.values()).filter((o) => {
            const delivered = o.status === 'delivered' || o.status === 'completed';
            if (!delivered || !o.deliveredAt || !o.feedbackEmailSentAt || o.feedbackReminderSentAt) {
                return false;
            }
            return new Date(o.deliveredAt).getTime() <= olderThan.getTime();
        });
        return candidates.filter((order) => {
            const deliveredTime = order.deliveredAt ? new Date(order.deliveredAt).getTime() : 0;
            const orderName = (order.customerName || '').trim().toLowerCase();
            const hasWall = this.wallOfFameEntries.some((w) => {
                if (w.orderId && w.orderId === order.id) return true;
                if (orderName && (w.name || '').trim().toLowerCase() === orderName) {
                    return w.createdAt ? new Date(w.createdAt).getTime() >= deliveredTime : false;
                }
                return false;
            });
            if (hasWall) return false;
            const hasFb = this.feedbacks.some((f) => {
                if (!f.userId || f.userId !== order.userId) return false;
                return f.createdAt ? new Date(f.createdAt).getTime() >= deliveredTime : false;
            });
            return !hasFb;
        });
    }
    async claimFeedbackReminderSent(orderId: string): Promise<boolean> {
        const o = this.orders.get(orderId);
        if (!o || o.feedbackReminderSentAt) return false;
        o.feedbackReminderSentAt = new Date();
        this.orders.set(orderId, o);
        return true;
    }
    async markOrderPaid(id: string, paymentId: string): Promise<Order> {
        const result = await this.markOrderPaidIdempotent(id, paymentId);
        return result.order;
    }

    async markOrderPaidIdempotent(id: string, paymentId: string): Promise<{ order: Order; transitioned: boolean }> {
        const o = this.orders.get(id);
        if (!o) throw new Error('Order not found');
        if (o.paymentStatus === 'paid') {
            return { order: o, transitioned: false };
        }
        const nextStatus = o.status === 'pending' || o.status === 'cancelled' || o.status === 'failed'
            ? 'processing'
            : o.status;
        const updated: Order = {
            ...o,
            paymentStatus: 'paid',
            paymentId,
            status: nextStatus,
            updatedAt: new Date(),
        };
        this.orders.set(id, updated);
        return { order: updated, transitioned: true };
    }

    async recordOrderPaymentIssueIdempotent(
        id: string,
        issueStatus: 'failed' | 'abandoned',
        paymentId?: string | null
    ): Promise<{ order: Order; transitioned: boolean }> {
        const o = this.orders.get(id);
        if (!o) throw new Error('Order not found');
        if (o.paymentStatus === 'paid' || o.paymentStatus === issueStatus) {
            return { order: o, transitioned: false };
        }
        const updated: Order = {
            ...o,
            paymentStatus: issueStatus,
            paymentId: paymentId && paymentId.trim() ? paymentId.trim() : o.paymentId,
            updatedAt: new Date(),
        };
        this.orders.set(id, updated);
        return { order: updated, transitioned: true };
    }

    async findOrderByRazorpayOrderId(razorpayOrderId: string): Promise<Order | undefined> {
        const cleanRpId = String(razorpayOrderId || '').trim();
        if (!cleanRpId) return undefined;
        for (const [orderId, list] of this.orderActivities.entries()) {
            if (list.some((a) => a.type === 'payment_initiated' && a.message === cleanRpId)) {
                return this.orders.get(orderId);
            }
        }
        return undefined;
    }

    async getRecentOrdersSummary(limit: number = 20): Promise<OrderSummaryItem[]> {
        const safeLimit = Math.min(Math.max(1, Math.floor(limit)), 100);
        return Array.from(this.orders.values())
            .sort((a, b) => (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0))
            .slice(0, safeLimit)
            .map((o) => ({
                id: o.id,
                status: o.status,
                paymentStatus: o.paymentStatus,
                serviceId: o.serviceId,
                serviceName: o.serviceName,
                amountPaid: o.amountPaid,
                customerName: o.customerName,
                customerEmail: o.customerEmail,
                createdAt: o.createdAt,
            }));
    }

    // Tokens
    async getUserTokenBalance(userId: string): Promise<number> {
        return this.users.get(userId)?.tokenBalance || 0;
    }
    async addTokenTransaction(transaction: InsertTokenTransaction): Promise<TokenTransaction> {
        const t = { ...transaction, id: uuidv4(), createdAt: new Date() } as TokenTransaction;
        this.tokenTransactions.set(t.id, t);
        return t;
    }
    async getTokenTransactionsByUserId(userId: string): Promise<TokenTransaction[]> {
        return Array.from(this.tokenTransactions.values()).filter(t => t.userId === userId);
    }

    // Password reset (stub)
    async setResetToken(userId: string, token: string, expiry: Date): Promise<void> { }
    async getUserByResetToken(token: string): Promise<User | undefined> { return undefined; }
    async updateUserPassword(userId: string, passwordHash: string): Promise<void> { }
    async clearResetToken(userId: string): Promise<void> { }
    async getDashboardStats() {
        return {
            totalUsers: this.users.size,
            todaySignups: 0,
            totalLogins: 10,
            totalVisitors: 5,
            mostClickedServices: Array.from(this.services.values()).slice(0, 5),
            recentVisitors: [],
            recentSignups: [],
        };
    }

    // Others (stub)
    async getAllGalleryItems(): Promise<Gallery[]> { return []; }
    async getVisibleGalleryItems(): Promise<Gallery[]> { return []; }
    async createGalleryItem(item: InsertGallery): Promise<Gallery> { throw new Error('Not impl'); }
    async logVisit(visit: InsertSiteVisit): Promise<void> {
        this.siteVisits.push({
            id: uuidv4(),
            ipHash: visit.ipHash ?? null,
            userAgent: visit.userAgent ?? null,
            path: visit.path ?? "/",
            visitedAt: new Date(),
        });
    }
    async incrementServiceClick(serviceId: string): Promise<void> { }
    async createFeedback(feedback: InsertFeedback): Promise<Feedback> {
        const record: Feedback = {
            ...feedback,
            id: uuidv4(),
            userId: feedback.userId ?? null,
            rating: feedback.rating ?? null,
            createdAt: new Date(),
        };
        this.feedbacks.push(record);
        return record;
    }
    async getAllFeedbacks(): Promise<Feedback[]> { return [...this.feedbacks]; }
    async createContactMessage(message: InsertContactMessage): Promise<ContactMessage> {
        const record: ContactMessage = {
            ...message,
            id: uuidv4(),
            status: 'new',
            createdAt: new Date(),
        };
        this.contactMessages.push(record);
        return record;
    }

    // Order Activity
    async createOrderActivity(activity: InsertOrderActivity): Promise<OrderActivity> {
        const newActivity = {
            ...activity,
            id: uuidv4(),
            isRead: false,
            createdAt: new Date(),
        } as OrderActivity;
        const orderActivities = this.orderActivities.get(activity.orderId) || [];
        orderActivities.push(newActivity);
        this.orderActivities.set(activity.orderId, orderActivities);
        return newActivity;
    }
    async getOrderActivities(orderId: string): Promise<OrderActivity[]> {
        return [...(this.orderActivities.get(orderId) || [])].sort(
            (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
        );
    }
    async markActivitiesAsRead(orderId: string): Promise<void> {
        const list = this.orderActivities.get(orderId);
        if (!list) return;
        for (const item of list) {
            item.isRead = true;
        }
    }
    async getUnreadActivityCount(orderId: string): Promise<number> {
        return (this.orderActivities.get(orderId) || []).filter((a) => !a.isRead).length;
    }

    // Missing interface methods
    async optimizeServicePrices(): Promise<string> { return 'No optimization available in memory storage'; }
    async getAllOrdersWithDetails(): Promise<any[]> { return Array.from(this.orders.values()); }

    // Abuse
    async isEmailUsed(email: string): Promise<boolean> { return this.usedEmails.has(email); }
    async markEmailUsed(email: string, reason: string): Promise<void> { this.usedEmails.add(email); }

    // User updates
    async updateUserLastLogin(userId: string): Promise<void> { }
    async checkReferral(userId: string, email: string): Promise<boolean> { return false; }
    async addReferral(userId: string, email: string): Promise<void> { }
    async getLastTokenTransactionByType(userId: string, type: string): Promise<TokenTransaction | undefined> { return undefined; }

    async getApprovedWallOfFameEntries(): Promise<WallOfFameEntry[]> {
        return this.wallOfFameEntries
            .filter((entry) => entry.approved === true && entry.status === "approved")
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    }

    async getAllWallOfFameEntries(): Promise<WallOfFameEntry[]> {
        return [...this.wallOfFameEntries].sort(
            (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
        );
    }

    async createWallOfFameEntry(entry: InsertWallOfFameEntry): Promise<WallOfFameEntry> {
        const record: WallOfFameEntry = {
            id: uuidv4(),
            createdAt: new Date(),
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
        };
        this.wallOfFameEntries.push(record);
        return record;
    }

    async moderateWallOfFameEntry(
        id: string,
        decision: "approved" | "rejected"
    ): Promise<WallOfFameEntry | undefined> {
        const entry = this.wallOfFameEntries.find((item) => item.id === id);
        if (!entry) return undefined;
        entry.approved = decision === "approved";
        entry.status = decision;
        return entry;
    }

    /** Test helper to simulate DB approval in unit tests */
    approveWallOfFameEntryForTest(id: string): boolean {
        const entry = this.wallOfFameEntries.find((item) => item.id === id);
        if (!entry) return false;
        entry.approved = true;
        entry.status = "approved";
        return true;
    }

    async countRecentSiteDraftsByIp(ipHash: string, since: Date): Promise<number> {
        let count = 0;
        for (const row of this.siteDrafts.values()) {
            if (row.ipHash === ipHash && row.createdAt >= since) count++;
        }
        return count;
    }

    async createSiteDraft(entry: InsertSiteDraftRecord): Promise<SiteDraft> {
        const record: SiteDraft = {
            id: entry.id,
            specJson: entry.specJson,
            prompt: entry.prompt,
            city: entry.city ?? null,
            ipHash: entry.ipHash ?? null,
            leadName: null,
            leadEmail: null,
            leadPhone: null,
            consent: false,
            status: "draft",
            createdAt: new Date(),
            expiresAt: entry.expiresAt,
        };
        this.siteDrafts.set(record.id, record);
        return record;
    }

    async getActiveSiteDraftById(id: string): Promise<SiteDraft | undefined> {
        const row = this.siteDrafts.get(id);
        if (!row) return undefined;
        if (row.expiresAt <= new Date()) return undefined;
        return row;
    }

    async attachSiteDraftLead(
        id: string,
        lead: { leadName: string; leadEmail: string; leadPhone?: string | null; updatedSpec?: SiteDraftSpec }
    ): Promise<SiteDraft | undefined> {
        const existing = await this.getActiveSiteDraftById(id);
        if (!existing) return undefined;
        const updated: SiteDraft = {
            ...existing,
            leadName: lead.leadName.trim(),
            leadEmail: lead.leadEmail.trim().toLowerCase(),
            leadPhone: lead.leadPhone?.trim() ? lead.leadPhone.trim() : null,
            consent: true,
            status: "lead_submitted",
            specJson: lead.updatedSpec || existing.specJson,
        };
        this.siteDrafts.set(id, updated);
        return updated;
    }

    async purgeExpiredSiteDrafts(): Promise<number> {
        const now = new Date();
        let count = 0;
        for (const [id, row] of this.siteDrafts.entries()) {
            if (row.expiresAt <= now) {
                this.siteDrafts.delete(id);
                count++;
            }
        }
        return count;
    }

    async recordFunnelEvent(entry: InsertFunnelEventRecord): Promise<void> {
        this.funnelEventsList.push({
            id: uuidv4(),
            eventName: entry.eventName,
            page: entry.page || "/",
            refId: entry.refId ?? null,
            track: entry.track ?? null,
            ageBand: entry.ageBand ?? null,
            workStyle: entry.workStyle ?? null,
            createdAt: new Date(),
        });
    }

    async getFunnelAnalyticsSummary(): Promise<FunnelAnalyticsSummary> {
        return summarizeSegmentedFunnelFromData(
            this.funnelEventsList.map((e) => ({
                eventName: e.eventName,
                track: e.track,
                ageBand: e.ageBand,
            })),
            Array.from(this.visitorSignalsMap.values()).map((s) => ({
                track: s.track,
                ageBand: s.ageBand,
            }))
        );
    }

    async recordBrunoQuestion(week: string, text: string): Promise<void> {
        const key = `${week}::${text}`;
        const existing = this.brunoQuestionsMap.get(key);
        if (existing) {
            existing.count += 1;
            return;
        }
        this.brunoQuestionsMap.set(key, {
            id: uuidv4(),
            week,
            text,
            count: 1,
            createdAt: new Date(),
        });
    }

    getBrunoQuestionsForTest(): BrunoQuestion[] {
        return Array.from(this.brunoQuestionsMap.values());
    }

    async upsertVisitorSignal(input: UpsertVisitorSignalInput): Promise<VisitorSignal> {
        const existing = this.visitorSignalsMap.get(input.sessionHash);
        if (existing) {
            const updated: VisitorSignal = {
                ...existing,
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
            };
            this.visitorSignalsMap.set(input.sessionHash, updated);
            return updated;
        }
        const created: VisitorSignal = {
            id: uuidv4(),
            sessionHash: input.sessionHash,
            ageBand: input.ageBand ?? null,
            businessType: input.businessType ?? null,
            website: input.website ?? null,
            city: input.city ?? null,
            workStyle: input.workStyle ?? null,
            track: input.track || "fast_visual",
            needsTags: input.consentAt && Array.isArray(input.needsTags) ? input.needsTags.slice(0, 12) : [],
            consentAt: input.consentAt ?? null,
            createdAt: new Date(),
        };
        this.visitorSignalsMap.set(input.sessionHash, created);
        return created;
    }

    async getVisitorSignalBySessionHash(sessionHash: string): Promise<VisitorSignal | undefined> {
        return this.visitorSignalsMap.get(sessionHash);
    }

    async getWeeklyDigestMetrics(now: Date = new Date()): Promise<WeeklyDigestMetrics> {
        const end = now;
        const startCurrent = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
        const startPrev = new Date(end.getTime() - 14 * 24 * 60 * 60 * 1000);
        const weekKey = getIstWeekKey(new Date(end.getTime() - 24 * 60 * 60 * 1000));

        const inCurrent = (d?: Date | null) => Boolean(d && d >= startCurrent && d <= end);
        const inPrev = (d?: Date | null) => Boolean(d && d >= startPrev && d < startCurrent);

        const visCurr = this.siteVisits.filter((v) => inCurrent(v.visitedAt)).length;
        const visPrev = this.siteVisits.filter((v) => inPrev(v.visitedAt)).length;
        const pageMap = new Map<string, number>();
        for (const v of this.siteVisits) {
            if (inCurrent(v.visitedAt)) {
                const p = v.path || "/";
                pageMap.set(p, (pageMap.get(p) || 0) + 1);
            }
        }

        const brunoCurr = this.funnelEventsList.filter((e) => e.eventName === "bruno_opened" && inCurrent(e.createdAt)).length;
        const brunoPrev = this.funnelEventsList.filter((e) => e.eventName === "bruno_opened" && inPrev(e.createdAt)).length;
        const draftStartCurr = this.funnelEventsList.filter((e) => e.eventName === "draft_started" && inCurrent(e.createdAt)).length;
        const draftStartPrev = this.funnelEventsList.filter((e) => e.eventName === "draft_started" && inPrev(e.createdAt)).length;
        const draftCompleted = this.funnelEventsList.filter((e) => e.eventName === "draft_completed" && inCurrent(e.createdAt)).length;

        const currOrders = Array.from(this.orders.values()).filter((o) => inCurrent(o.createdAt));
        const prevOrders = Array.from(this.orders.values()).filter((o) => inPrev(o.createdAt));
        const paidOrders = currOrders.filter((o) => o.paymentStatus === "paid");

        const currDraftLeads = Array.from(this.siteDrafts.values()).filter((d) => d.consent && inCurrent(d.createdAt)).length;
        const prevDraftLeads = Array.from(this.siteDrafts.values()).filter((d) => d.consent && inPrev(d.createdAt)).length;
        const currContacts = this.contactMessages.filter((c) => inCurrent(c.createdAt)).length;
        const prevContacts = this.contactMessages.filter((c) => inPrev(c.createdAt)).length;

        const trackMap = new Map<string, number>();
        for (const sig of this.visitorSignalsMap.values()) {
            if (inCurrent(sig.createdAt)) {
                trackMap.set(sig.track, (trackMap.get(sig.track) || 0) + 1);
            }
        }

        const questions = Array.from(this.brunoQuestionsMap.values())
            .filter((q) => q.week === weekKey)
            .sort((a, b) => b.count - a.count)
            .slice(0, 10)
            .map((q) => ({ text: q.text, count: q.count }));

        const questionAsks = Array.from(this.brunoQuestionsMap.values())
            .filter((q) => q.week === weekKey)
            .reduce((acc, q) => acc + q.count, 0);

        const bySource: Array<{ source: string; count: number }> = [];
        if (currDraftLeads > 0) bySource.push({ source: "build_my_site", count: currDraftLeads });
        if (currContacts > 0) bySource.push({ source: "contact_or_partners", count: currContacts });

        return {
            weekKey,
            periodStartIso: startCurrent.toISOString(),
            periodEndIso: end.toISOString(),
            consentedVisitors: computeWoWComparison(visCurr, visPrev),
            topPages: Array.from(pageMap.entries())
                .sort((a, b) => b[1] - a[1])
                .slice(0, 10)
                .map(([path, count]) => ({ path, count })),
            brunoChats: { ...computeWoWComparison(brunoCurr, brunoPrev), questionAsks },
            leads: {
                ...computeWoWComparison(currDraftLeads + currContacts, prevDraftLeads + prevContacts),
                bySource,
                byTrack: Array.from(trackMap.entries()).map(([track, count]) => ({ track, count })),
            },
            buildMySiteStarts: { ...computeWoWComparison(draftStartCurr, draftStartPrev), completed: draftCompleted },
            orders: {
                ...computeWoWComparison(currOrders.length, prevOrders.length),
                paidCount: paidOrders.length,
                revenueInr: paidOrders.reduce((s, o) => s + Number(o.amountPaid || 0), 0),
            },
            topBrunoQuestions: questions,
        };
    }

    getFunnelEventsForTest(): FunnelEvent[] {
        return [...this.funnelEventsList];
    }

    async getSpeedTestCache(normalizedUrl: string, now: Date = new Date()): Promise<SpeedTestResult | undefined> {
        const entry = this.speedTestCacheMap.get(normalizedUrl);
        if (!entry) return undefined;
        if (entry.expiresAt <= now) {
            this.speedTestCacheMap.delete(normalizedUrl);
            return undefined;
        }
        return entry.result;
    }

    async setSpeedTestCache(normalizedUrl: string, result: SpeedTestResult, expiresAt: Date): Promise<void> {
        this.speedTestCacheMap.set(normalizedUrl, { result, expiresAt });
    }

    async getActivePaidOrderCounts(): Promise<{ activeShortOrders: number; activeBuildOrders: number }> {
        let activeShortOrders = 0;
        let activeBuildOrders = 0;
        for (const o of this.orders.values()) {
            if (!isPaidOrderInProgress({ paymentStatus: o.paymentStatus, status: o.status })) {
                continue;
            }
            const bucket = classifyOrderWorkBucket(o.serviceId, o.serviceName);
            if (bucket === "build") activeBuildOrders += 1;
            else activeShortOrders += 1;
        }
        return { activeShortOrders, activeBuildOrders };
    }

    /** Test helper to insert consented/unconsented demo leads in unit tests */
    addDemoLeadForTest(lead: {
        id: string;
        name: string;
        businessName: string;
        email: string;
        consent: boolean;
        emailFollowupConsent: boolean;
        createdAt: Date;
    }): void {
        this.demoRequestsList.push(lead);
    }

    /** Test helper to force a site_draft createdAt timestamp in unit tests */
    setSiteDraftCreatedAtForTest(id: string, createdAt: Date): void {
        const row = this.siteDrafts.get(id);
        if (row) {
            this.siteDrafts.set(id, { ...row, createdAt });
        }
    }

    async isEmailUnsubscribed(email: string): Promise<boolean> {
        return this.emailUnsubscribesMap.has(email.trim().toLowerCase());
    }

    async hasOrderForEmail(email: string): Promise<boolean> {
        const clean = email.trim().toLowerCase();
        return Array.from(this.orders.values()).some(
            (o) => (o.customerEmail || "").trim().toLowerCase() === clean
        );
    }

    async countFollowupEmailsForEmail(email: string): Promise<number> {
        const clean = email.trim().toLowerCase();
        return this.leadFollowupEmailsList.filter(
            (r) => r.leadEmail === clean && (r.status === "claimed" || r.status === "sent")
        ).length;
    }

    async listEligibleFollowupLeads(): Promise<EligibleFollowupLead[]> {
        const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const results: EligibleFollowupLead[] = [];

        const getMeta = (source: "demo_request" | "site_draft", id: string, email: string) => ({
            sentSteps: this.leadFollowupEmailsList
                .filter((r) => r.leadSource === source && r.leadId === id && (r.status === "claimed" || r.status === "sent"))
                .map((r) => r.step),
            totalSentForEmail: this.leadFollowupEmailsList.filter(
                (r) => r.leadEmail === email && (r.status === "claimed" || r.status === "sent")
            ).length,
        });

        for (const d of this.demoRequestsList) {
            const email = d.email.trim().toLowerCase();
            if (!d.consent || !d.emailFollowupConsent || !EMAIL_RE.test(email)) continue;
            if (this.emailUnsubscribesMap.has(email)) continue;
            if (await this.hasOrderForEmail(email)) continue;
            const meta = getMeta("demo_request", d.id, email);
            results.push({
                leadSource: "demo_request",
                leadId: d.id,
                leadName: d.name,
                leadEmail: email,
                businessName: d.businessName,
                createdAt: d.createdAt,
                ...meta,
            });
        }

        for (const d of this.siteDrafts.values()) {
            const email = (d.leadEmail || "").trim().toLowerCase();
            if (!d.consent || !EMAIL_RE.test(email)) continue;
            if (this.emailUnsubscribesMap.has(email)) continue;
            if (await this.hasOrderForEmail(email)) continue;
            const meta = getMeta("site_draft", d.id, email);
            results.push({
                leadSource: "site_draft",
                leadId: d.id,
                leadName: d.leadName || "there",
                leadEmail: email,
                businessName: "your website draft",
                createdAt: d.createdAt,
                ...meta,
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
        const cleanEmail = input.leadEmail.trim().toLowerCase();
        const exists = this.leadFollowupEmailsList.some(
            (r) => r.leadSource === input.leadSource && r.leadId === input.leadId && r.step === input.step
        );
        if (exists) return false;
        const count = await this.countFollowupEmailsForEmail(cleanEmail);
        if (count >= 3) return false;

        this.leadFollowupEmailsList.push({
            leadSource: input.leadSource,
            leadId: input.leadId,
            leadEmail: cleanEmail,
            step: input.step,
            status: "claimed",
            unsubscribeToken: input.unsubscribeToken,
            claimedAt: new Date(),
            sentAt: null,
        });
        return true;
    }

    async markLeadFollowupEmailStatus(
        leadSource: "demo_request" | "site_draft",
        leadId: string,
        step: string,
        status: "sent" | "failed"
    ): Promise<void> {
        const row = this.leadFollowupEmailsList.find(
            (r) => r.leadSource === leadSource && r.leadId === leadId && r.step === step
        );
        if (!row) return;
        row.status = status;
        row.sentAt = status === "sent" ? new Date() : null;
    }

    async unsubscribeByToken(token: string): Promise<{ ok: boolean; email?: string }> {
        const cleanToken = String(token || "").trim();
        if (cleanToken.length < 16) return { ok: false };
        const row = this.leadFollowupEmailsList.find((r) => r.unsubscribeToken === cleanToken);
        if (!row) {
            for (const entry of this.emailUnsubscribesMap.values()) {
                if (entry.token === cleanToken) return { ok: true, email: entry.email };
            }
            return { ok: false };
        }
        if (!this.emailUnsubscribesMap.has(row.leadEmail)) {
            this.emailUnsubscribesMap.set(row.leadEmail, {
                email: row.leadEmail,
                token: cleanToken,
                unsubscribedAt: new Date(),
            });
        }
        return { ok: true, email: row.leadEmail };
    }
}

import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";

delete process.env.DATABASE_URL;
delete process.env.VERCEL_ENV;
process.env.SESSION_SECRET = process.env.SESSION_SECRET || "test-secret-delivery-loop";

import { MemStorage } from "./memStorage.js";
import { adminDeliveryDeps, registerRoutes } from "./routes.js";
import { wallOfFameDeps } from "./wall-of-fame.js";
import {
  emailDeps,
  sendOrderFeedbackRequestEmail,
  sendOrderStatusUpdateEmail,
} from "./email.js";
import { runFeedbackReminderCronJob, verifyCronSecret } from "./cron.js";
import { PACKAGE_CHECKLISTS, getPackageChecklist } from "../shared/orderWorkflow.js";

function createHarness() {
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  return app;
}

async function withDeliveryTestServer(
  run: (ctx: {
    baseUrl: string;
    mem: MemStorage;
    sentEmails: any[];
    setShouldFailEmail: (val: boolean) => void;
  }) => Promise<void>
) {
  const mem = new MemStorage();
  const sentEmails: any[] = [];
  let shouldFailEmail = false;

  const origAdminDeps = { ...adminDeliveryDeps };
  const origWofStorage = wallOfFameDeps.storage;
  const origWofTelegram = wallOfFameDeps.sendAdminTelegramAlert;
  const origGetResend = emailDeps.getResendClient;
  const origCronSecret = process.env.CRON_SECRET;
  const origAdminEmail = process.env.ADMIN_EMAIL;

  process.env.CRON_SECRET = "cron-test-secret-123";
  process.env.ADMIN_EMAIL = "owner-test@sagedo.in";

  emailDeps.getResendClient = () =>
    ({
      emails: {
        send: async (payload: any) => {
          if (shouldFailEmail) {
            return { data: null, error: { message: "Resend simulated failure", statusCode: 503 } };
          }
          sentEmails.push(payload);
          return { data: { id: `mail_${sentEmails.length}` }, error: null };
        },
      },
    }) as any;

  adminDeliveryDeps.storage = mem;
  adminDeliveryDeps.sendOrderStatusUpdateEmail = sendOrderStatusUpdateEmail;
  adminDeliveryDeps.sendOrderFeedbackRequestEmail = sendOrderFeedbackRequestEmail;
  wallOfFameDeps.storage = mem;
  wallOfFameDeps.sendAdminTelegramAlert = async () => {};

  const app = createHarness();
  await registerRoutes(app);

  // Register test session injector AFTER setupAuth installs session middleware
  app.post("/__test/login", (req: any, res) => {
    req.session.user = req.body;
    res.json({ ok: true });
  });

  // Also ensure MemStorage users exist for owner & admin & customer
  const customerUser = await mem.upsertUser({
    id: "cust_1",
    email: "cust1@business.in",
    name: "Asha Proprietor",
    isAdmin: false,
  });
  const adminUser = await mem.upsertUser({
    id: "admin_1",
    email: "admin@sagedo.in",
    name: "SAGEDO Admin",
    isAdmin: true,
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    await run({
      baseUrl,
      mem,
      sentEmails,
      setShouldFailEmail: (val) => {
        shouldFailEmail = val;
      },
    });
  } finally {
    Object.assign(adminDeliveryDeps, origAdminDeps);
    wallOfFameDeps.storage = origWofStorage;
    wallOfFameDeps.sendAdminTelegramAlert = origWofTelegram;
    emailDeps.getResendClient = origGetResend;
    process.env.CRON_SECRET = origCronSecret;
    process.env.ADMIN_EMAIL = origAdminEmail;
    void customerUser;
    void adminUser;
    server.close();
  }
}

async function loginSession(baseUrl: string, user: { id: string; email: string; name: string; isAdmin: boolean }) {
  const res = await fetch(`${baseUrl}/__test/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(user),
  });
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [res.headers.get("set-cookie")].filter(Boolean);
  return setCookie.map((c) => String(c).split(";")[0]).join("; ");
}

test("Package checklists stay under 8 items and cover seo_fix, whatsapp_autoreply, full_visibility_fix", () => {
  for (const sku of ["seo_fix", "whatsapp_autoreply", "full_visibility_fix"] as const) {
    const list = PACKAGE_CHECKLISTS[sku];
    assert.ok(Array.isArray(list), `Missing checklist for ${sku}`);
    assert.ok(list.length > 0 && list.length < 8, `${sku} checklist length=${list.length} must be 1..7`);
    assert.equal(getPackageChecklist(sku).length, list.length);
    const stages = new Set(list.map((i) => i.stage));
    assert.ok(stages.has("collect"), `${sku} checklist needs collect item`);
    assert.ok(stages.has("deliver"), `${sku} checklist needs deliver item`);
    assert.ok(stages.has("proof"), `${sku} checklist needs proof item`);
  }
});

test("Admin order, checklist, and Wall of Fame endpoints enforce 401 unauthenticated and 403 non-admin", async () => {
  await withDeliveryTestServer(async ({ baseUrl, mem }) => {
    const order = await mem.createOrder({
      userId: "cust_1",
      serviceId: "seo_fix",
      serviceName: "SEO Fix (audit + fix)",
      customerEmail: "cust1@business.in",
      customerName: "Asha Proprietor",
      requirements: "Website URL: https://ashashop.in",
      status: "pending",
      amountPaid: 499,
      paymentStatus: "paid",
    });

    const wof = await mem.createWallOfFameEntry({
      name: "Asha",
      business: "Asha Shop",
      city: "Mohali",
      rating: 5,
      shortText: "Fast turnaround and very helpful team.",
    });

    const custCookie = await loginSession(baseUrl, {
      id: "cust_1",
      email: "cust1@business.in",
      name: "Asha",
      isAdmin: false,
    });

    const endpoints: Array<{ method: string; path: string; body?: any }> = [
      { method: "GET", path: "/api/admin/orders" },
      { method: "GET", path: `/api/admin/orders/${order.id}` },
      { method: "PATCH", path: `/api/admin/orders/${order.id}`, body: { status: "in_progress" } },
      { method: "PATCH", path: `/api/admin/orders/${order.id}/checklist`, body: { itemId: "seo_collect_site", checked: true } },
      { method: "GET", path: "/api/admin/wall-of-fame" },
      { method: "POST", path: `/api/admin/wall-of-fame/${wof.id}/approve` },
      { method: "POST", path: `/api/admin/wall-of-fame/${wof.id}/reject` },
    ];

    for (const ep of endpoints) {
      const unauth = await fetch(`${baseUrl}${ep.path}`, {
        method: ep.method,
        headers: ep.body ? { "Content-Type": "application/json" } : undefined,
        body: ep.body ? JSON.stringify(ep.body) : undefined,
      });
      assert.equal(unauth.status, 401, `Expected 401 unauth for ${ep.method} ${ep.path}, got ${unauth.status}`);

      const cust = await fetch(`${baseUrl}${ep.path}`, {
        method: ep.method,
        headers: {
          Cookie: custCookie,
          ...(ep.body ? { "Content-Type": "application/json" } : {}),
        },
        body: ep.body ? JSON.stringify(ep.body) : undefined,
      });
      assert.equal(cust.status, 403, `Expected 403 non-admin for ${ep.method} ${ep.path}, got ${cust.status}`);
    }
  });
});

test("Status updates create activities, send plain-English non-duplicate emails, survive email errors, and keep checklists admin-only", async () => {
  await withDeliveryTestServer(async ({ baseUrl, mem, sentEmails, setShouldFailEmail }) => {
    const order = await mem.createOrder({
      userId: "cust_1",
      serviceId: "seo_fix",
      serviceName: "SEO Fix (audit + fix)",
      customerEmail: "realcust@example.in",
      customerName: "TEST Customer",
      requirements: "Website URL: https://example.in",
      status: "pending",
      amountPaid: 499,
      paymentStatus: "paid",
    });

    const adminCookie = await loginSession(baseUrl, {
      id: "admin_1",
      email: "admin@sagedo.in",
      name: "Admin",
      isAdmin: true,
    });
    const custCookie = await loginSession(baseUrl, {
      id: "cust_1",
      email: "realcust@example.in",
      name: "TEST Customer",
      isAdmin: false,
    });

    // 1. Toggle checklist item as admin
    const chkRes = await fetch(`${baseUrl}/api/admin/orders/${order.id}/checklist`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ itemId: "seo_collect_site", checked: true }),
    });
    assert.equal(chkRes.status, 200);
    const chkJson: any = await chkRes.json();
    assert.equal(chkJson.adminChecklist.seo_collect_site, true);

    // 2. Verify customer endpoints never expose adminChecklist
    const custOrderRes = await fetch(`${baseUrl}/api/orders/${order.id}`, {
      headers: { Cookie: custCookie },
    });
    assert.equal(custOrderRes.status, 200);
    const custOrderJson: any = await custOrderRes.json();
    assert.equal("adminChecklist" in custOrderJson, false);
    assert.equal("feedbackEmailSentAt" in custOrderJson, false);

    // 3. Transition pending -> in_progress with note
    const p1 = await fetch(`${baseUrl}/api/admin/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ status: "in_progress", note: "Started fixing meta titles" }),
    });
    assert.equal(p1.status, 200);
    assert.equal(sentEmails.length, 1);
    assert.deepEqual(sentEmails[0].to, ["owner-test@sagedo.in"]);
    assert.ok(sentEmails[0].subject.startsWith("[TEST] "));
    assert.equal(sentEmails[0].replyTo, "hello@sagedo.in");
    assert.ok(sentEmails[0].html.includes("https://sagedo.in/refund-policy"));
    assert.ok(!sentEmails[0].html.includes("\u2014"));

    // 4. Setting same status twice must NOT send duplicate email
    const pDup = await fetch(`${baseUrl}/api/admin/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ status: "in_progress" }),
    });
    assert.equal(pDup.status, 200);
    const pDupJson: any = await pDup.json();
    assert.equal(pDupJson.unchanged, true);
    assert.equal(sentEmails.length, 1);

    // 5. Simulate Resend failure -> status change still succeeds cleanly (200) and logs activity
    setShouldFailEmail(true);
    const pDelivered = await fetch(`${baseUrl}/api/admin/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ status: "delivered", note: "All top pages updated" }),
    });
    assert.equal(pDelivered.status, 200);
    const deliveredOrder: any = await pDelivered.json();
    assert.equal(deliveredOrder.status, "delivered");

    // Verify activities timeline recorded both status changes
    const activities = await mem.getOrderActivities(order.id);
    assert.ok(activities.some((a) => a.title === "Work In Progress"));
    assert.ok(activities.some((a) => a.title === "Order Delivered"));
  });
});

test("Delivered feedback loop sends one initial ask, one 3-day reminder if missing feedback, never repeats, and cron enforces CRON_SECRET", async () => {
  assert.equal(verifyCronSecret(undefined, "abc"), false);
  assert.equal(verifyCronSecret("Bearer wrong", "abc"), false);
  assert.equal(verifyCronSecret("Bearer abc", ""), false);
  assert.equal(verifyCronSecret("Bearer abc", "abc"), true);

  await withDeliveryTestServer(async ({ baseUrl, mem, sentEmails }) => {
    // 1. Live route check: refuse requests without CRON_SECRET
    const noAuthCron = await fetch(`${baseUrl}/api/cron/feedback-reminders`);
    assert.equal(noAuthCron.status, 401);
    const wrongAuthCron = await fetch(`${baseUrl}/api/cron/feedback-reminders`, {
      headers: { Authorization: "Bearer wrong-secret" },
    });
    assert.equal(wrongAuthCron.status, 401);

    // 2. Mark delivered via Admin API -> sends status update + 1 feedback email
    const orderNeedReminder = await mem.createOrder({
      userId: "cust_1",
      serviceId: "seo_fix",
      serviceName: "SEO Fix (audit + fix)",
      customerEmail: "cust1@business.in",
      customerName: "TEST Priya",
      status: "in_progress",
      amountPaid: 499,
      paymentStatus: "paid",
    });

    const adminCookie = await loginSession(baseUrl, {
      id: "admin_1",
      email: "admin@sagedo.in",
      name: "Admin",
      isAdmin: true,
    });

    const delRes = await fetch(`${baseUrl}/api/admin/orders/${orderNeedReminder.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ status: "delivered" }),
    });
    assert.equal(delRes.status, 200);
    // 1 status update + 1 feedback invite
    assert.equal(sentEmails.length, 2);
    assert.ok(sentEmails[1].html.includes(`/feedback?order=${orderNeedReminder.id}`));
    assert.ok(!sentEmails[1].html.includes("\u2014"));

    // 3. Before 3 days pass -> cron sends 0 reminders
    const nowDay1 = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const earlyRun = await runFeedbackReminderCronJob({
      storage: mem,
      sendFeedbackEmail: sendOrderFeedbackRequestEmail,
      now: () => nowDay1,
    });
    assert.equal(earlyRun.sent, 0);

    // 4. Create second delivered order whose user ALREADY submitted feedback
    const orderWithFeedback = await mem.createOrder({
      userId: "cust_1",
      serviceId: "full_visibility_fix",
      serviceName: "Full Visibility Fix",
      customerEmail: "cust1@business.in",
      customerName: "TEST Ankit",
      status: "in_progress",
      amountPaid: 1500,
      paymentStatus: "paid",
    });
    await fetch(`${baseUrl}/api/admin/orders/${orderWithFeedback.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ status: "delivered" }),
    });
    await mem.createWallOfFameEntry({
      name: "TEST Ankit",
      business: "Ankit Dental",
      city: "Chandigarh",
      rating: 5,
      shortText: "Great SEO and AEO setup.",
      orderId: orderWithFeedback.id,
    });

    // 5. After 4 days -> only orderNeedReminder receives ONE reminder (orderWithFeedback skipped)
    const nowDay4 = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000);
    const emailsBeforeCron = sentEmails.length;
    const day4Res = await runFeedbackReminderCronJob({
      storage: mem,
      sendFeedbackEmail: sendOrderFeedbackRequestEmail,
      now: () => nowDay4,
    });
    assert.equal(day4Res.sent, 1);
    assert.equal(sentEmails.length, emailsBeforeCron + 1);
    assert.ok(sentEmails[sentEmails.length - 1].html.includes(`/feedback?order=${orderNeedReminder.id}`));

    // 6. Second cron run -> never sends another reminder
    const repeatRes = await runFeedbackReminderCronJob({
      storage: mem,
      sendFeedbackEmail: sendOrderFeedbackRequestEmail,
      now: () => nowDay4,
    });
    assert.equal(repeatRes.sent, 0);
  });
});

test("Admin Wall of Fame moderation strictly controls public visibility without auto-approve", async () => {
  await withDeliveryTestServer(async ({ baseUrl }) => {
    const subRes = await fetch(`${baseUrl}/api/wall-of-fame`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "TEST Founder",
        business: "Test Co",
        city: "Mohali",
        rating: 5,
        shortText: "Delivered quickly and clearly explained all fixes.",
        consent: true,
      }),
    });
    assert.equal(subRes.status, 201);
    const subJson: any = await subRes.json();
    assert.equal(subJson.approved, false);

    // Public list must still be empty
    const pub1: any = await (await fetch(`${baseUrl}/api/wall-of-fame`)).json();
    assert.equal(pub1.entries.length, 0);

    const adminCookie = await loginSession(baseUrl, {
      id: "admin_1",
      email: "admin@sagedo.in",
      name: "Admin",
      isAdmin: true,
    });

    // Approve
    const appRes = await fetch(`${baseUrl}/api/admin/wall-of-fame/${subJson.id}/approve`, {
      method: "POST",
      headers: { Cookie: adminCookie },
    });
    assert.equal(appRes.status, 200);
    const pub2: any = await (await fetch(`${baseUrl}/api/wall-of-fame`)).json();
    assert.equal(pub2.entries.length, 1);
    assert.equal(pub2.entries[0].id, subJson.id);

    // Reject -> disappears publicly
    const rejRes = await fetch(`${baseUrl}/api/admin/wall-of-fame/${subJson.id}/reject`, {
      method: "POST",
      headers: { Cookie: adminCookie },
    });
    assert.equal(rejRes.status, 200);
    const pub3: any = await (await fetch(`${baseUrl}/api/wall-of-fame`)).json();
    assert.equal(pub3.entries.length, 0);
  });
});

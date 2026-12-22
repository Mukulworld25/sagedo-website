import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";

delete process.env.DATABASE_URL;
delete process.env.VERCEL_ENV;
process.env.SESSION_SECRET = process.env.SESSION_SECRET || "test-secret-lead-followup";

import { MemStorage } from "./memStorage.js";
import { adminDeliveryDeps, registerRoutes } from "./routes.js";
import { emailDeps, sendLeadFollowupEmail } from "./email.js";
import { runLeadFollowupCronJob } from "./cron.js";

test("Lead follow-ups: consent-only, day 2 & day 5, max 3 ever, stop on order or unsubscribe, TEST routed to ADMIN_EMAIL, no em dashes", async () => {
  const mem = new MemStorage();
  const sentEmails: any[] = [];
  const origDeps = { ...adminDeliveryDeps };
  const origGetResend = emailDeps.getResendClient;
  const origCronSecret = process.env.CRON_SECRET;
  const origAdminEmail = process.env.ADMIN_EMAIL;

  process.env.CRON_SECRET = "cron-followup-secret-999";
  process.env.ADMIN_EMAIL = "admin-verify@sagedo.in";

  emailDeps.getResendClient = () =>
    ({
      emails: {
        send: async (payload: any) => {
          sentEmails.push(payload);
          return { data: { id: `fu_${sentEmails.length}` }, error: null };
        },
      },
    }) as any;

  adminDeliveryDeps.storage = mem;
  adminDeliveryDeps.sendLeadFollowupEmail = sendLeadFollowupEmail;

  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  await registerRoutes(app);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const baseNow = new Date("2026-12-22T10:00:00.000Z");
    const dayAgo = (days: number) => new Date(baseNow.getTime() - days * 24 * 60 * 60 * 1000);

    // 1. Lead WITHOUT email follow-up consent -> NEVER emailed
    mem.addDemoLeadForTest({
      id: "lead_noconsent",
      name: "No Consent Lead",
      businessName: "Shop A",
      email: "noconsent@example.com",
      consent: true,
      emailFollowupConsent: false,
      createdAt: dayAgo(3),
    });

    // 2. Lead WITH consent, day 0 -> too early
    mem.addDemoLeadForTest({
      id: "lead_day0",
      name: "Day Zero Lead",
      businessName: "Shop B",
      email: "day0@example.com",
      consent: true,
      emailFollowupConsent: true,
      createdAt: dayAgo(0.5),
    });

    // 3. Lead WITH consent, day 3 -> gets day2 email
    mem.addDemoLeadForTest({
      id: "lead_day3",
      name: "Priya Demo",
      businessName: "Priya Clinic",
      email: "priya@example.com",
      consent: true,
      emailFollowupConsent: true,
      createdAt: dayAgo(3),
    });

    // 4. Lead WITH consent who already placed an order -> STOPPED
    mem.addDemoLeadForTest({
      id: "lead_ordered",
      name: "Ordered Lead",
      businessName: "Buyer Shop",
      email: "buyer@example.com",
      consent: true,
      emailFollowupConsent: true,
      createdAt: dayAgo(3),
    });
    await mem.upsertUser({
      id: "buyer_u1",
      email: "buyer@example.com",
      name: "Buyer",
      isAdmin: false,
    });
    await mem.createOrder({
      userId: "buyer_u1",
      serviceId: "seo_fix",
      serviceName: "SEO Fix (audit + fix)",
      customerEmail: "buyer@example.com",
      customerName: "Buyer",
      status: "processing",
      paymentStatus: "paid",
      amountPaid: 499,
    });

    // 5. Run cron in test mode -> only lead_day3 sends 1 email, routed to ADMIN_EMAIL with [TEST]
    const run1 = await runLeadFollowupCronJob({
      storage: mem,
      sendLeadFollowupEmail,
      now: () => baseNow,
      isTest: true,
    });
    assert.equal(run1.sent, 1);
    assert.equal(sentEmails.length, 1);
    assert.deepEqual(sentEmails[0].to, ["admin-verify@sagedo.in"]);
    assert.ok(sentEmails[0].subject.startsWith("[TEST] "));
    assert.ok(!sentEmails[0].html.includes("\u2014"), "HTML must have zero em dashes");
    assert.ok(!sentEmails[0].html.includes("\u2013"), "HTML must have zero en dashes");
    assert.ok(sentEmails[0].headers["List-Unsubscribe"], "Must include List-Unsubscribe header");

    // Extract unsubscribe token from email HTML
    const match = sentEmails[0].html.match(/\/api\/unsubscribe\?token=([a-f0-9]+)/);
    assert.ok(match && match[1], "Must include unsubscribe link with token");
    const unsubToken = match[1];

    // 6. Repeat same day -> idempotent (0 sent)
    const runRepeat = await runLeadFollowupCronJob({
      storage: mem,
      sendLeadFollowupEmail,
      now: () => baseNow,
      isTest: true,
    });
    assert.equal(runRepeat.sent, 0);

    // 7. Invalid unsubscribe token returns 400
    const badUnsub = await fetch(`${baseUrl}/api/unsubscribe?token=short`);
    assert.equal(badUnsub.status, 400);

    // 8. Valid one-click unsubscribe GET returns 200 HTML with no em dashes
    const goodUnsub = await fetch(`${baseUrl}/api/unsubscribe?token=${unsubToken}`);
    assert.equal(goodUnsub.status, 200);
    const unsubHtml = await goodUnsub.text();
    assert.match(unsubHtml, /You are unsubscribed/i);
    assert.ok(!unsubHtml.includes("\u2014"));

    // 9. Advance to day 6 -> unsubscribed lead_day3 MUST NOT get day5 email
    const day6 = new Date(baseNow.getTime() + 3 * 24 * 60 * 60 * 1000);
    const runUnsubCheck = await runLeadFollowupCronJob({
      storage: mem,
      sendLeadFollowupEmail,
      now: () => day6,
      isTest: true,
    });
    // lead_day0 is now 3.5 days old so gets day2; lead_day3 gets NOTHING because unsubscribed
    assert.equal(runUnsubCheck.sent, 1);
    assert.ok(sentEmails[1].html.includes("Day Zero Lead"));

    // 10. Advance to day 10 -> lead_day0 gets day5 (second email)
    const day10 = new Date(baseNow.getTime() + 7 * 24 * 60 * 60 * 1000);
    const runDay5 = await runLeadFollowupCronJob({
      storage: mem,
      sendLeadFollowupEmail,
      now: () => day10,
      isTest: true,
    });
    assert.equal(runDay5.sent, 1);
    assert.ok(sentEmails[2].subject.includes("Final check-in"));

    // 11. RFC 8058 POST unsubscribe works too
    const match2 = sentEmails[2].html.match(/\/api\/unsubscribe\?token=([a-f0-9]+)/);
    assert.ok(match2 && match2[1]);
    const postUnsub = await fetch(`${baseUrl}/api/unsubscribe?token=${match2[1]}`, {
      method: "POST",
    });
    assert.equal(postUnsub.status, 200);

    // 12. Enforce max 3 emails per email address EVER even across multiple leads
    const capEmail = "cap@example.com";
    assert.equal(
      await mem.claimLeadFollowupEmail({
        leadSource: "demo_request",
        leadId: "c1",
        leadEmail: capEmail,
        step: "day2",
        unsubscribeToken: "a".repeat(48),
      }),
      true
    );
    assert.equal(
      await mem.claimLeadFollowupEmail({
        leadSource: "demo_request",
        leadId: "c1",
        leadEmail: capEmail,
        step: "day5",
        unsubscribeToken: "b".repeat(48),
      }),
      true
    );
    assert.equal(
      await mem.claimLeadFollowupEmail({
        leadSource: "site_draft",
        leadId: "c2",
        leadEmail: capEmail,
        step: "day2",
        unsubscribeToken: "c".repeat(48),
      }),
      true
    );
    // 4th attempt for same email MUST be blocked
    assert.equal(
      await mem.claimLeadFollowupEmail({
        leadSource: "site_draft",
        leadId: "c2",
        leadEmail: capEmail,
        step: "day5",
        unsubscribeToken: "d".repeat(48),
      }),
      false
    );

    // 13. Cron endpoint stays fail-closed (401 without CRON_SECRET)
    const noAuth = await fetch(`${baseUrl}/api/cron/feedback-reminders`);
    assert.equal(noAuth.status, 401);
    const badAuth = await fetch(`${baseUrl}/api/cron/feedback-reminders`, {
      headers: { Authorization: "Bearer nope" },
    });
    assert.equal(badAuth.status, 401);

    // 14. Cron endpoint with valid CRON_SECRET returns both feedback and leadFollowups summary
    const okCron = await fetch(`${baseUrl}/api/cron/feedback-reminders`, {
      headers: { Authorization: "Bearer cron-followup-secret-999" },
    });
    assert.equal(okCron.status, 200);
    const cronJson: any = await okCron.json();
    assert.equal(cronJson.ok, true);
    assert.ok(cronJson.leadFollowups && typeof cronJson.leadFollowups.checked === "number");
  } finally {
    Object.assign(adminDeliveryDeps, origDeps);
    emailDeps.getResendClient = origGetResend;
    process.env.CRON_SECRET = origCronSecret;
    process.env.ADMIN_EMAIL = origAdminEmail;
    server.close();
  }
});

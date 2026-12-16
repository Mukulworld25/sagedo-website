import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";

delete process.env.DATABASE_URL;
delete process.env.VERCEL_ENV;
process.env.SESSION_SECRET = process.env.SESSION_SECRET || "test-secret-weekly-digest";

import { MemStorage } from "./memStorage.js";
import { getIstWeekKey } from "./storage.js";
import { adminDeliveryDeps, registerRoutes } from "./routes.js";
import { funnelDeps } from "./funnel.js";
import {
  emailDeps,
  sendWeeklyDigestEmail,
} from "./email.js";
import { formatWeeklyDigestReport } from "./cron.js";

function extractCookie(resp: Response): string {
  const raw = resp.headers.get("set-cookie");
  return raw ? raw.split(";")[0] : "";
}

async function withDigestTestServer(
  run: (ctx: {
    baseUrl: string;
    mem: MemStorage;
    sentEmails: any[];
    sentTelegram: string[];
  }) => Promise<void>
) {
  const mem = new MemStorage();
  const sentEmails: any[] = [];
  const sentTelegram: string[] = [];

  const origAdminDeps = { ...adminDeliveryDeps };
  const origFunnelStorage = funnelDeps.storage;
  const origGetResend = emailDeps.getResendClient;
  const origCronSecret = process.env.CRON_SECRET;
  const origAdminEmail = process.env.ADMIN_EMAIL;

  process.env.CRON_SECRET = "digest-cron-secret-999";
  process.env.ADMIN_EMAIL = "owner-digest@sagedo.in";

  emailDeps.getResendClient = () =>
    ({
      emails: {
        send: async (payload: any) => {
          sentEmails.push(payload);
          return { data: { id: `digest_mail_${sentEmails.length}` }, error: null };
        },
      },
    }) as any;

  adminDeliveryDeps.storage = mem;
  adminDeliveryDeps.sendWeeklyDigestEmail = sendWeeklyDigestEmail;
  adminDeliveryDeps.sendAdminTelegramAlertWithResult = async (text: string) => {
    sentTelegram.push(text);
    return { ok: true, status: 200 };
  };
  funnelDeps.storage = mem;

  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  await registerRoutes(app);

  app.post("/__test/login", (req: any, res) => {
    req.session.user = req.body;
    res.json({ ok: true });
  });

  await mem.upsertUser({
    id: "cust_digest_1",
    email: "cust-digest@sagedo.in",
    name: "Regular Customer",
    isAdmin: false,
  });
  await mem.upsertUser({
    id: "admin_digest_1",
    email: "admin-digest@sagedo.in",
    name: "SAGEDO Owner",
    isAdmin: true,
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    await run({ baseUrl, mem, sentEmails, sentTelegram });
  } finally {
    Object.assign(adminDeliveryDeps, origAdminDeps);
    funnelDeps.storage = origFunnelStorage;
    emailDeps.getResendClient = origGetResend;
    if (origCronSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = origCronSecret;
    if (origAdminEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = origAdminEmail;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test("Weekly digest cron fails closed with 503 when CRON_SECRET is unset, 401 on wrong token, and delivers full aggregate report on 200 without em dashes", async () => {
  await withDigestTestServer(async ({ baseUrl, mem, sentEmails, sentTelegram }) => {
    // Seed visits, Bruno questions, signals, orders
    await mem.logVisit({ path: "/", ipHash: "h1", userAgent: "test" });
    await mem.logVisit({ path: "/services", ipHash: "h2", userAgent: "test" });
    const targetWeek = getIstWeekKey(new Date(Date.now() - 24 * 60 * 60 * 1000));
    await mem.recordBrunoQuestion(targetWeek, "What is included in Rs 499 SEO Fix?");
    await mem.recordBrunoQuestion(targetWeek, "What is included in Rs 499 SEO Fix?");
    await mem.upsertVisitorSignal({
      sessionHash: "sig_digest_1",
      ageBand: "46_to_60",
      workStyle: "call",
      track: "trust_talk",
    });
    await mem.recordFunnelEvent({
      eventName: "bruno_opened",
      page: "/",
      track: "trust_talk",
      ageBand: "46_to_60",
      workStyle: "call",
    });

    // 1. If CRON_SECRET is unset -> 503 + logs
    const savedSecret = process.env.CRON_SECRET;
    delete process.env.CRON_SECRET;
    const origErr = console.error;
    const logs: string[] = [];
    console.error = (...args: any[]) => logs.push(args.map(String).join(" "));
    try {
      const unsetRes = await fetch(`${baseUrl}/api/cron/weekly-digest`, { method: "POST" });
      assert.equal(unsetRes.status, 503);
      assert.ok(logs.some((l) => l.includes("CRON_SECRET")));
    } finally {
      console.error = origErr;
      process.env.CRON_SECRET = savedSecret;
    }

    // 2. Wrong Bearer token -> 401
    const unauthRes = await fetch(`${baseUrl}/api/cron/weekly-digest`, {
      method: "POST",
      headers: { Authorization: "Bearer wrong-secret" },
    });
    assert.equal(unauthRes.status, 401);

    // 3. Valid Bearer token -> 200, sends email to ADMIN_EMAIL + Telegram without em dashes
    const okRes = await fetch(`${baseUrl}/api/cron/weekly-digest`, {
      method: "POST",
      headers: { Authorization: "Bearer digest-cron-secret-999" },
    });
    assert.equal(okRes.status, 200);
    const okJson: any = await okRes.json();
    assert.equal(okJson.ok, true);
    assert.equal(okJson.emailSent, true);
    assert.equal(okJson.telegramSent, true);

    assert.equal(sentEmails.length, 1);
    assert.deepEqual(sentEmails[0].to, ["owner-digest@sagedo.in"]);
    assert.ok(sentEmails[0].html.includes("Consented visitors"));
    assert.ok(sentEmails[0].html.includes("What is included in Rs 499 SEO Fix?"));
    assert.ok(sentEmails[0].html.includes("trust_talk"));
    assert.ok(!sentEmails[0].html.includes("\u2014"));

    assert.equal(sentTelegram.length, 1);
    assert.ok(sentTelegram[0].includes("Consented visitors:"));
    assert.ok(sentTelegram[0].includes("Top Bruno questions:"));
    assert.ok(!sentTelegram[0].includes("\u2014"));

    // Verify formatter test prefix and empty-safe rendering
    const formatted = formatWeeklyDigestReport(await mem.getWeeklyDigestMetrics(), true);
    assert.ok(formatted.subject.startsWith("[TEST]"));
    assert.ok(!formatted.html.includes("\u2014"));
  });
});

test("Admin /api/admin/funnel and /api/admin/weekly-digest/test enforce 401/403 and redact groups < 20 visitors", async () => {
  await withDigestTestServer(async ({ baseUrl, mem, sentEmails }) => {
    const unauthFunnel = await fetch(`${baseUrl}/api/admin/funnel`);
    assert.equal(unauthFunnel.status, 401);
    const unauthTestDigest = await fetch(`${baseUrl}/api/admin/weekly-digest/test`, { method: "POST" });
    assert.equal(unauthTestDigest.status, 401);

    // Non-admin user gets 403
    const custLogin = await fetch(`${baseUrl}/__test/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: "cust_digest_1", email: "cust-digest@sagedo.in", isAdmin: false }),
    });
    const custCookie = extractCookie(custLogin);

    const custFunnel = await fetch(`${baseUrl}/api/admin/funnel`, { headers: { Cookie: custCookie } });
    assert.equal(custFunnel.status, 403);
    const custDigest = await fetch(`${baseUrl}/api/admin/weekly-digest/test`, {
      method: "POST",
      headers: { Cookie: custCookie },
    });
    assert.equal(custDigest.status, 403);

    // Seed 20 fast_visual signals and 3 trust_talk signals
    for (let i = 0; i < 20; i++) {
      await mem.upsertVisitorSignal({
        sessionHash: `fv_vis_${i}_12345678`,
        ageBand: "under_30",
        workStyle: "chat",
        track: "fast_visual",
      });
    }
    for (let i = 0; i < 3; i++) {
      await mem.upsertVisitorSignal({
        sessionHash: `tt_vis_${i}_12345678`,
        ageBand: "over_60",
        workStyle: "call",
        track: "trust_talk",
      });
    }

    // Admin login
    const adminLogin = await fetch(`${baseUrl}/__test/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: "admin_digest_1", email: "admin-digest@sagedo.in", isAdmin: true }),
    });
    const adminCookie = extractCookie(adminLogin);

    const adminFunnelRes = await fetch(`${baseUrl}/api/admin/funnel`, { headers: { Cookie: adminCookie } });
    assert.equal(adminFunnelRes.status, 200);
    const funnelJson: any = await adminFunnelRes.json();
    assert.equal(funnelJson.minGroupVisitors, 20);
    const fv = funnelJson.byTrack.find((r: any) => r.key === "fast_visual");
    const tt = funnelJson.byTrack.find((r: any) => r.key === "trust_talk");
    assert.equal(fv.hidden, false);
    assert.equal(fv.visitors, 20);
    assert.equal(tt.hidden, true);
    assert.equal(tt.visitors, null);

    // Trigger "Send test digest"
    const testDigestRes = await fetch(`${baseUrl}/api/admin/weekly-digest/test`, {
      method: "POST",
      headers: { Cookie: adminCookie },
    });
    assert.equal(testDigestRes.status, 200);
    const digestJson: any = await testDigestRes.json();
    assert.equal(digestJson.ok, true);
    assert.equal(digestJson.emailSent, true);
    assert.ok(sentEmails[0].subject.startsWith("[TEST]"));
  });
});

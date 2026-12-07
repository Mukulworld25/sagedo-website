import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import http from "node:http";

// Force local MemStorage & deterministic test secrets before importing app
delete process.env.DATABASE_URL;
delete process.env.VERCEL_ENV;
process.env.SESSION_SECRET = process.env.SESSION_SECRET || "test-session-secret-6d";
process.env.RAZORPAY_KEY_ID = "rzp_test_unit123456";
process.env.RAZORPAY_KEY_SECRET = "unit_test_razorpay_key_secret";
process.env.RAZORPAY_WEBHOOK_SECRET = "unit_test_webhook_secret";

const {
  formatRazorpayError,
  verifyPaymentSignature,
  verifyWebhookSignature,
  extractOrderPhoneAndSummary,
} = await import("./payment.js");
const { default: vercelHandler } = await import("../api/index.js");
const { evaluateHealthSnapshot, REQUIRED_HEALTH_ENV_KEYS } = await import("./app.js");
const { emailDeps, sendAdminTelegramAlertWithResult, sendAdminTestEmail } = await import("./email.js");
const { paymentDeps } = await import("./routes.js");
const { storage: mem } = await import("./storage.js");

function signPayment(orderId: string, paymentId: string, secret = process.env.RAZORPAY_KEY_SECRET!) {
  return crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
}

function signWebhook(rawBody: string, secret = process.env.RAZORPAY_WEBHOOK_SECRET!) {
  return crypto.createHmac("sha256", secret).update(Buffer.from(rawBody, "utf8")).digest("hex");
}

async function startTestServer() {
  const server = http.createServer((req, res) => {
    void vercelHandler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

test("formatRazorpayError extracts statusCode, error.code, and short error.description", () => {
  const reason = formatRazorpayError({
    statusCode: 401,
    error: {
      code: "BAD_REQUEST_ERROR",
      description: "Authentication failed",
    },
  });

  assert.deepEqual(reason, {
    statusCode: 401,
    code: "BAD_REQUEST_ERROR",
    description: "Authentication failed",
  });
});

test("formatRazorpayError redacts API keys and bounds long descriptions", () => {
  const longText = `Failed with rzp_live_AbCdEf123456 and Basic abcdef123== ${"x".repeat(150)}`;
  const reason = formatRazorpayError({
    statusCode: 400,
    error: {
      code: "GATEWAY_ERROR",
      description: longText,
    },
  });

  assert.equal(reason.statusCode, 400);
  assert.equal(reason.code, "GATEWAY_ERROR");
  assert.ok(!reason.description.includes("rzp_live_AbCdEf123456"));
  assert.ok(!reason.description.includes("abcdef123=="));
  assert.ok(reason.description.length <= 120);
});

test("verifyPaymentSignature and verifyWebhookSignature validate HMAC signatures strictly", () => {
  const rpOrderId = "order_UnitTest001";
  const rpPayId = "pay_UnitTest001";
  const validPaySig = signPayment(rpOrderId, rpPayId);
  assert.equal(verifyPaymentSignature(rpOrderId, rpPayId, validPaySig), true);
  assert.equal(verifyPaymentSignature(rpOrderId, rpPayId, "0".repeat(validPaySig.length)), false);
  assert.equal(verifyPaymentSignature(rpOrderId, rpPayId, ""), false);

  const webhookRaw = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: rpPayId } } } });
  const validHookSig = signWebhook(webhookRaw);
  assert.equal(verifyWebhookSignature(Buffer.from(webhookRaw, "utf8"), validHookSig), true);
  assert.equal(verifyWebhookSignature(Buffer.from(`${webhookRaw} `, "utf8"), validHookSig), false);
  assert.equal(verifyWebhookSignature(Buffer.from(webhookRaw, "utf8"), "bad-sig"), false);
  assert.equal(verifyWebhookSignature(Buffer.from(webhookRaw, "utf8"), ""), false);

  const info = extractOrderPhoneAndSummary("Build website for cafe\n\n--- DELIVERY PREFERENCE: WhatsApp (9876543210) ---");
  assert.equal(info.phone, "9876543210");
  assert.equal(info.requirementsSummary, "Build website for cafe");
});

test("Payment create-order, verify, idempotency, failure isolation, webhook, and admin summary end-to-end", async () => {
  const originalDeps = { ...paymentDeps };

  const telegramCalls: string[] = [];
  const adminEmailCalls: Array<{ name: string; email: string; subject: string; body: string }> = [];
  const customerEmailCalls: any[] = [];
  const pendingBg: Promise<unknown>[] = [];
  let rpCounter = 0;

  paymentDeps.createPaymentOrder = async (amountRupees: number, orderId: string) => {
    rpCounter += 1;
    return {
      id: `order_rp_${rpCounter}`,
      amount: Math.round(amountRupees * 100),
      currency: "INR",
      receipt: `rcpt_${orderId.slice(0, 12)}`,
    } as any;
  };
  paymentDeps.waitUntilFn = (p: Promise<unknown>) => {
    pendingBg.push(p);
  };
  paymentDeps.sendAdminTelegramAlert = async (text: string) => {
    telegramCalls.push(text);
  };
  paymentDeps.sendContactEmail = async (name: string, email: string, subject: string, message: string) => {
    adminEmailCalls.push({ name, email, subject, body: message });
  };
  paymentDeps.sendOrderConfirmationEmail = async (data: any) => {
    customerEmailCalls.push(data);
  };

  const { baseUrl, close } = await startTestServer();
  const flushBg = async () => {
    await Promise.allSettled(pendingBg.splice(0, pendingBg.length));
  };

  try {
    // 1. Create two orders: A (INR 499) and B (INR 1500)
    const ordARes = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        packageId: "seo_fix",
        customerName: "TEST Priya",
        customerEmail: "priya_test@example.com",
        paymentPlan: "full",
        requirements: "Audit Google ranking\n\n--- DELIVERY PREFERENCE: WhatsApp (9876543210) ---",
        deliveryPreference: "whatsapp",
        whatsappNumber: "9876543210",
      }),
    });
    const ordA: any = await ordARes.json();
    assert.equal(ordARes.status, 200);

    const ordBRes = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        packageId: "full_visibility_fix",
        customerName: "TEST Vikram",
        customerEmail: "vikram_test@example.com",
        paymentPlan: "full",
        requirements: "Full visibility setup",
      }),
    });
    const ordB: any = await ordBRes.json();
    assert.equal(ordBRes.status, 200);

    // Create Razorpay order for A
    const rpARes = await fetch(`${baseUrl}/api/payment/create-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: ordA.id }),
    });
    const rpA: any = await rpARes.json();
    assert.equal(rpARes.status, 200);
    assert.equal(rpA.razorpayOrderId, "order_rp_1");

    // Create Razorpay order for B
    const rpBRes = await fetch(`${baseUrl}/api/payment/create-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: ordB.id }),
    });
    const rpB: any = await rpBRes.json();
    assert.equal(rpBRes.status, 200);
    assert.equal(rpB.razorpayOrderId, "order_rp_2");

    // 2. Reject invalid signature cleanly without changing state or firing alerts
    const badVerifyRes = await fetch(`${baseUrl}/api/payment/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: ordA.id,
        razorpayOrderId: rpA.razorpayOrderId,
        razorpayPaymentId: "pay_tampered_1",
        razorpaySignature: "deadbeef".repeat(8),
      }),
    });
    assert.equal(badVerifyRes.status, 400);
    assert.equal((await mem.getOrderById(ordA.id))?.paymentStatus, "pending");
    assert.equal(telegramCalls.length, 0);

    // 3. Reject cross-order substitution (using order A's Razorpay order + valid signature to verify order B)
    const crossSig = signPayment(rpA.razorpayOrderId, "pay_cross_attempt");
    const crossRes = await fetch(`${baseUrl}/api/payment/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: ordB.id,
        razorpayOrderId: rpA.razorpayOrderId,
        razorpayPaymentId: "pay_cross_attempt",
        razorpaySignature: crossSig,
      }),
    });
    assert.equal(crossRes.status, 400);
    assert.equal((await mem.getOrderById(ordB.id))?.paymentStatus, "pending");

    // 4. Valid verify succeeds & triggers Telegram + Admin email + Customer email ONCE (resilient if Telegram fails)
    paymentDeps.sendAdminTelegramAlert = async () => {
      throw new Error("Telegram temporary timeout");
    };
    const validSigA = signPayment(rpA.razorpayOrderId, "pay_valid_A1");
    const okVerifyRes = await fetch(`${baseUrl}/api/payment/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: ordA.id,
        razorpayOrderId: rpA.razorpayOrderId,
        razorpayPaymentId: "pay_valid_A1",
        razorpaySignature: validSigA,
      }),
    });
    const okVerify: any = await okVerifyRes.json();
    assert.equal(okVerifyRes.status, 200);
    assert.equal(okVerify.verified, true);
    assert.equal(okVerify.idempotent, false);
    assert.equal(okVerify.order.paymentStatus, "paid");
    assert.equal(okVerify.order.status, "processing");
    await flushBg();

    assert.equal(adminEmailCalls.length, 1);
    assert.ok(adminEmailCalls[0].body.includes(ordA.id));
    assert.ok(adminEmailCalls[0].body.includes("9876543210"));
    assert.equal(customerEmailCalls.length, 1);
    assert.equal(customerEmailCalls[0].orderId, ordA.id);
    assert.equal(customerEmailCalls[0].skipAdminEmail, true);

    // Restore Telegram spy
    paymentDeps.sendAdminTelegramAlert = async (text: string) => {
      telegramCalls.push(text);
    };

    // 5. Duplicate verify OR duplicate payment.captured webhook is idempotent (no duplicate emails/alerts)
    const dupVerifyRes = await fetch(`${baseUrl}/api/payment/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: ordA.id,
        razorpayOrderId: rpA.razorpayOrderId,
        razorpayPaymentId: "pay_valid_A1",
        razorpaySignature: validSigA,
      }),
    });
    const dupVerify: any = await dupVerifyRes.json();
    assert.equal(dupVerifyRes.status, 200);
    assert.equal(dupVerify.idempotent, true);
    await flushBg();
    assert.equal(adminEmailCalls.length, 1);
    assert.equal(customerEmailCalls.length, 1);
    assert.equal(telegramCalls.length, 0);

    // 6. Webhook rejects unsigned (401) and invalid signature (401)
    const hookCapturedRaw = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_webhook_B1",
            order_id: rpB.razorpayOrderId,
            amount: 150000,
            notes: { orderId: ordB.id },
          },
        },
      },
    });
    const unsignedHook = await fetch(`${baseUrl}/api/payment/webhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: hookCapturedRaw,
    });
    assert.equal(unsignedHook.status, 401);

    const invalidSigHook = await fetch(`${baseUrl}/api/payment/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": "invalid_signature_value",
      },
      body: hookCapturedRaw,
    });
    assert.equal(invalidSigHook.status, 401);

    // Valid payment.captured webhook marks Order B paid and triggers all 3 channels
    const validHook = await fetch(`${baseUrl}/api/payment/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": signWebhook(hookCapturedRaw),
      },
      body: hookCapturedRaw,
    });
    const validHookJson: any = await validHook.json();
    assert.equal(validHook.status, 200);
    assert.equal(validHookJson.status, "paid");
    assert.equal(validHookJson.idempotent, false);
    await flushBg();
    assert.equal((await mem.getOrderById(ordB.id))?.paymentStatus, "paid");
    assert.equal(telegramCalls.length, 1);
    assert.ok(telegramCalls[0].includes(ordB.id));
    assert.equal(adminEmailCalls.length, 2);
    assert.equal(customerEmailCalls.length, 2);

    // Duplicate webhook is idempotent (0 new notifications)
    const dupHook = await fetch(`${baseUrl}/api/payment/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": signWebhook(hookCapturedRaw),
      },
      body: hookCapturedRaw,
    });
    assert.equal(((await dupHook.json()) as any).idempotent, true);
    await flushBg();
    assert.equal(telegramCalls.length, 1);
    assert.equal(adminEmailCalls.length, 2);
    assert.equal(customerEmailCalls.length, 2);

    // 7. Failed webhook + abandoned checkout: recorded & alerted ONCE to admin, ZERO customer emails
    const ordCRes = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        packageId: "whatsapp_autoreply",
        customerName: "TEST Neha",
        customerEmail: "neha_test@example.com",
        paymentPlan: "full",
        requirements: "Auto reply setup",
      }),
    });
    const ordC: any = await ordCRes.json();
    const failRaw = JSON.stringify({
      event: "payment.failed",
      payload: {
        payment: {
          entity: {
            id: "pay_fail_C1",
            amount: 99900,
            error_description: "Card declined by issuer",
            notes: { orderId: ordC.id },
          },
        },
      },
    });
    for (let attempt = 0; attempt < 2; attempt++) {
      const failHook = await fetch(`${baseUrl}/api/payment/webhook`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-razorpay-signature": signWebhook(failRaw),
        },
        body: failRaw,
      });
      assert.equal(failHook.status, 200);
    }
    await flushBg();
    assert.equal((await mem.getOrderById(ordC.id))?.paymentStatus, "failed");
    assert.equal(telegramCalls.length, 2); // +1 for failed C, not 2
    assert.equal(adminEmailCalls.length, 3);
    assert.equal(customerEmailCalls.length, 2); // Zero customer spam on failure!

    const ordDRes = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        packageId: "seo_fix",
        customerName: "TEST Kabir",
        customerEmail: "kabir_test@example.com",
        paymentPlan: "full",
      }),
    });
    const ordD: any = await ordDRes.json();
    const ab1 = await fetch(`${baseUrl}/api/payment/abandoned`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: ordD.id }),
    });
    const ab2 = await fetch(`${baseUrl}/api/payment/abandoned`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: ordD.id }),
    });
    assert.equal(((await ab1.json()) as any).alerted, true);
    assert.equal(((await ab2.json()) as any).alerted, false);
    await flushBg();
    assert.equal((await mem.getOrderById(ordD.id))?.paymentStatus, "abandoned");
    assert.equal(telegramCalls.length, 3);
    assert.equal(customerEmailCalls.length, 2);

    // 8. Admin summary auth gates: 401 public, 403 non-admin, 200 admin with latest orders (<=20)
    const unauthSummary = await fetch(`${baseUrl}/api/admin/orders-summary`);
    assert.equal(unauthSummary.status, 401);

    const custReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Regular User", email: "regular_summary@example.com", password: "Password123!" }),
    });
    const custCookie = (custReg.headers.getSetCookie ? custReg.headers.getSetCookie() : [custReg.headers.get("set-cookie")].filter(Boolean))
      .map((c) => c.split(";")[0])
      .join("; ");
    const custSummary = await fetch(`${baseUrl}/api/admin/orders-summary`, {
      headers: { Cookie: custCookie },
    });
    assert.equal(custSummary.status, 403);

    const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@sagedo.in", password: "admin123" }),
    });
    assert.equal(adminLogin.status, 200);
    const adminCookie = (adminLogin.headers.getSetCookie ? adminLogin.headers.getSetCookie() : [adminLogin.headers.get("set-cookie")].filter(Boolean))
      .map((c) => c.split(";")[0])
      .join("; ");

    const adminSummaryRes = await fetch(`${baseUrl}/api/admin/orders-summary`, {
      headers: { Cookie: adminCookie },
    });
    const adminSummary: any = await adminSummaryRes.json();
    assert.equal(adminSummaryRes.status, 200);
    assert.ok(Array.isArray(adminSummary.orders));
    assert.ok(adminSummary.orders.length >= 4 && adminSummary.orders.length <= 20);
    assert.equal(adminSummary.orders[0].id, ordD.id);
    assert.ok("status" in adminSummary.orders[0]);
    assert.ok("paymentStatus" in adminSummary.orders[0]);
    assert.ok("serviceName" in adminSummary.orders[0]);
    assert.ok("amountPaid" in adminSummary.orders[0]);
    assert.ok("createdAt" in adminSummary.orders[0]);

    // 9. POST /api/admin/test-alerts auth (401 public, 403 customer, 200 admin) without writing to orders
    const ordersBefore = (await mem.getAllOrders()).length;
    const unauthAlerts = await fetch(`${baseUrl}/api/admin/test-alerts`, { method: "POST" });
    assert.equal(unauthAlerts.status, 401);

    const custAlerts = await fetch(`${baseUrl}/api/admin/test-alerts`, {
      method: "POST",
      headers: { Cookie: custCookie },
    });
    assert.equal(custAlerts.status, 403);

    paymentDeps.sendAdminTelegramAlertWithResult = async (text: string) => {
      assert.ok(text.includes("TEST ALERT"));
      return { ok: true, status: 200, error: null };
    };
    paymentDeps.sendAdminTestEmail = async () => ({ ok: true, status: 200, error: null });

    const adminAlertsRes = await fetch(`${baseUrl}/api/admin/test-alerts`, {
      method: "POST",
      headers: { Cookie: adminCookie },
    });
    const adminAlerts: any = await adminAlertsRes.json();
    assert.equal(adminAlertsRes.status, 200);
    assert.equal(adminAlerts.ok, true);
    assert.equal(adminAlerts.telegram.ok, true);
    assert.equal(adminAlerts.adminEmail.ok, true);
    assert.equal((await mem.getAllOrders()).length, ordersBefore);

    // 10. Live /api/health returns 200 with required boolean flags (no values) and degraded status on missing env
    const healthRes = await fetch(`${baseUrl}/api/health`);
    const healthBody: any = await healthRes.json();
    assert.equal(healthRes.status, 200);
    assert.equal(healthBody.status, "degraded");
    assert.ok(Array.isArray(healthBody.missing) && healthBody.missing.length > 0);
    for (const key of REQUIRED_HEALTH_ENV_KEYS) {
      assert.equal(typeof healthBody.env[key], "boolean", `health.env.${key} must be boolean`);
    }
    assert.ok(!JSON.stringify(healthBody).includes("unit_test_razorpay_key_secret"));
  } finally {
    Object.assign(paymentDeps, originalDeps);
    await close();
  }
});

test("evaluateHealthSnapshot and alert channels log errors without secrets and never throw", async () => {
  const fullEnv: Record<string, string> = {};
  for (const k of REQUIRED_HEALTH_ENV_KEYS) {
    fullEnv[k] = `val_${k}`;
  }
  const okSnap = evaluateHealthSnapshot({ ok: true, status: "ok" }, fullEnv);
  assert.equal(okSnap.status, "ok");
  assert.deepEqual(okSnap.missing, []);

  delete fullEnv.TELEGRAM_CHAT_ID;
  delete fullEnv.RESEND_API_KEY;
  const degradedSnap = evaluateHealthSnapshot({ ok: true, status: "ok" }, fullEnv);
  assert.equal(degradedSnap.status, "degraded");
  assert.deepEqual(degradedSnap.missing, ["RESEND_API_KEY", "TELEGRAM_CHAT_ID"]);

  const origEmailDeps = { ...emailDeps };
  const origTgToken = process.env.TELEGRAM_BOT_TOKEN;
  const origTgChat = process.env.TELEGRAM_CHAT_ID;
  const origResendKey = process.env.RESEND_API_KEY;
  const origAdminEmail = process.env.ADMIN_EMAIL;
  const capturedLogs: string[] = [];
  const origErr = console.error;
  const origWarn = console.warn;
  console.error = (...args: any[]) => capturedLogs.push(args.map((a) => JSON.stringify(a)).join(" "));
  console.warn = (...args: any[]) => capturedLogs.push(args.map((a) => JSON.stringify(a)).join(" "));

  try {
    // Missing Telegram env logs clearly without leaking secret values
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_CHAT_ID;
    const missingTg = await sendAdminTelegramAlertWithResult("[TEST ALERT]");
    assert.equal(missingTg.ok, false);
    assert.ok(missingTg.error?.includes("TELEGRAM_BOT_TOKEN"));

    // Non-200 Telegram response logs status + sanitized description, redacting token/chatId
    process.env.TELEGRAM_BOT_TOKEN = "999999:SecretTgTokenValue";
    process.env.TELEGRAM_CHAT_ID = "-100999888777";
    emailDeps.sendTelegramPost = async () => ({
      status: 400,
      body: JSON.stringify({
        ok: false,
        error_code: 400,
        description: "Bad Request: chat -100999888777 not found via bot999999:SecretTgTokenValue",
      }),
    });
    const failedTg = await sendAdminTelegramAlertWithResult("[TEST ALERT]");
    assert.equal(failedTg.ok, false);
    assert.equal(failedTg.status, 400);
    assert.ok(!failedTg.error?.includes("SecretTgTokenValue"));
    assert.ok(!failedTg.error?.includes("-100999888777"));

    // Resend error logs status & message without exposing RESEND_API_KEY and returns result without throwing
    process.env.RESEND_API_KEY = "re_SecretResendKeyValue";
    process.env.ADMIN_EMAIL = "admin@sagedo.in";
    emailDeps.getResendClient = () => ({
      emails: {
        send: async () => ({
          data: null,
          error: { statusCode: 422, name: "validation_error", message: "Invalid key re_SecretResendKeyValue" },
        }),
      },
    });
    const failedEmail = await sendAdminTestEmail();
    assert.equal(failedEmail.ok, false);
    assert.equal(failedEmail.status, 422);
    assert.ok(!failedEmail.error?.includes("re_SecretResendKeyValue"));

    const logDump = capturedLogs.join("\n");
    assert.ok(!logDump.includes("SecretTgTokenValue"));
    assert.ok(!logDump.includes("-100999888777"));
    assert.ok(!logDump.includes("re_SecretResendKeyValue"));
    assert.ok(logDump.includes("400"));
    assert.ok(logDump.includes("422"));
  } finally {
    console.error = origErr;
    console.warn = origWarn;
    Object.assign(emailDeps, origEmailDeps);
    if (origTgToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = origTgToken;
    if (origTgChat === undefined) delete process.env.TELEGRAM_CHAT_ID;
    else process.env.TELEGRAM_CHAT_ID = origTgChat;
    if (origResendKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = origResendKey;
    if (origAdminEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = origAdminEmail;
  }
});

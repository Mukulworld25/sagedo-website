import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import {
  MICRO_FUNNEL_PACKAGES,
  getPricingPackage,
  validateOrderSubmissionPrice,
} from "../shared/pricing.js";

// Ensure local test always runs against MemStorage, never live Postgres
delete process.env.DATABASE_URL;
delete process.env.VERCEL_ENV;

const { default: vercelHandler } = await import("../api/index.js");

test("MICRO_FUNNEL_PACKAGES define exact SKUs, full-only plan, and no em dashes", () => {
  assert.equal(MICRO_FUNNEL_PACKAGES.length, 3);
  const expected: Record<string, { price: number; name: string }> = {
    seo_fix: { price: 499, name: "SEO Fix (audit + fix)" },
    whatsapp_autoreply: { price: 999, name: "WhatsApp Auto-Reply Setup" },
    full_visibility_fix: { price: 1500, name: "Full Visibility Fix (SEO + AEO + GEO)" },
  };

  for (const [id, spec] of Object.entries(expected)) {
    const pkg = getPricingPackage(id);
    assert.ok(pkg, `Missing package ${id}`);
    assert.equal(pkg.track, "micro");
    assert.equal(pkg.price, spec.price);
    assert.equal(pkg.name, spec.name);
    assert.deepEqual(pkg.allowedPlans, ["full"]);
    assert.ok(!pkg.tagline.includes("\u2014"), `${id} tagline must not contain em dash`);
    assert.ok(!pkg.name.includes("\u2014"), `${id} name must not contain em dash`);
  }
});

test("validateOrderSubmissionPrice accepts exact prices and rejects tampered prices or split plans", () => {
  const seoPkg = getPricingPackage("seo_fix")!;
  assert.equal(validateOrderSubmissionPrice(seoPkg, {}).valid, true);
  assert.equal(validateOrderSubmissionPrice(seoPkg, { price: 499, amountPaid: 499, paymentPlan: "full" }).valid, true);
  assert.equal(validateOrderSubmissionPrice(seoPkg, { price: 1 }).valid, false);
  assert.equal(validateOrderSubmissionPrice(seoPkg, { amount: 99 }).valid, false);
  assert.equal(validateOrderSubmissionPrice(seoPkg, { amountPaid: 10 }).valid, false);
  assert.equal(validateOrderSubmissionPrice(seoPkg, { dueToday: 0 }).valid, false);
  assert.equal(validateOrderSubmissionPrice(seoPkg, { paymentPlan: "half" }).valid, false);
});

test("POST /api/orders creates exact-price orders for all 3 micro SKUs and rejects tampered prices with 400", async () => {
  const server = http.createServer((req, res) => {
    void vercelHandler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const expectedOrders = [
      { packageId: "seo_fix", price: 499, reqText: "Website URL: https://example.com\nPlatform: WordPress" },
      { packageId: "whatsapp_autoreply", price: 999, reqText: "WhatsApp Number: 9876543210\nBusiness Type: Dental Clinic" },
      { packageId: "full_visibility_fix", price: 1500, reqText: "Website URL: https://example.in\nPlatform: Shopify" },
    ];

    for (const item of expectedOrders) {
      const res = await fetch(`${baseUrl}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packageId: item.packageId,
          customerName: "Micro Test Buyer",
          customerEmail: `micro-${item.packageId}@example.com`,
          requirements: item.reqText,
          paymentPlan: "full",
        }),
      });
      const json: any = await res.json();
      assert.equal(res.status, 200, `Expected 200 for ${item.packageId}, got ${res.status}: ${JSON.stringify(json)}`);
      assert.equal(json.serviceId, item.packageId);
      assert.equal(json.amountPaid, item.price);
      assert.equal(json.totalContractValue, item.price);
      assert.equal(json.dueToday, item.price);
      assert.equal(json.paymentPlan, "full");
    }

    const tamperedPayloads = [
      { packageId: "seo_fix", price: 1 },
      { packageId: "whatsapp_autoreply", amount: 50 },
      { packageId: "full_visibility_fix", amountPaid: 15 },
      { packageId: "seo_fix", dueToday: 99 },
      { packageId: "full_visibility_fix", paymentPlan: "half" },
    ];

    for (const tampered of tamperedPayloads) {
      const res = await fetch(`${baseUrl}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...tampered,
          customerName: "Tamper Tester",
          customerEmail: "tamper@example.com",
          requirements: "Attempted tamper",
        }),
      });
      assert.equal(res.status, 400, `Expected 400 rejection for ${JSON.stringify(tampered)}, got ${res.status}`);
    }

    const partnerRes = await fetch(`${baseUrl}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Partner Test",
        email: "partner@example.com",
        subject: "Partner application: business support",
        message: "Partner Type: business support\nCity: Mohali",
      }),
    });
    const partnerJson: any = await partnerRes.json();
    assert.equal(partnerRes.status, 200);
    assert.equal(partnerJson.subject, "Partner application: business support");

    // Case-variant existing email reuses guest/existing user cleanly instead of triggering FK violation
    const upperEmailRes = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        packageId: "seo_fix",
        customerName: "Mixed Case Tester",
        customerEmail: "MICRO-SEO_FIX@EXAMPLE.COM",
        requirements: "Website URL: https://example.com\nPlatform: WordPress",
        paymentPlan: "full",
      }),
    });
    assert.equal(upperEmailRes.status, 200);
  } finally {
    server.close();
  }
});

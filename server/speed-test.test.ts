import assert from "node:assert/strict";
import express from "express";
import {
  isPrivateOrReservedIp,
  normalizeAndValidateSpeedTestUrl,
  parsePageSpeedResponse,
  registerSpeedTestRoutes,
  runSpeedTestLookup,
  speedTestDeps,
} from "./speed-test.js";
import { MemStorage } from "./memStorage.js";

function samplePsiPayload(score = 0.72) {
  return {
    lighthouseResult: {
      categories: {
        performance: { score },
      },
      audits: {
        "largest-contentful-paint": { numericValue: 3120, displayValue: "3.1 s" },
        "first-contentful-paint": { numericValue: 1850, displayValue: "1.9 s" },
        "total-blocking-time": { numericValue: 260, displayValue: "260 ms" },
        "cumulative-layout-shift": { numericValue: 0.042, displayValue: "0.042" },
        "unused-javascript": {
          title: "Reduce unused JavaScript",
          description: "Reduce unused JavaScript and defer loading scripts until they are required.",
          score: 0.3,
          details: { type: "opportunity", overallSavingsMs: 450, overallSavingsBytes: 180224 },
        },
        "render-blocking-resources": {
          title: "Eliminate render-blocking resources",
          description: "Resources are blocking the first paint of your page.",
          score: 0.4,
          details: { type: "opportunity", overallSavingsMs: 320, overallSavingsBytes: 40960 },
        },
        "uses-optimized-images": {
          title: "Efficiently encode images",
          description: "Optimized images load faster.",
          score: 0.5,
          details: { type: "opportunity", overallSavingsMs: 210, overallSavingsBytes: 307200 },
        },
        "modern-image-formats": {
          title: "Serve images in next-gen formats",
          description: "Image formats like WebP provide better compression.",
          score: 0.8,
          details: { type: "opportunity", overallSavingsMs: 90, overallSavingsBytes: 51200 },
        },
      },
    },
    loadingExperience: {
      overall_category: "AVERAGE",
      metrics: {
        LARGEST_CONTENTFUL_PAINT_MS: { percentile: 2800, category: "AVERAGE" },
        CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 6, category: "FAST" },
        INTERACTION_TO_NEXT_PAINT: { percentile: 190, category: "FAST" },
        FIRST_CONTENTFUL_PAINT_MS: { percentile: 1700, category: "FAST" },
      },
    },
  };
}

async function runTests() {
  const originalStorage = speedTestDeps.storage;
  const originalFetch = speedTestDeps.fetchFn;
  const originalDns = speedTestDeps.dnsLookupFn;
  const originalKey = speedTestDeps.getApiKey;
  const originalNow = speedTestDeps.nowFn;

  try {
    // 1. Private IP checks
    assert.equal(isPrivateOrReservedIp("127.0.0.1"), true);
    assert.equal(isPrivateOrReservedIp("10.0.0.5"), true);
    assert.equal(isPrivateOrReservedIp("172.16.0.1"), true);
    assert.equal(isPrivateOrReservedIp("192.168.1.25"), true);
    assert.equal(isPrivateOrReservedIp("169.254.169.254"), true);
    assert.equal(isPrivateOrReservedIp("100.64.0.1"), true);
    assert.equal(isPrivateOrReservedIp("::1"), true);
    assert.equal(isPrivateOrReservedIp("::ffff:127.0.0.1"), true);
    assert.equal(isPrivateOrReservedIp("fc00::1"), true);
    assert.equal(isPrivateOrReservedIp("fe80::1"), true);
    assert.equal(isPrivateOrReservedIp("93.184.216.34"), false);
    assert.equal(isPrivateOrReservedIp("2606:2800:220:1:248:1893:25c8:1946"), false);

    // 2. Bad URL checks
    const bad1 = await normalizeAndValidateSpeedTestUrl("ftp://example.com");
    assert.equal(bad1.ok, false);
    if (!bad1.ok) assert.equal(bad1.errorCode, "bad_url");

    const bad2 = await normalizeAndValidateSpeedTestUrl("not a valid url");
    assert.equal(bad2.ok, false);

    const bad3 = await normalizeAndValidateSpeedTestUrl("javascript:alert(1)");
    assert.equal(bad3.ok, false);

    // 3. Private URL checks (literals, hostnames, DNS resolving to private IP)
    const priv1 = await normalizeAndValidateSpeedTestUrl("http://localhost:3000");
    assert.equal(priv1.ok, false);
    if (!priv1.ok) assert.equal(priv1.errorCode, "private_url");

    const priv2 = await normalizeAndValidateSpeedTestUrl("http://127.0.0.1");
    assert.equal(priv2.ok, false);
    if (!priv2.ok) assert.equal(priv2.errorCode, "private_url");

    const priv3 = await normalizeAndValidateSpeedTestUrl("http://169.254.169.254/latest/meta-data");
    assert.equal(priv3.ok, false);
    if (!priv3.ok) assert.equal(priv3.errorCode, "private_url");

    const priv4 = await normalizeAndValidateSpeedTestUrl("http://[::1]/");
    assert.equal(priv4.ok, false);
    if (!priv4.ok) assert.equal(priv4.errorCode, "private_url");

    const priv5 = await normalizeAndValidateSpeedTestUrl("https://internal.example.com", async () => [
      { address: "10.0.1.9", family: 4 },
    ]);
    assert.equal(priv5.ok, false);
    if (!priv5.ok) assert.equal(priv5.errorCode, "private_url");

    // 4. Success + response shape + zero em dashes
    const mem = new MemStorage();
    let fetchCalls = 0;
    const fixedNow = new Date("2026-12-20T08:00:00.000Z");

    speedTestDeps.storage = mem;
    speedTestDeps.dnsLookupFn = async () => [{ address: "76.76.21.21", family: 4 }];
    speedTestDeps.getApiKey = () => "test-key";
    speedTestDeps.nowFn = () => fixedNow;
    speedTestDeps.fetchFn = (async () => {
      fetchCalls += 1;
      return new Response(JSON.stringify(samplePsiPayload(0.72)), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const ok1 = await runSpeedTestLookup("sagedo.in");
    assert.equal(ok1.status, 200);
    assert.equal(ok1.body.ok, true);
    assert.equal(fetchCalls, 1);
    if (ok1.body.ok) {
      assert.equal(ok1.body.cached, false);
      assert.equal(ok1.body.result.performanceScore, 72);
      assert.equal(ok1.body.result.lcp.displayValue, "3.1 s");
      assert.equal(ok1.body.result.fcp.displayValue, "1.9 s");
      assert.equal(ok1.body.result.tbt.displayValue, "260 ms");
      assert.equal(ok1.body.result.cls.displayValue, "0.042");
      assert.equal(ok1.body.result.opportunities.length, 3);
      assert.ok(ok1.body.result.sourceLabel.startsWith("Measured by Google PageSpeed Insights, lab data, "));
      assert.ok(ok1.body.result.fieldData !== null);
      assert.equal(ok1.body.result.fieldData?.inpMs, 190);
      assert.equal(JSON.stringify(ok1.body).includes("\u2014"), false);
      assert.equal(JSON.stringify(ok1.body).includes("\u2013"), false);
    }

    // 5. Cache hit (within 24h skips upstream fetch)
    const cached = await runSpeedTestLookup("https://sagedo.in/#top");
    assert.equal(cached.status, 200);
    assert.equal(cached.body.ok, true);
    assert.equal(fetchCalls, 1);
    if (cached.body.ok) {
      assert.equal(cached.body.cached, true);
      assert.equal(cached.body.result.performanceScore, 72);
    }

    // 6. Quota error returns friendly 200 (never 5xx)
    speedTestDeps.fetchFn = (async () =>
      new Response(JSON.stringify({ error: { status: "RESOURCE_EXHAUSTED", message: "Quota exceeded" } }), {
        status: 429,
      })) as typeof fetch;

    const quotaRes = await runSpeedTestLookup("example-quota.org");
    assert.equal(quotaRes.status, 200);
    assert.equal(quotaRes.body.ok, false);
    if (!quotaRes.body.ok) {
      assert.equal(quotaRes.body.errorCode, "quota");
      assert.equal(quotaRes.body.message, "Speed test is being set up. Ask Bruno for a speed check.");
      assert.equal(quotaRes.body.message.includes("\u2014"), false);
    }

    // 7. Parse helper handles missing fieldData gracefully
    const noField = parsePageSpeedResponse(
      {
        lighthouseResult: {
          categories: { performance: { score: 0.91 } },
          audits: {
            "largest-contentful-paint": { numericValue: 1800, displayValue: "1.8 s" },
            "first-contentful-paint": { numericValue: 1000, displayValue: "1.0 s" },
            "total-blocking-time": { numericValue: 80, displayValue: "80 ms" },
            "cumulative-layout-shift": { numericValue: 0.01, displayValue: "0.01" },
          },
        },
      },
      "https://fast.example.com/",
      "fast.example.com",
      fixedNow.toISOString()
    );
    assert.ok(noField);
    assert.equal(noField?.fieldData, null);
    assert.equal(noField?.performanceScore, 91);

    // 8. Per-IP rate limit: 5/hr allowed, 6th returns 429
    speedTestDeps.fetchFn = (async () =>
      new Response(JSON.stringify(samplePsiPayload(0.84)), { status: 200 })) as typeof fetch;

    const app = express();
    app.use(express.json());
    registerSpeedTestRoutes(app);

    const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });
    try {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      const statuses: number[] = [];
      for (let i = 0; i < 6; i++) {
        const r = await fetch(`http://127.0.0.1:${port}/api/speed-test`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": "203.0.113.42",
          },
          body: JSON.stringify({ url: "sagedo.in" }),
        });
        statuses.push(r.status);
      }
      assert.deepEqual(statuses, [200, 200, 200, 200, 200, 429]);
    } finally {
      server.close();
    }

    console.log("PASS: server/speed-test.test.ts (all 8 test groups passed)");
  } finally {
    speedTestDeps.storage = originalStorage;
    speedTestDeps.fetchFn = originalFetch;
    speedTestDeps.dnsLookupFn = originalDns;
    speedTestDeps.getApiKey = originalKey;
    speedTestDeps.nowFn = originalNow;
  }
}

runTests().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});

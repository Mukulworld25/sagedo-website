import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import { funnelDeps, registerFunnelRoutes } from "./funnel.js";
import { registerSiteDraftRoutes, createSiteDraftLimiter, siteDraftDeps } from "./site-draft.js";
import { registerWallOfFameRoutes, wallOfFameDeps } from "./wall-of-fame.js";
import { applyFunnelPrivacyThreshold, summarizeSegmentedFunnelFromData } from "./storage.js";
import { MemStorage } from "./memStorage.js";

test("Funnel tracking records anonymous events, strips PII, rejects public reads, and covers all lifecycle events", async () => {
  const origFunnelDeps = { ...funnelDeps };
  const origSiteDeps = { ...siteDraftDeps };
  const origWofDeps = { ...wallOfFameDeps };
  const origKey = process.env.OPENROUTER_API_KEY;
  delete process.env.OPENROUTER_API_KEY;

  const mem = new MemStorage();
  const waitPromises: Promise<unknown>[] = [];
  funnelDeps.storage = mem;
  funnelDeps.waitUntilFn = (p) => waitPromises.push(p);
  siteDraftDeps.storage = mem;
  siteDraftDeps.waitUntilFn = (p) => waitPromises.push(p);
  siteDraftDeps.sendAdminTelegramAlert = async () => {};
  wallOfFameDeps.storage = mem;
  wallOfFameDeps.waitUntilFn = (p) => waitPromises.push(p);
  wallOfFameDeps.sendAdminTelegramAlert = async () => {};

  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json());
  registerFunnelRoutes(app);
  registerSiteDraftRoutes(app, createSiteDraftLimiter());
  registerWallOfFameRoutes(app);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;

  try {
    // Public GET must not exist
    const getFunnel = await fetch(`${baseUrl}/api/funnel`);
    assert.equal(getFunnel.status, 404);

    // Reject unknown event names
    const badEvent = await fetch(`${baseUrl}/api/funnel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventName: "arbitrary_xss_event", page: "/home" }),
    });
    assert.equal(badEvent.status, 400);

    // Accept bruno_opened & bruno_quick_button and redact PII in refId / query strings in page
    const brOpen = await fetch(`${baseUrl}/api/funnel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventName: "bruno_opened", page: "/orders?email=secret@example.com" }),
    });
    assert.equal(brOpen.status, 204);

    const brBtn = await fetch(`${baseUrl}/api/funnel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventName: "bruno_quick_button", page: "/", refId: "user@example.com" }),
    });
    assert.equal(brBtn.status, 204);

    // Site draft lifecycle: draft_started, draft_completed, draft_lead_submitted
    const draftRes = await fetch(`${baseUrl}/api/site-draft`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.11" },
      body: JSON.stringify({ description: "Dental clinic in Mohali Phase 7", city: "Mohali" }),
    });
    const draftJson: any = await draftRes.json();
    assert.equal(draftRes.status, 201);

    const leadRes = await fetch(`${baseUrl}/api/site-draft/${draftJson.id}/lead`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "TEST Funnel Lead",
        email: "funnel@example.com",
        consent: true,
      }),
    });
    assert.equal(leadRes.status, 200);

    // Wall feedback submitted
    const wofRes = await fetch(`${baseUrl}/api/wall-of-fame`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.12" },
      body: JSON.stringify({
        name: "TEST Reviewer",
        business: "Mohali Clinic",
        city: "Mohali",
        rating: 5,
        shortText: "Fast turnaround and very responsive team!",
        consent: true,
      }),
    });
    assert.equal(wofRes.status, 201);

    await Promise.allSettled(waitPromises);
    const events = mem.getFunnelEventsForTest();
    const names = events.map((e) => e.eventName);

    assert.ok(names.includes("bruno_opened"));
    assert.ok(names.includes("bruno_quick_button"));
    assert.ok(names.includes("draft_started"));
    assert.ok(names.includes("draft_completed"));
    assert.ok(names.includes("draft_lead_submitted"));
    assert.ok(names.includes("wall_feedback_submitted"));

    const brOpenedEvt = events.find((e) => e.eventName === "bruno_opened");
    assert.equal(brOpenedEvt?.page, "/orders");
    const brBtnEvt = events.find((e) => e.eventName === "bruno_quick_button");
    assert.equal(brBtnEvt?.refId, "redacted");
  } finally {
    Object.assign(funnelDeps, origFunnelDeps);
    Object.assign(siteDraftDeps, origSiteDeps);
    Object.assign(wallOfFameDeps, origWofDeps);
    if (origKey === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = origKey;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("POST /api/visitor-signals enforces strict schema (rejects PII), stores track + consent-gated needsTags, and funnel hides < 20 visitors", async () => {
  const origFunnelDeps = { ...funnelDeps };
  const mem = new MemStorage();
  const waitPromises: Promise<unknown>[] = [];
  funnelDeps.storage = mem;
  funnelDeps.waitUntilFn = (p) => waitPromises.push(p);

  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json());
  registerFunnelRoutes(app);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;

  try {
    // Reject extra contact/PII fields such as phone, email, or name
    const piiAttempt = await fetch(`${baseUrl}/api/visitor-signals`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionHash: "sess_hash_12345678",
        ageBand: "46_to_60",
        phone: "9876543210",
      }),
    });
    assert.equal(piiAttempt.status, 400);

    // Unconsented signal ignores needsTags even if passed, while storing non-PII track context
    const sigNoConsent = await fetch(`${baseUrl}/api/visitor-signals`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionHash: "sess_hash_unconsented",
        ageBand: "46_to_60",
        businessType: "Dental clinic",
        city: "Mohali",
        workStyle: "call",
        needsTags: ["New website"],
        consent: false,
      }),
    });
    assert.equal(sigNoConsent.status, 200);
    const sigJson1: any = await sigNoConsent.json();
    assert.equal(sigJson1.track, "trust_talk");
    const saved1 = await mem.getVisitorSignalBySessionHash("sess_hash_unconsented");
    assert.equal(saved1?.track, "trust_talk");
    assert.equal(saved1?.ageBand, "46_to_60");
    assert.equal(saved1?.workStyle, "call");
    assert.deepEqual(saved1?.needsTags, []);
    assert.equal(saved1?.consentAt, null);

    // Consented signal preserves needsTags & consentAt
    const sigWithConsent = await fetch(`${baseUrl}/api/visitor-signals`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionHash: "sess_hash_consented_1",
        ageBand: "under_30",
        businessType: "Cafe",
        city: "Chandigarh",
        workStyle: "chat",
        needsTags: ["Google visibility", "WhatsApp replies"],
        consent: true,
      }),
    });
    assert.equal(sigWithConsent.status, 200);
    const saved2 = await mem.getVisitorSignalBySessionHash("sess_hash_consented_1");
    assert.equal(saved2?.track, "fast_visual");
    assert.deepEqual(saved2?.needsTags, ["Google visibility", "WhatsApp replies"]);
    assert.ok(saved2?.consentAt instanceof Date);

    // Segmented funnel saves track, ageBand, workStyle
    const segFunnel = await fetch(`${baseUrl}/api/funnel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventName: "order_started",
        page: "/orders",
        track: "trust_talk",
        ageBand: "46_to_60",
        workStyle: "call",
      }),
    });
    assert.equal(segFunnel.status, 204);
    await Promise.allSettled(waitPromises);
    const ev = mem.getFunnelEventsForTest().find((e) => e.eventName === "order_started");
    assert.equal(ev?.track, "trust_talk");
    assert.equal(ev?.ageBand, "46_to_60");
    assert.equal(ev?.workStyle, "call");

    // Privacy threshold: < 20 visitors hidden, >= 20 visitors visible
    const thresholdRows = applyFunnelPrivacyThreshold([
      { key: "fast_visual", label: "Fast and visual", visitors: 20, conversions: 4 },
      { key: "trust_talk", label: "Trust and talk", visitors: 19, conversions: 2 },
    ]);
    assert.equal(thresholdRows[0].hidden, false);
    assert.equal(thresholdRows[0].visitors, 20);
    assert.equal(thresholdRows[0].conversions, 4);
    assert.equal(thresholdRows[0].conversionRatePct, 20);
    assert.equal(thresholdRows[1].hidden, true);
    assert.equal(thresholdRows[1].visitors, null);
    assert.equal(thresholdRows[1].conversions, null);
    assert.equal(thresholdRows[1].conversionRatePct, null);

    // summarizeSegmentedFunnelFromData hides small groups while counting >= 20 groups
    const manySignals = [
      ...Array.from({ length: 22 }, () => ({ track: "fast_visual", ageBand: "under_30" })),
      ...Array.from({ length: 5 }, () => ({ track: "trust_talk", ageBand: "over_60" })),
    ];
    const summary = summarizeSegmentedFunnelFromData(
      [
        { eventName: "order_started", track: "fast_visual", ageBand: "under_30" },
        { eventName: "order_started", track: "trust_talk", ageBand: "over_60" },
      ],
      manySignals
    );
    const fastCohort = summary.byTrack.find((r) => r.key === "fast_visual");
    const trustCohort = summary.byTrack.find((r) => r.key === "trust_talk");
    assert.equal(fastCohort?.hidden, false);
    assert.equal(fastCohort?.visitors, 22);
    assert.equal(trustCohort?.hidden, true);
    assert.equal(trustCohort?.visitors, null);
    const under30Cohort = summary.byAgeBand.find((r) => r.key === "under_30");
    const over60Cohort = summary.byAgeBand.find((r) => r.key === "over_60");
    assert.equal(under30Cohort?.hidden, false);
    assert.equal(over60Cohort?.hidden, true);
  } finally {
    Object.assign(funnelDeps, origFunnelDeps);
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

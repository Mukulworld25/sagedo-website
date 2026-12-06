import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import { funnelDeps, registerFunnelRoutes } from "./funnel.js";
import { registerSiteDraftRoutes, createSiteDraftLimiter, siteDraftDeps } from "./site-draft.js";
import { registerWallOfFameRoutes, wallOfFameDeps } from "./wall-of-fame.js";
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

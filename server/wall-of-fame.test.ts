import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import { MemStorage } from "./memStorage.js";
import { createWallOfFameLimiter, registerWallOfFameRoutes, wallOfFameDeps } from "./wall-of-fame.js";

function createTestServer(maxPerIp = 5) {
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  registerWallOfFameRoutes(app, createWallOfFameLimiter(maxPerIp));
  return http.createServer(app);
}

async function withWallServer(
  run: (baseUrl: string, mem: MemStorage, telegramAlerts: string[]) => Promise<void>,
  maxPerIp = 5
) {
  const origDeps = { ...wallOfFameDeps };
  const mem = new MemStorage();
  const alerts: string[] = [];
  const waitPromises: Promise<unknown>[] = [];

  wallOfFameDeps.storage = mem;
  wallOfFameDeps.timeoutMs = 250;
  wallOfFameDeps.sendAdminTelegramAlert = async (text: string) => {
    alerts.push(text);
  };
  wallOfFameDeps.waitUntilFn = ((p: Promise<unknown>) => {
    waitPromises.push(p);
  }) as any;

  const server = createTestServer(maxPerIp);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    await run(baseUrl, mem, alerts);
    await Promise.allSettled(waitPromises);
  } finally {
    Object.assign(wallOfFameDeps, origDeps);
    server.close();
  }
}

test("GET /api/wall-of-fame returns empty array initially with no-store cache", async () => {
  await withWallServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/wall-of-fame`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("cache-control"), "no-store");
    const json: any = await res.json();
    assert.deepEqual(json.entries, []);
  });
});

test("POST /api/wall-of-fame rejects missing consent, honeypot spam, and invalid lengths", async () => {
  await withWallServer(async (baseUrl) => {
    const noConsent = await fetch(`${baseUrl}/api/wall-of-fame`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Asha Mehta",
        role: "Founder",
        business: "Mehta Dental Care",
        city: "Mohali",
        rating: 5,
        shortText: "Delivered our site and booking workflow smoothly in two days.",
        consent: false,
      }),
    });
    assert.equal(noConsent.status, 400);

    const honeypot = await fetch(`${baseUrl}/api/wall-of-fame`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Bot Sender",
        business: "Spam Corp",
        city: "Delhi",
        rating: 5,
        shortText: "Great service here from team.",
        consent: true,
        website: "https://spam.example.com",
      }),
    });
    assert.equal(honeypot.status, 400);

    const tooShort = await fetch(`${baseUrl}/api/wall-of-fame`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Raj",
        business: "Raj Works",
        city: "Pune",
        rating: 5,
        shortText: "Too short",
        consent: true,
      }),
    });
    assert.equal(tooShort.status, 400);
  }, 10);
});

test("POST /api/wall-of-fame forces approved=false even if payload claims approved=true, notifies Telegram, and stays hidden until approved", async () => {
  await withWallServer(async (baseUrl, mem, alerts) => {
    const res = await fetch(`${baseUrl}/api/wall-of-fame`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Rohan Verma",
        role: "Director",
        business: "Verma Precision",
        city: "Chandigarh",
        rating: 5,
        shortText: "SAGEDO fixed our Google listing and inquiry speed within 24 hours.",
        consent: true,
        approved: true,
        orderValue: 99999,
      }),
    });
    assert.equal(res.status, 201);
    const created: any = await res.json();
    assert.equal(created.success, true);
    assert.equal(created.approved, false);
    assert.ok(created.id);

    // Still hidden before approval
    const beforeApprove: any = await (await fetch(`${baseUrl}/api/wall-of-fame`)).json();
    assert.equal(beforeApprove.entries.length, 0);

    // Approve in storage
    assert.equal(mem.approveWallOfFameEntryForTest(created.id), true);

    const afterApprove: any = await (await fetch(`${baseUrl}/api/wall-of-fame`)).json();
    assert.equal(afterApprove.entries.length, 1);
    assert.equal(afterApprove.entries[0].name, "Rohan Verma");
    assert.equal(afterApprove.entries[0].role, "Director");
    assert.equal(afterApprove.entries[0].business, "Verma Precision");
    assert.equal(afterApprove.entries[0].city, "Chandigarh");
    assert.equal(afterApprove.entries[0].rating, 5);
    assert.equal(afterApprove.entries[0].photoFree, true);
    assert.equal("orderValue" in afterApprove.entries[0], false);
    assert.equal("approved" in afterApprove.entries[0], false);

    // Give microtask/waitUntil a tick to finish Telegram alert
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(alerts.length, 1);
    assert.ok(alerts[0].includes("Verma Precision"));
  });
});

test("POST /api/wall-of-fame enforces per-IP rate limit", async () => {
  await withWallServer(async (baseUrl) => {
    const validPayload = {
      name: "Neha Sharma",
      business: "Sharma Bakers",
      city: "Ludhiana",
      rating: 5,
      shortText: "Very clean landing page and instant WhatsApp setup for our bakery.",
      consent: true,
    };

    const first = await fetch(`${baseUrl}/api/wall-of-fame`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validPayload),
    });
    assert.equal(first.status, 201);

    const second = await fetch(`${baseUrl}/api/wall-of-fame`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validPayload),
    });
    assert.equal(second.status, 201);

    const third = await fetch(`${baseUrl}/api/wall-of-fame`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validPayload),
    });
    assert.equal(third.status, 429);
  }, 2);
});

import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { Readable } from "node:stream";
import { freeDemoNotificationDeps } from "./routes.js";
import vercelHandler from "../api/index.js";

test("POST /api/free-demo responds 200 in under 2s when email is slow, Telegram fails, and webhook is unreachable", async () => {
  const originalDeps = { ...freeDemoNotificationDeps };
  const originalWebhook = process.env.LEAD_ALERT_WEBHOOK_URL;
  process.env.LEAD_ALERT_WEBHOOK_URL = "http://127.0.0.1:59998/unreachable-webhook";

  const waitUntilPromises: Promise<unknown>[] = [];
  const capturedLogs: string[] = [];
  const origErr = console.error;
  const origLog = console.log;
  console.error = (...args: any[]) => capturedLogs.push(args.map(String).join(" "));
  console.log = (...args: any[]) => capturedLogs.push(args.map(String).join(" "));

  freeDemoNotificationDeps.timeoutMs = 200; // Fast timeout simulation for unit test speed (<2s total)
  freeDemoNotificationDeps.sendContactEmail = () =>
    new Promise((resolve) => setTimeout(resolve, 5000));
  freeDemoNotificationDeps.sendAdminTelegramAlert = async () => {
    throw new Error("TelegramDownError");
  };
  freeDemoNotificationDeps.fetchFn = (async () => {
    throw new Error("ECONNREFUSED");
  }) as any;
  freeDemoNotificationDeps.waitUntilFn = ((p: Promise<unknown>) => {
    waitUntilPromises.push(p);
  }) as any;

  const server = http.createServer((req, res) => {
    void vercelHandler(req, res);
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const t0 = Date.now();
    const res = await fetch(`${baseUrl}/api/free-demo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "SecretLeadPerson",
        business_name: "PrivateBizCo",
        city: "Mohali",
        whatsapp: "9999999999",
        email: "private-lead@example.com",
        consent: true,
      }),
    });
    const elapsedMs = Date.now() - t0;
    const json: any = await res.json();

    assert.equal(res.status, 200);
    assert.equal(json.success, true);
    assert.ok(json.requestId, "response must include requestId");
    assert.ok(elapsedMs < 2000, `expected <2000ms response, took ${elapsedMs}ms`);
    assert.equal(waitUntilPromises.length, 1, "waitUntil must receive background notifications promise");

    await Promise.allSettled(waitUntilPromises);

    const joined = capturedLogs.join("\n");
    assert.ok(joined.includes(json.requestId), "logs must include requestId");
    assert.ok(joined.includes('"step":"email"'), "logs must record slow email timeout step");
    assert.ok(joined.includes('"step":"telegram"'), "logs must record failing telegram step");
    assert.ok(joined.includes('"step":"webhook"'), "logs must record failing webhook step");
    assert.ok(!joined.includes("SecretLeadPerson"), "logs must NOT leak name");
    assert.ok(!joined.includes("PrivateBizCo"), "logs must NOT leak business_name");
    assert.ok(!joined.includes("9999999999"), "logs must NOT leak whatsapp");
    assert.ok(!joined.includes("private-lead@example.com"), "logs must NOT leak email");
  } finally {
    console.error = origErr;
    console.log = origLog;
    Object.assign(freeDemoNotificationDeps, originalDeps);
    if (originalWebhook === undefined) delete process.env.LEAD_ALERT_WEBHOOK_URL;
    else process.env.LEAD_ALERT_WEBHOOK_URL = originalWebhook;
    server.close();
  }
});

test("Vercel handler handles pre-parsed string JSON body with readableEnded=true cleanly", async () => {
  const req: any = Readable.from([]);
  req.method = "POST";
  req.url = "/api/free-demo";
  req.socket = { remoteAddress: "127.0.0.1" };
  req.connection = req.socket;
  req.headers = {
    "content-type": "application/json",
    "x-forwarded-proto": "https",
    host: "sagedo.in",
  };
  req.body = JSON.stringify({
    name: "",
    business_name: "Biz",
    city: "Mohali",
    whatsapp: "9999999999",
    consent: true,
  });

  let statusCode = 0;
  let rawBody = "";
  const headers: Record<string, any> = {};
  const res: any = {
    headersSent: false,
    statusCode: 200,
    setHeader(k: string, v: any) {
      headers[k.toLowerCase()] = v;
    },
    getHeader(k: string) {
      return headers[k.toLowerCase()];
    },
    removeHeader(k: string) {
      delete headers[k.toLowerCase()];
    },
    status(c: number) {
      statusCode = c;
      this.statusCode = c;
      return this;
    },
    end(chunk?: any) {
      this.headersSent = true;
      if (!statusCode) statusCode = this.statusCode;
      if (chunk) rawBody += chunk.toString();
      this._onFinish?.();
    },
    once(ev: string, fn: () => void) {
      if (ev === "finish") this._onFinish = fn;
    },
    emit() {},
  };

  await vercelHandler(req, res);
  assert.equal(statusCode, 400);
  assert.match(rawBody, /Name is required/);
});

test("POST /api/free-demo accepts bruno_popup lead with email and forwards transcript to Telegram", async () => {
  const originalDeps = { ...freeDemoNotificationDeps };
  const waitUntilPromises: Promise<unknown>[] = [];
  let telegramText = "";

  freeDemoNotificationDeps.timeoutMs = 500;
  freeDemoNotificationDeps.sendContactEmail = async () => ({ success: true } as any);
  freeDemoNotificationDeps.sendAdminTelegramAlert = async (text: string) => {
    telegramText = text;
  };
  freeDemoNotificationDeps.waitUntilFn = ((p: Promise<unknown>) => {
    waitUntilPromises.push(p);
  }) as any;

  const server = http.createServer((req, res) => {
    void vercelHandler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };

  try {
    const res = await fetch(`http://127.0.0.1:${addr.port}/api/free-demo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "TEST BRUNO4",
        business_name: "Dental Clinic",
        city: "Mohali",
        whatsapp: "",
        email: "test-bruno4@example.com",
        interests: ["Get found on Google", "First-time founder"],
        note: "Visitor: Get found on Google\nBruno: SEO Fix costs Rs 499.",
        consent: true,
        utm_source: "bruno_popup",
      }),
    });
    const json: any = await res.json();
    assert.equal(res.status, 200);
    assert.equal(json.success, true);

    await Promise.allSettled(waitUntilPromises);
    assert.ok(telegramText.includes("BRUNO CHAT LEAD"));
    assert.ok(telegramText.includes("test-bruno4@example.com"));
    assert.ok(telegramText.includes("Transcript:"));
  } finally {
    Object.assign(freeDemoNotificationDeps, originalDeps);
    server.close();
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import express from "express";
import {
  BrunoBrain,
  callOpenRouterPinnedModels,
  PINNED_OPENROUTER_MODELS,
  PINNED_PER_MODEL_TIMEOUT_MS,
  PINNED_TOTAL_BUDGET_MS,
} from "./bruno.js";
import { REQUIRED_HEALTH_ENV_KEYS, HEALTH_CHECK_ENV_KEYS } from "./app.js";
import {
  MOBILE_CHAT_IP_MAX_REQUESTS,
  MOBILE_CHAT_MAX_INPUT_CHARS,
  MOBILE_VOICE_MAX_INPUT_CHARS,
  registerMobileChatRoutes,
} from "./mobile-chat.js";
import {
  ALLOWED_CLIENT_VITE_VARS,
  auditClientViteEnvUsage,
  findDisallowedViteEnvReadsInSource,
} from "../scripts/check-client-env.mjs";

async function withMobileChatServer<T>(
  run: (baseUrl: string) => Promise<T>
): Promise<T> {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json());
  registerMobileChatRoutes(app);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    return await run(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test("POST /api/mobile/chat succeeds via OpenRouter primary pinned model with exact response shape", async () => {
  const origOpenRouter = process.env.OPENROUTER_API_KEY;
  const origGemini = process.env.GEMINI_API_KEY;
  process.env.OPENROUTER_API_KEY = "or-mobile-test";
  delete process.env.GEMINI_API_KEY;
  BrunoBrain.resetForTests();

  const capturedBodies: any[] = [];
  BrunoBrain.setTestHooks({
    fetchFn: async (_url, init) => {
      capturedBodies.push(JSON.parse(String(init?.body || "{}")));
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: "Start with **SAGEDO SEO Fix (Rs 499)** to audit and fix your Google visibility.",
              },
            },
          ],
        }),
        { status: 200 }
      );
    },
  });

  try {
    await withMobileChatServer(async (baseUrl) => {
      const resp = await fetch(`${baseUrl}/api/mobile/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "How can I rank faster on Google?",
          history: [
            { role: "user", text: "Hello" },
            { role: "model", text: "Hi, I am Sage from SAGEDO." },
          ],
          mode: "thinking",
          location: { latitude: 30.69, longitude: 76.72 },
          userPrefs: { name: "Rohan", persona: "business", tone: "direct" },
        }),
      });

      assert.equal(resp.status, 200);
      assert.equal(resp.headers.get("x-chat-source"), "openrouter");
      const json: any = await resp.json();

      // Exact Play Store response-shape snapshot: strictly { text, groundingMetadata: null }
      assert.deepEqual(Object.keys(json).sort(), ["groundingMetadata", "text"]);
      assert.equal(typeof json.text, "string");
      assert.ok(json.text.includes("Rs 499"));
      assert.equal(json.groundingMetadata, null);

      assert.equal(capturedBodies.length, 1);
      assert.equal(capturedBodies[0].model, PINNED_OPENROUTER_MODELS[0]);
      assert.deepEqual(capturedBodies[0].reasoning, { effort: "none" });
      assert.deepEqual(capturedBodies[0].provider, { data_collection: "deny" });
      assert.equal(capturedBodies[0].max_tokens, 500);
      assert.equal(capturedBodies[0].messages[0].role, "system");
      assert.ok(capturedBodies[0].messages[0].content.includes("User: Rohan."));
      assert.equal(capturedBodies[0].messages[2].role, "assistant");
    });
  } finally {
    BrunoBrain.resetForTests();
    if (origOpenRouter === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = origOpenRouter;
    if (origGemini !== undefined) process.env.GEMINI_API_KEY = origGemini;
  }
});

test("POST /api/mobile/chat falls through pinned models and returns 200 canned reply on upstream failure (never 5xx)", async () => {
  const origOpenRouter = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = "or-mobile-test";
  BrunoBrain.resetForTests();

  const attemptedModels: string[] = [];
  let mode: "recover_on_third" | "all_fail" = "recover_on_third";

  BrunoBrain.setTestHooks({
    fetchFn: async (_url, init) => {
      const body = JSON.parse(String(init?.body || "{}"));
      attemptedModels.push(body.model);
      if (mode === "recover_on_third" && body.model === PINNED_OPENROUTER_MODELS[2]) {
        return new Response(
          JSON.stringify({ choices: [{ message: { content: "Recovered via third pinned model." } }] }),
          { status: 200 }
        );
      }
      return new Response("upstream error", { status: 503 });
    },
  });

  try {
    await withMobileChatServer(async (baseUrl) => {
      // 1. Primary and second fail -> third pinned model succeeds
      const recovered = await fetch(`${baseUrl}/api/mobile/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.10" },
        body: JSON.stringify({ message: "Need SEO help" }),
      });
      assert.equal(recovered.status, 200);
      assert.equal(recovered.headers.get("x-chat-source"), "openrouter");
      const recoveredJson: any = await recovered.json();
      assert.deepEqual(Object.keys(recoveredJson).sort(), ["groundingMetadata", "text"]);
      assert.equal(recoveredJson.text, "Recovered via third pinned model.");
      assert.deepEqual(attemptedModels, [...PINNED_OPENROUTER_MODELS]);

      // 2. All three fail -> HTTP 200 friendly fallback (never 5xx)
      mode = "all_fail";
      attemptedModels.length = 0;
      const failed = await fetch(`${baseUrl}/api/mobile/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.11" },
        body: JSON.stringify({ message: "What does SEO cost?" }),
      });
      assert.equal(failed.status, 200);
      assert.equal(failed.headers.get("x-chat-source"), "fallback");
      const failedJson: any = await failed.json();
      assert.deepEqual(Object.keys(failedJson).sort(), ["groundingMetadata", "text"]);
      assert.equal(failedJson.groundingMetadata, null);
      assert.match(failedJson.text, /Rs 499/);
      assert.deepEqual(attemptedModels, [...PINNED_OPENROUTER_MODELS]);

      // 3. Missing OPENROUTER_API_KEY -> HTTP 200 friendly fallback (never 503/500)
      delete process.env.OPENROUTER_API_KEY;
      const noKey = await fetch(`${baseUrl}/api/mobile/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.12" },
        body: JSON.stringify({ message: "hi" }),
      });
      assert.equal(noKey.status, 200);
      assert.equal(noKey.headers.get("x-chat-source"), "fallback");
      const noKeyJson: any = await noKey.json();
      assert.deepEqual(Object.keys(noKeyJson).sort(), ["groundingMetadata", "text"]);
      assert.equal(noKeyJson.groundingMetadata, null);
    });
  } finally {
    BrunoBrain.resetForTests();
    if (origOpenRouter === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = origOpenRouter;
  }
});

test("callOpenRouterPinnedModels enforces 5s per-model and 8s total timeout budgets", async () => {
  const origOpenRouter = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = "or-mobile-test";

  assert.equal(PINNED_PER_MODEL_TIMEOUT_MS, 5000);
  assert.equal(PINNED_TOTAL_BUDGET_MS, 8000);
  assert.deepEqual([...PINNED_OPENROUTER_MODELS], [
    "~z-ai/glm-flash-latest",
    "openai/gpt-4.1-nano",
    "mistralai/mistral-small-2603",
  ]);

  let fakeNow = 10_000;
  let calls = 0;

  try {
    const res = await callOpenRouterPinnedModels({
      messages: [{ role: "user", content: "hello" }],
      nowFn: () => fakeNow,
      fetchFn: async () => {
        calls += 1;
        // First model consumes 4.5s, second model consumes 3.4s -> total 7.9s -> remaining <= 150ms blocks 3rd model
        fakeNow += calls === 1 ? 4500 : 3400;
        return new Response("timeout", { status: 504 });
      },
    });
    assert.equal(calls, 2);
    assert.equal(res.source, "fallback");
    assert.equal(res.text, null);
  } finally {
    if (origOpenRouter === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = origOpenRouter;
  }
});

test("POST /api/mobile/chat rejects bad/oversized inputs with 400 and enforces per-IP rate limit 429", async () => {
  const origOpenRouter = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = "or-mobile-test";
  BrunoBrain.resetForTests();
  BrunoBrain.setTestHooks({
    fetchFn: async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: "OK" } }] }), { status: 200 }),
  });

  try {
    await withMobileChatServer(async (baseUrl) => {
      const badPayloads = [
        {},
        { message: "   " },
        { message: 12345 },
        { message: "hi", history: "not-an-array" },
        { message: "x".repeat(MOBILE_CHAT_MAX_INPUT_CHARS + 1) },
      ];

      for (const payload of badPayloads) {
        const res = await fetch(`${baseUrl}/api/mobile/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.50" },
          body: JSON.stringify(payload),
        });
        assert.equal(res.status, 400);
      }

      // Per-IP rate limit: allow MOBILE_CHAT_IP_MAX_REQUESTS from same IP, reject next with 429
      for (let i = 0; i < MOBILE_CHAT_IP_MAX_REQUESTS; i++) {
        const ok = await fetch(`${baseUrl}/api/mobile/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.99" },
          body: JSON.stringify({ message: `ping ${i}` }),
        });
        assert.equal(ok.status, 200);
      }

      const limited = await fetch(`${baseUrl}/api/mobile/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.99" },
        body: JSON.stringify({ message: "one too many" }),
      });
      assert.equal(limited.status, 429);
      const limitedJson: any = await limited.json();
      assert.equal(limitedJson.groundingMetadata, null);
      assert.match(limitedJson.text, /\+91 6284925684/);

      // Different IP still works
      const otherIp = await fetch(`${baseUrl}/api/mobile/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.100" },
        body: JSON.stringify({ message: "hello from another user" }),
      });
      assert.equal(otherIp.status, 200);
    });
  } finally {
    BrunoBrain.resetForTests();
    if (origOpenRouter === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = origOpenRouter;
  }
});

test("GEMINI_API_KEY is removed from /api/health required and reported env keys", () => {
  assert.ok(!REQUIRED_HEALTH_ENV_KEYS.includes("GEMINI_API_KEY" as any));
  assert.ok(!HEALTH_CHECK_ENV_KEYS.includes("GEMINI_API_KEY" as any));
});

test("POST /api/mobile/voice succeeds via OpenRouter pinned models and strips Markdown for speech", async () => {
  const origOpenRouter = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = "or-voice-test";
  BrunoBrain.resetForTests();

  const capturedBodies: any[] = [];
  BrunoBrain.setTestHooks({
    fetchFn: async (_url, init) => {
      capturedBodies.push(JSON.parse(String(init?.body || "{}")));
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: "**SEO Fix** starts at Rs 499 — message us on WhatsApp.",
              },
            },
          ],
        }),
        { status: 200 }
      );
    },
  });

  try {
    await withMobileChatServer(async (baseUrl) => {
      const resp = await fetch(`${baseUrl}/api/mobile/voice`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.150" },
        body: JSON.stringify({
          transcript: "What does SEO Fix cost?",
          history: [{ role: "user", text: "Hi Sage" }],
        }),
      });
      assert.equal(resp.status, 200);
      assert.equal(resp.headers.get("x-voice-source"), "openrouter");
      const json: any = await resp.json();
      assert.equal(json.source, "openrouter");
      assert.equal(json.groundingMetadata, null);
      assert.equal(json.reply, json.transcription);
      assert.equal(json.reply, json.text);
      assert.ok(!json.reply.includes("**"));
      assert.ok(!json.reply.includes("\u2014"));
      assert.match(json.reply, /SEO Fix starts at Rs 499/);
      assert.equal(capturedBodies[0].model, PINNED_OPENROUTER_MODELS[0]);
      assert.equal(capturedBodies[0].max_tokens, 220);
    });
  } finally {
    BrunoBrain.resetForTests();
    if (origOpenRouter === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = origOpenRouter;
  }
});

test("POST /api/mobile/voice returns 200 fallback on upstream error, 400 on bad input, and 429 on rate limit", async () => {
  const origOpenRouter = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = "or-voice-test";
  BrunoBrain.resetForTests();

  let failUpstream = true;
  BrunoBrain.setTestHooks({
    fetchFn: async () => {
      if (failUpstream) return new Response("down", { status: 502 });
      return new Response(JSON.stringify({ choices: [{ message: { content: "Ready." } }] }), { status: 200 });
    },
  });

  try {
    await withMobileChatServer(async (baseUrl) => {
      // 1. Upstream failure -> HTTP 200 friendly fallback (never 5xx)
      const fallbackRes = await fetch(`${baseUrl}/api/mobile/voice`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.151" },
        body: JSON.stringify({ transcript: "Tell me pricing" }),
      });
      assert.equal(fallbackRes.status, 200);
      assert.equal(fallbackRes.headers.get("x-voice-source"), "fallback");
      const fallbackJson: any = await fallbackRes.json();
      assert.equal(fallbackJson.source, "fallback");
      assert.match(fallbackJson.reply, /Rs 499/);

      // 2. Bad inputs -> 400
      for (const bad of [{}, { transcript: "  " }, { transcript: 99 }, { transcript: "hi", history: "bad" }, { transcript: "x".repeat(MOBILE_VOICE_MAX_INPUT_CHARS + 1) }]) {
        const badRes = await fetch(`${baseUrl}/api/mobile/voice`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.152" },
          body: JSON.stringify(bad),
        });
        assert.equal(badRes.status, 400);
      }

      // 3. Rate limit -> 429 after 20 req / 10min per IP
      failUpstream = false;
      for (let i = 0; i < MOBILE_CHAT_IP_MAX_REQUESTS; i++) {
        const ok = await fetch(`${baseUrl}/api/mobile/voice`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.153" },
          body: JSON.stringify({ transcript: `voice ping ${i}` }),
        });
        assert.equal(ok.status, 200);
      }
      const rateLimited = await fetch(`${baseUrl}/api/mobile/voice`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.153" },
        body: JSON.stringify({ transcript: "voice over limit" }),
      });
      assert.equal(rateLimited.status, 429);
    });
  } finally {
    BrunoBrain.resetForTests();
    if (origOpenRouter === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = origOpenRouter;
  }
});

test("Client bundle only reads allowlisted import.meta.env.VITE_* vars and has no Gemini SDK dependencies", () => {
  const report = auditClientViteEnvUsage(process.cwd());
  assert.ok(report.filesScanned > 10);
  assert.deepEqual(report.violations, []);
  for (const read of report.allowedReads) {
    assert.ok(ALLOWED_CLIENT_VITE_VARS.has(read.varName));
  }

  // Verify the guard catches any accidental client secret leak like VITE_GEMINI_API_KEY
  const caught = findDisallowedViteEnvReadsInSource(
    "const k = import.meta.env.VITE_GEMINI_API_KEY || '';",
    "client/src/fake.tsx"
  );
  assert.deepEqual(caught, [{ file: "client/src/fake.tsx", varName: "VITE_GEMINI_API_KEY" }]);

  // Verify @google/genai and @google/generative-ai are removed from package.json
  const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8"));
  assert.equal(pkg.dependencies?.["@google/genai"], undefined);
  assert.equal(pkg.dependencies?.["@google/generative-ai"], undefined);

  // Verify consent-first Clarity gating, /feedback noindex & sitemap removal, and /wall-of-fame honesty
  assert.ok(ALLOWED_CLIENT_VITE_VARS.has("VITE_CLARITY_ID"));
  const analyticsSrc = fs.readFileSync(path.join(process.cwd(), "client/src/hooks/useAnalytics.tsx"), "utf8");
  assert.ok(analyticsSrc.includes("scheduleClarityDeferred"));
  assert.ok(analyticsSrc.includes("hasAnalyticsConsent()"));
  assert.ok(analyticsSrc.includes("requestIdleCallback"));

  const vercelJson = fs.readFileSync(path.join(process.cwd(), "vercel.json"), "utf8");
  assert.ok(vercelJson.includes("clarity.ms"));

  const sitemapXml = fs.readFileSync(path.join(process.cwd(), "client/public/sitemap.xml"), "utf8");
  assert.ok(!sitemapXml.includes("https://sagedo.in/feedback</loc>"));
  assert.ok(sitemapXml.includes("https://sagedo.in/wall-of-fame</loc>"));
  assert.ok(sitemapXml.includes("https://sagedo.in/partners</loc>"));

  const feedbackPage = fs.readFileSync(path.join(process.cwd(), "client/src/pages/Feedback.tsx"), "utf8");
  assert.match(feedbackPage, /<SeoHead[\s\S]*noindex/);
});

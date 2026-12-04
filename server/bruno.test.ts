import test from "node:test";
import assert from "node:assert/strict";
import { BrunoBrain, pickNewestFlashModel } from "./bruno.js";

test("pickNewestFlashModel selects newest stable flash text model with generateContent", () => {
  const picked = pickNewestFlashModel([
    { name: "models/gemini-1.5-flash", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-2.5-pro", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-2.5-flash-image", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-2.5-flash-preview-tts", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-2.5-flash-lite", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-2.5-flash", supportedGenerationMethods: ["generateContent", "countTokens"] },
    { name: "models/gemini-3.0-flash", supportedGenerationMethods: ["embedContent"] },
  ]);

  assert.equal(picked, "gemini-2.5-flash");
});

test("BrunoBrain calls ListModels once per cold start and caches the selected model", async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-mock-key";
  BrunoBrain.resetForTests();

  let listCalls = 0;
  const modelsUsed: string[] = [];

  BrunoBrain.setTestHooks({
    fetchFn: async () => {
      listCalls += 1;
      return new Response(
        JSON.stringify({
          models: [
            { name: "models/gemini-2.0-flash", supportedGenerationMethods: ["generateContent"] },
            { name: "models/gemini-2.5-flash", supportedGenerationMethods: ["generateContent"] },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    },
    generateFn: async ({ model, message }) => {
      modelsUsed.push(model);
      return `CRM starts at Rs 30,000 for ${message}`;
    },
  });

  try {
    const first = await BrunoBrain.processMessage(undefined, "What does a CRM cost?");
    const second = await BrunoBrain.processMessage(undefined, "Tell me about timelines");

    assert.equal(listCalls, 1);
    assert.deepEqual(modelsUsed, ["gemini-2.5-flash", "gemini-2.5-flash"]);
    assert.match(first.text, /30,000/);
    assert.match(second.text, /timelines/);
  } finally {
    BrunoBrain.resetForTests();
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
  }
});

test("BrunoBrain falls back cleanly and logs error type when ListModels fails", async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-mock-key";
  BrunoBrain.resetForTests();

  const errorsLogged: any[] = [];
  const origErr = console.error;
  console.error = (...args: any[]) => errorsLogged.push(args);

  BrunoBrain.setTestHooks({
    fetchFn: async () => new Response("upstream failure", { status: 503 }),
  });

  try {
    const res = await BrunoBrain.processMessage(undefined, "What does a CRM cost?");
    assert.match(res.text, /30,000/);
    assert.ok(errorsLogged.some((entry) => JSON.stringify(entry).includes("HTTP_503")));
  } finally {
    console.error = origErr;
    BrunoBrain.resetForTests();
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
  }
});

test("BrunoBrain falls back cleanly and logs error type when Gemini generation throws", async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-mock-key";
  BrunoBrain.resetForTests();

  const errorsLogged: any[] = [];
  const origErr = console.error;
  console.error = (...args: any[]) => errorsLogged.push(args);

  BrunoBrain.setTestHooks({
    fetchFn: async () =>
      new Response(
        JSON.stringify({
          models: [{ name: "models/gemini-2.5-flash", supportedGenerationMethods: ["generateContent"] }],
        }),
        { status: 200 }
      ),
    generateFn: async () => {
      const err: any = new Error("Model quota exceeded");
      err.name = "QuotaExceededError";
      throw err;
    },
  });

  try {
    const res = await BrunoBrain.processMessage(undefined, "hi");
    assert.match(res.text, /Namaste/);
    assert.ok(errorsLogged.some((entry) => JSON.stringify(entry).includes("QuotaExceededError")));
  } finally {
    console.error = origErr;
    BrunoBrain.resetForTests();
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
  }
});

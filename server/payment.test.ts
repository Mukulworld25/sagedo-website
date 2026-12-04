import test from "node:test";
import assert from "node:assert/strict";
import { formatRazorpayError } from "./payment.js";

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

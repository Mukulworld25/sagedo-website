import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  AVAILABILITY_CONFIG,
  addWorkingDays,
  classifyOrderWorkBucket,
  computeAvailability,
  isPaidOrderInProgress,
} from "../shared/availability.js";
import { PACKAGE_CHECKLISTS } from "../shared/orderWorkflow.js";
import { MemStorage } from "./memStorage.js";

test("Availability config matches Run 18 spec and computes honest dates", () => {
  assert.equal(AVAILABILITY_CONFIG.shortProjectsPerWeek, 4);
  assert.equal(AVAILABILITY_CONFIG.buildMinDays, 15);
  assert.equal(AVAILABILITY_CONFIG.buildMaxDays, 20);
  assert.equal(AVAILABILITY_CONFIG.earliestStartWorkingDays, 2);

  // Friday 2026-12-18 10:00 IST -> +2 working days skips Sat/Sun -> Tue 2026-12-22
  const friday = new Date("2026-12-18T04:30:00.000Z");
  const plus2 = addWorkingDays(friday, 2);
  assert.equal(plus2.toISOString().slice(0, 10), "2026-12-22");

  // 0 orders -> earliest start = 2 working days
  const empty = computeAvailability({
    activeShortOrders: 0,
    activeBuildOrders: 0,
    now: friday,
  });
  assert.equal(empty.nextStartShort.workingDaysFromNow, 2);
  assert.equal(empty.nextStartBuild.workingDaysFromNow, 2);
  assert.equal(empty.buildDurationRangeLabel, "15 to 20 days");

  // 3 short orders (< capacity 4/week) -> still 2 working days
  const threeShort = computeAvailability({
    activeShortOrders: 3,
    activeBuildOrders: 0,
    now: friday,
  });
  assert.equal(threeShort.nextStartShort.workingDaysFromNow, 2);

  // 4 short orders (= 1 full week capacity) -> +5 working days = 7 working days
  const fourShort = computeAvailability({
    activeShortOrders: 4,
    activeBuildOrders: 0,
    now: friday,
  });
  assert.equal(fourShort.nextStartShort.workingDaysFromNow, 7);

  // 8 short orders (= 2 full weeks) -> +10 working days = 12 working days
  const eightShort = computeAvailability({
    activeShortOrders: 8,
    activeBuildOrders: 0,
    now: friday,
  });
  assert.equal(eightShort.nextStartShort.workingDaysFromNow, 12);

  // 1 active build order pushes next build kickoff beyond 2 working days
  const oneBuild = computeAvailability({
    activeShortOrders: 0,
    activeBuildOrders: 1,
    now: friday,
  });
  assert.ok(oneBuild.nextStartBuild.workingDaysFromNow > 2);

  // Classification and active-paid filter
  assert.equal(classifyOrderWorkBucket("seo_fix", "SEO Fix"), "short");
  assert.equal(classifyOrderWorkBucket("whatsapp_autoreply", "WhatsApp Auto-Reply"), "short");
  assert.equal(classifyOrderWorkBucket("smb_starter", "LaunchPad Starter"), "build");
  assert.equal(classifyOrderWorkBucket("launch_full", "Sovereign Revenue Engine"), "build");

  assert.equal(isPaidOrderInProgress({ paymentStatus: "paid", status: "processing" }), true);
  assert.equal(isPaidOrderInProgress({ paymentStatus: "pending", status: "processing" }), false);
  assert.equal(isPaidOrderInProgress({ paymentStatus: "paid", status: "delivered" }), false);
  assert.equal(isPaidOrderInProgress({ paymentStatus: "paid", status: "cancelled" }), false);
});

test("MemStorage.getActivePaidOrderCounts only counts paid orders in progress", async () => {
  const mem = new MemStorage();
  const base = await mem.getActivePaidOrderCounts();
  assert.equal(base.activeShortOrders, 0);
  assert.equal(base.activeBuildOrders, 0);

  await mem.createOrder({
    userId: "admin",
    serviceId: "seo_fix",
    serviceName: "SEO Fix (audit + fix)",
    customerEmail: "a@example.com",
    status: "processing",
    paymentStatus: "paid",
    amountPaid: 499,
  });
  await mem.createOrder({
    userId: "admin",
    serviceId: "smb_growth",
    serviceName: "LaunchPad Growth",
    customerEmail: "b@example.com",
    status: "pending",
    paymentStatus: "paid",
    amountPaid: 35000,
  });
  // Unpaid and delivered must be excluded
  await mem.createOrder({
    userId: "admin",
    serviceId: "smb_scale",
    serviceName: "LaunchPad Scale",
    customerEmail: "c@example.com",
    status: "pending",
    paymentStatus: "pending",
    amountPaid: 50000,
  });
  await mem.createOrder({
    userId: "admin",
    serviceId: "full_visibility_fix",
    serviceName: "Full Visibility Fix",
    customerEmail: "d@example.com",
    status: "delivered",
    paymentStatus: "paid",
    amountPaid: 1500,
  });

  const counts = await mem.getActivePaidOrderCounts();
  assert.equal(counts.activeShortOrders, 1);
  assert.equal(counts.activeBuildOrders, 1);
});

test("P6.6 whatsapp_autoreply intake and workflow collect all required fields", () => {
  const collectItem = PACKAGE_CHECKLISTS.whatsapp_autoreply.find((i) => i.stage === "collect");
  assert.ok(collectItem);
  for (const field of ["business hours", "greeting", "away message", "faqs", "quick replies"]) {
    assert.ok(
      collectItem.label.toLowerCase().includes(field),
      `whatsapp_autoreply checklist missing "${field}"`
    );
  }

  const ordersSrc = fs.readFileSync(
    path.resolve(process.cwd(), "client/src/pages/Orders.tsx"),
    "utf8"
  );
  for (const marker of [
    "wa-what-we-need-list",
    "What we need from you",
    "input-micro-business-hours",
    "input-micro-greeting",
    "input-micro-away",
    "input-micro-faqs",
    "input-micro-quick-replies",
  ]) {
    assert.ok(ordersSrc.includes(marker), `Orders.tsx missing "${marker}"`);
  }
});

test("P5.1 / P5.3 honesty checks: no '3 spots left', no 'full refund' mismatch in prerender", () => {
  const servicesSrc = fs.readFileSync(
    path.resolve(process.cwd(), "client/src/pages/Services.tsx"),
    "utf8"
  );
  assert.equal(servicesSrc.includes("3 spots left"), false);

  const certSrc = fs.readFileSync(
    path.resolve(process.cwd(), "client/src/components/StudioReleaseCertificate.tsx"),
    "utf8"
  );
  assert.equal(certSrc.includes("30-Day Critical SLA"), false);
  assert.ok(certSrc.includes("7-Day Tech Warranty"));

  const standardSrc = fs.readFileSync(
    path.resolve(process.cwd(), "client/src/components/OurStandardSection.tsx"),
    "utf8"
  );
  assert.ok(standardSrc.includes("Measured"));
  assert.ok(standardSrc.includes("Our standard"));
});

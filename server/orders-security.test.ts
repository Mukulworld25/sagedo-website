import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

// Force local MemStorage & deterministic test secrets before importing app
delete process.env.DATABASE_URL;
delete process.env.VERCEL_ENV;
process.env.SESSION_SECRET = process.env.SESSION_SECRET || "test-session-secret-orders-acl";

const { default: vercelHandler } = await import("../api/index.js");

function extractCookies(res: Response): string {
  const list = res.headers.getSetCookie
    ? res.headers.getSetCookie()
    : [res.headers.get("set-cookie")].filter((x): x is string => Boolean(x));
  return list.map((c) => c.split(";")[0]).join("; ");
}

async function withServer<T>(run: (baseUrl: string) => Promise<T>): Promise<T> {
  const server = http.createServer((req, res) => {
    void vercelHandler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    return await run(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test("Orders and order activities are strictly owner-only (never readable by guests or other users)", async () => {
  await withServer(async (baseUrl) => {
    // 1. Register User A and User B on isolated IPs
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.11" },
      body: JSON.stringify({
        name: "TEST Owner A",
        email: "owner_a_acl@example.com",
        password: "Password123!",
      }),
    });
    assert.equal(regA.status, 200);
    const cookieA = extractCookies(regA);
    assert.ok(cookieA);

    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.12" },
      body: JSON.stringify({
        name: "TEST Other B",
        email: "other_b_acl@example.com",
        password: "Password123!",
      }),
    });
    assert.equal(regB.status, 200);
    const cookieB = extractCookies(regB);
    assert.ok(cookieB);

    // 2. User A creates an order
    const ordARes = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-For": "198.51.100.11",
        Cookie: cookieA,
      },
      body: JSON.stringify({
        packageId: "seo_fix",
        customerName: "TEST Owner A",
        customerEmail: "owner_a_acl@example.com",
        requirements: "Website URL: https://ownera.example\nPlatform: WordPress",
        paymentPlan: "full",
      }),
    });
    assert.equal(ordARes.status, 200);
    const ordA: any = await ordARes.json();
    assert.ok(ordA.id);

    // 3. Unauthenticated caller cannot read dashboard orders, order detail, or order activities
    assert.equal((await fetch(`${baseUrl}/api/dashboard/orders`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/orders/${ordA.id}`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/orders/${ordA.id}/activities`)).status, 401);
    assert.equal(
      (await fetch(`${baseUrl}/api/orders/nonexistent-id-123/activities`)).status,
      401
    );

    // 4. User A can read own dashboard orders, own order detail, and own order activities
    const listARes = await fetch(`${baseUrl}/api/dashboard/orders`, {
      headers: { Cookie: cookieA },
    });
    assert.equal(listARes.status, 200);
    const listA: any[] = await listARes.json();
    assert.equal(listA.length, 1);
    assert.equal(listA[0].id, ordA.id);

    const detailARes = await fetch(`${baseUrl}/api/orders/${ordA.id}`, {
      headers: { Cookie: cookieA },
    });
    assert.equal(detailARes.status, 200);
    const detailA: any = await detailARes.json();
    assert.equal(detailA.id, ordA.id);

    const actARes = await fetch(`${baseUrl}/api/orders/${ordA.id}/activities`, {
      headers: { Cookie: cookieA },
    });
    assert.equal(actARes.status, 200);
    const actA: any[] = await actARes.json();
    assert.ok(Array.isArray(actA) && actA.length >= 1);
    assert.equal(actA[0].title, "Order Received");

    // 5. User B cannot see User A's order in /api/dashboard/orders, and gets 403 on User A's order, activities, and reply
    const listBRes = await fetch(`${baseUrl}/api/dashboard/orders`, {
      headers: { Cookie: cookieB },
    });
    assert.equal(listBRes.status, 200);
    const listB: any[] = await listBRes.json();
    assert.equal(listB.length, 0);

    const detailBRes = await fetch(`${baseUrl}/api/orders/${ordA.id}`, {
      headers: { Cookie: cookieB },
    });
    assert.equal(detailBRes.status, 403);

    const actBRes = await fetch(`${baseUrl}/api/orders/${ordA.id}/activities`, {
      headers: { Cookie: cookieB },
    });
    assert.equal(actBRes.status, 403);

    const replyBRes = await fetch(`${baseUrl}/api/orders/${ordA.id}/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({ message: "Trying to inject into someone else's order" }),
    });
    assert.equal(replyBRes.status, 403);

    // 6. Admin can inspect order and activities for support
    const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.99" },
      body: JSON.stringify({ email: "admin@sagedo.in", password: "admin123" }),
    });
    assert.equal(adminLogin.status, 200);
    const adminCookie = extractCookies(adminLogin);

    const adminDetail = await fetch(`${baseUrl}/api/orders/${ordA.id}`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(adminDetail.status, 200);

    const adminAct = await fetch(`${baseUrl}/api/orders/${ordA.id}/activities`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(adminAct.status, 200);
  });
});

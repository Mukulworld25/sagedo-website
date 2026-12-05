import express, { type Express, type Request, type Response, type NextFunction } from "express";
import { registerRoutes } from "./routes.js";
import { isDatabaseConfigured, pingDatabase } from "./db.js";
import { storageMode } from "./storage.js";

const HEALTH_CHECK_ENV_KEYS = [
  "DATABASE_URL",
  "SESSION_SECRET",
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_KEY",
  "RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
  "RESEND_API_KEY",
  "GEMINI_API_KEY",
  "ADMIN_PASSWORD_HASH",
  "TELEGRAM_BOT_TOKEN",
] as const;

function getHealthEnvFlags(): Record<(typeof HEALTH_CHECK_ENV_KEYS)[number], boolean> {
  const flags = {} as Record<(typeof HEALTH_CHECK_ENV_KEYS)[number], boolean>;
  for (const key of HEALTH_CHECK_ENV_KEYS) {
    flags[key] = Boolean(process.env[key]?.trim());
  }
  return flags;
}

const ALLOWED_EXACT_ORIGINS = new Set([
  "https://sagedo.vercel.app",
  "https://sagedo.in",
  "https://www.sagedo.in",
]);

function isAllowedCorsOrigin(origin: string | undefined): boolean {
  if (!origin) return false;
  if (ALLOWED_EXACT_ORIGINS.has(origin)) return true;
  if (origin.includes(".vercel.app")) return true;
  return (
    origin.includes("localhost:5173") ||
    origin.includes("localhost:5000") ||
    origin.includes("localhost:3000") ||
    origin.includes("localhost:8081") ||
    origin.includes("localhost:19006") ||
    origin.includes("127.0.0.1:")
  );
}

export function logApi(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}

export async function createApp(): Promise<Express> {
  const app = express();
  app.set("trust proxy", 1);

  const isVercel = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);

  // Security headers, HTTPS enforcement behind proxy, and same-origin/preview CORS
  app.use((req, res, next) => {
    if (isVercel && req.headers["x-forwarded-proto"] === "http") {
      return res.redirect(308, `https://${req.headers.host}${req.url}`);
    }

    const origin = req.headers.origin;
    if (isAllowedCorsOrigin(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin as string);
    }
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, PATCH, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Credentials", "true");

    if (req.method === "OPTIONS") {
      return res.sendStatus(200);
    }
    next();
  });

  const jsonParser = express.json({
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    },
  });
  const urlencodedParser = express.urlencoded({ extended: false });

  // Support both raw Node streams (local/multipart) and pre-parsed Vercel serverless bodies
  app.use((req: any, res, next) => {
    if (req.readableEnded) {
      if (req.body === undefined) {
        req.body = {};
      } else if (typeof req.body === "string") {
        const contentType = String(req.headers["content-type"] || "").toLowerCase();
        if (contentType.includes("application/json")) {
          try {
            req.rawBody = Buffer.from(req.body, "utf8");
            req.body = req.body.trim() ? JSON.parse(req.body) : {};
          } catch {
            if (!res.headersSent) {
              return res.status(400).json({ message: "Invalid JSON" });
            }
            return;
          }
        }
      } else if (Buffer.isBuffer(req.body)) {
        req.rawBody = req.body;
        const contentType = String(req.headers["content-type"] || "").toLowerCase();
        if (contentType.includes("application/json")) {
          try {
            const rawText = req.body.toString("utf8");
            req.body = rawText.trim() ? JSON.parse(rawText) : {};
          } catch {
            if (!res.headersSent) {
              return res.status(400).json({ message: "Invalid JSON" });
            }
            return;
          }
        }
      } else if (typeof req.body === "object" && !req.rawBody) {
        try {
          req.rawBody = Buffer.from(JSON.stringify(req.body), "utf8");
        } catch {
          // Ignore non-serializable pre-parsed body
        }
      }
      return next();
    }
    return jsonParser(req, res, (err) => {
      if (err) return next(err);
      if (req.body !== undefined && req.readableEnded) {
        return next();
      }
      return urlencodedParser(req, res, next);
    });
  });

  app.use((req, res, next) => {
    const start = Date.now();
    const reqPath = req.path;
    let capturedJsonResponse: Record<string, any> | undefined = undefined;

    const originalResJson = res.json;
    res.json = function (bodyJson, ...args) {
      capturedJsonResponse = bodyJson;
      return originalResJson.apply(res, [bodyJson, ...args]);
    };

    res.on("finish", () => {
      const duration = Date.now() - start;
      if (reqPath.startsWith("/api")) {
        let logLine = `${req.method} ${reqPath} ${res.statusCode} in ${duration}ms`;
        if (capturedJsonResponse) {
          logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
        }
        if (logLine.length > 80) {
          logLine = logLine.slice(0, 79) + "…";
        }
        logApi(logLine);
      }
    });

    next();
  });

  app.get("/api/health", async (_req, res) => {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    const dbPing = await pingDatabase(2000);
    return res.json({
      status: "OK",
      runtime: isVercel ? "vercel" : "node",
      environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "development",
      storage: storageMode,
      db: dbPing.status,
      env: getHealthEnvFlags(),
    });
  });

  const isVercelProduction = process.env.VERCEL_ENV === "production";
  if (!isVercelProduction) {
    if (!isDatabaseConfigured) {
      console.warn("Warning: Running with memory storage fallback because DATABASE_URL is not configured.");
    } else {
      void pingDatabase(2000).then((ping) => {
        if (!ping.ok) {
          console.warn(`Warning: Non-production startup DB ping failed (${ping.status}); keeping runtime active.`);
        }
      });
    }
  }

  // Production DB guard: refuse silent memory fallback or broken DB across every route except /api/health
  app.use(async (req, res, next) => {
    try {
      if (req.path === "/api/health" || req.path === "/api/health/") {
        return next();
      }
      if (!isVercelProduction) {
        return next();
      }
      if (!isDatabaseConfigured) {
        return res.status(503).json({ message: "Service unavailable" });
      }
      const dbPing = await pingDatabase(2000);
      if (!dbPing.ok) {
        console.error(`Production DB guard blocked ${req.method} ${req.path}: ${dbPing.status}`);
        return res.status(503).json({ message: "Service unavailable" });
      }
      return next();
    } catch (err) {
      return next(err);
    }
  });

  app.get("/healthz", (_req, res) => res.send("OK"));

  await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";
    console.error("Unhandled Express error:", err);
    if (!res.headersSent) {
      res.status(status).json({ message });
    }
  });

  return app;
}

const globalForApp = globalThis as unknown as { sagedoAppPromise?: Promise<Express> };

/**
 * Returns the lazily initialized Express singleton for serverless & local runtimes.
 */
export function getApp(): Promise<Express> {
  if (!globalForApp.sagedoAppPromise) {
    globalForApp.sagedoAppPromise = createApp().catch((err) => {
      globalForApp.sagedoAppPromise = undefined;
      throw err;
    });
  }
  return globalForApp.sagedoAppPromise;
}

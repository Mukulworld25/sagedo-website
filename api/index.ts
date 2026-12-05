import type { IncomingMessage, ServerResponse } from "http";
import { getApp } from "../server/app.js";

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const app = await getApp();
    return await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };

      res.once("finish", done);
      res.once("close", done);

      app(req as any, res as any, (err?: any) => {
        if (err) {
          console.error("Express dispatch error:", err?.name || "Error");
        }
        if (!res.headersSent) {
          res.statusCode = err ? 500 : 404;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(JSON.stringify({ message: err ? "Internal Server Error" : "Not Found" }));
        }
        done();
      });
    });
  } catch (err: any) {
    console.error("Vercel handler initialization error:", err?.name || "Error");
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ message: "Internal Server Error" }));
    }
  }
}

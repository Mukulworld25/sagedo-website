import "dotenv/config";
import { createServer } from "http";
import { getApp, logApi } from "./app.js";
import { setupVite } from "./vite.js";

(async () => {
  try {
    logApi("Skipping startup migrations to preserve schema stability...");
  } catch (error) {
    console.error("Startup check failed:", error);
  }

  const app = await getApp();
  const server = createServer(app);

  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    logApi("Running standalone API server (Vercel serves frontend and /api in deployment)");
  }

  const port = parseInt(process.env.PORT || "5000", 10);
  server.listen(
    {
      port,
      host: "0.0.0.0",
    },
    () => {
      logApi(`serving on port ${port}`);
    }
  );
})();

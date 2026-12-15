import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/**
 * Client-side Vite environment variables explicitly allowlisted as non-secret publishable config.
 * - VITE_RAZORPAY_KEY_ID: Publishable Razorpay Checkout Key ID (expected in browser checkout).
 * - VITE_SUPABASE_URL: Public Supabase project URL.
 * - VITE_SUPABASE_ANON_KEY: Public Supabase anon role key protected by Row Level Security.
 * - VITE_DEMO_SLOTS_LEFT: Non-secret UI slot counter string on /free-demo.
 * - VITE_CLARITY_ID: Non-secret Microsoft Clarity project ID loaded after cookie consent on idle.
 */
export const ALLOWED_CLIENT_VITE_VARS = new Set([
  "VITE_RAZORPAY_KEY_ID",
  "VITE_SUPABASE_URL",
  "VITE_SUPABASE_ANON_KEY",
  "VITE_DEMO_SLOTS_LEFT",
  "VITE_CLARITY_ID",
]);

const VITE_ENV_REF_RE = /import\.meta\.env\.(VITE_[A-Z0-9_]+)/g;
const CLIENT_FILE_EXTS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".html"]);

function walkFiles(dirPath, acc = []) {
  if (!fs.existsSync(dirPath)) return acc;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist" || entry.name === ".git") continue;
      walkFiles(full, acc);
    } else if (CLIENT_FILE_EXTS.has(path.extname(entry.name))) {
      acc.push(full);
    }
  }
  return acc;
}

export function findDisallowedViteEnvReadsInSource(sourceText, relFile = "unknown") {
  const hits = [];
  VITE_ENV_REF_RE.lastIndex = 0;
  let match;
  while ((match = VITE_ENV_REF_RE.exec(sourceText)) !== null) {
    const varName = match[1];
    if (!ALLOWED_CLIENT_VITE_VARS.has(varName)) {
      hits.push({ file: relFile, varName });
    }
  }
  return hits;
}

export function auditClientViteEnvUsage(repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")) {
  const clientDir = path.join(repoRoot, "client");
  const files = walkFiles(clientDir);
  const violations = [];
  const allowedReads = [];

  for (const absPath of files) {
    const relPath = path.relative(repoRoot, absPath).replace(/\\/g, "/");
    const content = fs.readFileSync(absPath, "utf8");
    VITE_ENV_REF_RE.lastIndex = 0;
    let match;
    while ((match = VITE_ENV_REF_RE.exec(content)) !== null) {
      const varName = match[1];
      if (ALLOWED_CLIENT_VITE_VARS.has(varName)) {
        allowedReads.push({ file: relPath, varName });
      } else {
        violations.push({ file: relPath, varName });
      }
    }
  }

  return { filesScanned: files.length, allowedReads, violations };
}

const isMain =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isMain) {
  const report = auditClientViteEnvUsage();
  if (report.violations.length > 0) {
    console.error(
      `CLIENT ENV GUARD FAILED: Disallowed import.meta.env.VITE_* reads found:\n` +
        report.violations.map((v) => ` - ${v.file}: ${v.varName}`).join("\n")
    );
    process.exit(1);
  }
  console.log(
    `Client env guard passed: scanned ${report.filesScanned} files, ${report.allowedReads.length} allowlisted reads, 0 disallowed.`
  );
}

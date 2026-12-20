export interface SpeedTestMetric {
  value: number;
  displayValue: string;
  rating: "good" | "needs-improvement" | "poor";
}

export interface SpeedTestOpportunity {
  id: string;
  title: string;
  explainer: string;
  savings: string;
}

export interface SpeedTestFieldData {
  overallCategory: string | null;
  lcpMs: number | null;
  lcpCategory: string | null;
  cls: number | null;
  clsCategory: string | null;
  inpMs: number | null;
  inpCategory: string | null;
  fcpMs: number | null;
  fcpCategory: string | null;
}

export interface SpeedTestResult {
  url: string;
  normalizedUrl: string;
  measuredAt: string;
  measuredDateLabel: string;
  sourceLabel: string;
  performanceScore: number;
  lcp: SpeedTestMetric;
  cls: SpeedTestMetric;
  tbt: SpeedTestMetric;
  fcp: SpeedTestMetric;
  opportunities: SpeedTestOpportunity[];
  fieldData: SpeedTestFieldData | null;
}

export type SpeedTestErrorCode =
  | "bad_url"
  | "private_url"
  | "rate_limited"
  | "quota"
  | "timeout"
  | "upstream_error";

export type SpeedTestResponse =
  | {
      ok: true;
      cached: boolean;
      result: SpeedTestResult;
    }
  | {
      ok: false;
      errorCode: SpeedTestErrorCode;
      message: string;
    };

export function stripEmDashes(input: string): string {
  return input.replace(/[\u2013\u2014]+/g, "-").replace(/\s{2,}/g, " ").trim();
}

export function formatMeasurementDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "today";
  }
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function buildSourceLabel(iso: string): string {
  return `Measured by Google PageSpeed Insights, lab data, ${formatMeasurementDate(iso)}`;
}

export const PLAIN_ENGLISH_OPPORTUNITIES: Record<
  string,
  { title: string; explainer: string }
> = {
  "render-blocking-resources": {
    title: "Files are delaying the first screen",
    explainer:
      "Styles or scripts load before the page can paint, so visitors wait on a blank screen.",
  },
  "render-blocking-insight": {
    title: "Files are delaying the first screen",
    explainer:
      "Styles or scripts load before the page can paint, so visitors wait on a blank screen.",
  },
  "unused-javascript": {
    title: "Extra code is slowing mobile phones",
    explainer:
      "Your site downloads JavaScript (code that runs in the browser) that this page never uses.",
  },
  "unused-css-rules": {
    title: "Unused styling rules are loaded",
    explainer:
      "CSS (the design styling file) includes rules not needed on this page, adding download time.",
  },
  "uses-optimized-images": {
    title: "Images are larger than needed",
    explainer:
      "Compressing photos shrinks file size so pages open faster on mobile data without losing sharpness.",
  },
  "modern-image-formats": {
    title: "Use modern image formats",
    explainer:
      "WebP and AVIF are newer image types that look the same as PNG or JPG at a much smaller size.",
  },
  "image-delivery-insight": {
    title: "Optimize image sizes and formats",
    explainer:
      "Shrinking oversized images or converting them to WebP helps the page load much faster on 4G.",
  },
  "uses-responsive-images": {
    title: "Serve phone-sized images to phones",
    explainer:
      "Sending desktop-width photos to small phone screens wastes mobile data and slows rendering.",
  },
  "offscreen-images": {
    title: "Delay images below the fold",
    explainer:
      "Lazy loading waits to download lower-page images until a visitor scrolls down to them.",
  },
  "unminified-javascript": {
    title: "Shrink JavaScript files",
    explainer:
      "Minifying removes spaces and comments from code files so phones download them faster.",
  },
  "unminified-css": {
    title: "Shrink CSS styling files",
    explainer:
      "Minifying trims extra spaces and comments from design files to reduce load time.",
  },
  "uses-text-compression": {
    title: "Turn on file compression",
    explainer:
      "Gzip or Brotli compresses text files before sending them, like zipping a folder for email.",
  },
  "server-response-time": {
    title: "Server replies slowly",
    explainer:
      "TTFB (Time to First Byte) measures how long your hosting server takes to send the very first piece of data.",
  },
  "document-latency-insight": {
    title: "Reduce initial page reply time",
    explainer:
      "Faster hosting or caching lets your server send the HTML page right away when someone taps your link.",
  },
  "uses-long-cache-ttl": {
    title: "Cache static files longer",
    explainer:
      "Browser caching saves your logo, fonts, and scripts on a visitor's phone so repeat visits open instantly.",
  },
  "cache-insight": {
    title: "Cache static files longer",
    explainer:
      "Browser caching saves your logo, fonts, and scripts on a visitor's phone so repeat visits open instantly.",
  },
  "total-byte-weight": {
    title: "Page download size is heavy",
    explainer:
      "Total page weight is every photo, font, and script combined; smaller pages open quicker on mobile.",
  },
  "bootup-time": {
    title: "Scripts keep the phone busy",
    explainer:
      "JavaScript execution time measures how long the phone processor is tied up running page code.",
  },
  "mainthread-work-breakdown": {
    title: "Phone processor work is high",
    explainer:
      "The main thread builds what you see and handles taps; too much work makes scrolling feel sticky.",
  },
  "third-party-summary": {
    title: "External scripts add delay",
    explainer:
      "Third-party tools like chat widgets, trackers, or embeds slow the page when loaded too early.",
  },
  "font-display": {
    title: "Text waits for custom fonts",
    explainer:
      "Font-display swap shows readable text immediately instead of hiding headlines until a font downloads.",
  },
  "font-display-insight": {
    title: "Text waits for custom fonts",
    explainer:
      "Font-display swap shows readable text immediately instead of hiding headlines until a font downloads.",
  },
  redirects: {
    title: "Extra link redirects slow startup",
    explainer:
      "Redirects bounce the browser from one address to another before loading the actual page.",
  },
  "legacy-javascript": {
    title: "Remove outdated browser code",
    explainer:
      "Legacy JavaScript ships extra helper code meant for very old browsers that modern phones do not need.",
  },
  "duplicated-javascript": {
    title: "Remove duplicate code bundles",
    explainer:
      "The same script library is downloaded more than once, wasting bandwidth and startup time.",
  },
  "dom-size": {
    title: "Page structure is overly large",
    explainer:
      "A large DOM (the number of HTML elements on a page) uses more memory and slows down rendering.",
  },
  "dom-size-insight": {
    title: "Simplify the page structure",
    explainer:
      "A large DOM (the number of HTML elements on a page) uses more memory and slows down rendering.",
  },
  "uses-rel-preconnect": {
    title: "Warm up external connections",
    explainer:
      "Preconnect opens connections to needed domains early so fonts and key files arrive sooner.",
  },
  "network-dependency-tree-insight": {
    title: "Shorten chained file downloads",
    explainer:
      "When files wait to download one after another instead of together, the page finishes later.",
  },
  "lcp-discovery-insight": {
    title: "Load the main banner sooner",
    explainer:
      "LCP (Largest Contentful Paint) is the biggest headline or hero image; loading it first boosts speed.",
  },
  "efficient-animated-content": {
    title: "Replace heavy animated GIFs",
    explainer:
      "Short MP4 or WebM videos look smoother and take far less data than large GIF animations.",
  },
};

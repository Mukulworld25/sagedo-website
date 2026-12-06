import { z } from "zod";
import {
  SITE_PALETTES,
  SITE_STYLES,
  SITE_PALETTE_THEMES,
  SITE_STYLE_LABELS,
  type SitePaletteId,
  type SiteStyleId,
  type SitePaletteTheme,
  type SiteDraftService,
  type SiteDraftSpec,
} from "./site-draft-themes.js";

export {
  SITE_PALETTES,
  SITE_STYLES,
  SITE_PALETTE_THEMES,
  SITE_STYLE_LABELS,
  type SitePaletteId,
  type SiteStyleId,
  type SitePaletteTheme,
  type SiteDraftService,
  type SiteDraftSpec,
};

/**
 * Strips any markup, CSS blocks, control characters, and em dashes while capping text length.
 */
export function sanitizePlainText(input: unknown, maxLen: number): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/<[^>]*>/g, " ")
    .replace(/[{}`]/g, " ")
    .replace(/\u2014/g, "-")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen)
    .trim();
}

export const siteDraftServiceSchema = z.object({
  title: z.string().trim().min(2).max(50),
  description: z.string().trim().min(8).max(130),
});

export const siteDraftSpecSchema = z.object({
  businessName: z.string().trim().min(2).max(60),
  tagline: z.string().trim().min(6).max(110),
  about: z.string().trim().min(12).max(360),
  services: z.array(siteDraftServiceSchema).min(3).max(6),
  benefits: z.array(z.string().trim().min(4).max(90)).length(3),
  ctaLabel: z.string().trim().min(2).max(32),
  palette: z.enum(SITE_PALETTES),
  style: z.enum(SITE_STYLES),
});

export const createSiteDraftInputSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, "Please write at least 10 characters describing your business.")
    .max(800, "Description must be 800 characters or fewer."),
  city: z.string().trim().max(60, "City must be 60 characters or fewer.").optional().or(z.literal("")),
});

export const siteDraftLeadSchema = z.object({
  name: z.string().trim().min(2, "Your name is required.").max(80),
  email: z.string().trim().email("Please enter a valid email address.").max(120),
  phone: z
    .string()
    .trim()
    .max(20, "Phone number must be 20 characters or fewer.")
    .optional()
    .or(z.literal("")),
  consent: z.literal(true, {
    errorMap: () => ({ message: "Please tick the consent box so our team can contact you." }),
  }),
  spec: z.unknown().optional(),
});

/**
 * Normalizes and validates raw model or user JSON against the fixed SiteDraftSpec contract.
 */
export function parseAndSanitizeSiteDraftSpec(raw: unknown): SiteDraftSpec | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  const rawServices = Array.isArray(obj.services) ? obj.services.slice(0, 6) : [];
  const sanitizedServices = rawServices
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const rec = item as Record<string, unknown>;
      return {
        title: sanitizePlainText(rec.title, 50),
        description: sanitizePlainText(rec.description, 130),
      };
    })
    .filter((x): x is SiteDraftService => Boolean(x && x.title.length >= 2 && x.description.length >= 8));

  const rawBenefits = Array.isArray(obj.benefits) ? obj.benefits : [];
  const sanitizedBenefits = rawBenefits
    .map((b) => {
      if (typeof b === "string") return sanitizePlainText(b, 90);
      if (b && typeof b === "object") {
        const rec = b as Record<string, unknown>;
        return sanitizePlainText(rec.title ?? rec.text ?? rec.label ?? rec.description, 90);
      }
      return "";
    })
    .filter((b) => b.length >= 4)
    .slice(0, 3);

  const rawPalette = typeof obj.palette === "string" ? obj.palette.trim() : "";
  const palette: SitePaletteId = (SITE_PALETTES as readonly string[]).includes(rawPalette)
    ? (rawPalette as SitePaletteId)
    : "obsidian_amber";

  const rawStyle = typeof obj.style === "string" ? obj.style.trim() : "";
  const style: SiteStyleId = (SITE_STYLES as readonly string[]).includes(rawStyle)
    ? (rawStyle as SiteStyleId)
    : "modern_split";

  const candidate = {
    businessName: sanitizePlainText(obj.businessName, 60),
    tagline: sanitizePlainText(obj.tagline, 110),
    about: sanitizePlainText(obj.about, 360),
    services: sanitizedServices,
    benefits: sanitizedBenefits,
    ctaLabel: sanitizePlainText(obj.ctaLabel, 32) || "Book Now",
    palette,
    style,
  };

  const parsed = siteDraftSpecSchema.safeParse(candidate);
  return parsed.success ? parsed.data : null;
}

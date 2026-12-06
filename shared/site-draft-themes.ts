export const SITE_PALETTES = [
  "obsidian_amber",
  "emerald_ink",
  "royal_indigo",
  "clean_ivory",
  "medical_teal",
  "crimson_slate",
] as const;

export type SitePaletteId = (typeof SITE_PALETTES)[number];

export const SITE_STYLES = [
  "modern_split",
  "editorial_center",
  "bold_grid",
] as const;

export type SiteStyleId = (typeof SITE_STYLES)[number];

export interface SitePaletteTheme {
  id: SitePaletteId;
  name: string;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accentText: string;
  border: string;
  isDark: boolean;
}

export const SITE_PALETTE_THEMES: Record<SitePaletteId, SitePaletteTheme> = {
  obsidian_amber: {
    id: "obsidian_amber",
    name: "Obsidian & Amber",
    bg: "#0B0F17",
    surface: "#121826",
    text: "#F8FAFC",
    muted: "#94A3B8",
    accent: "#F59E0B",
    accentText: "#09090B",
    border: "rgba(255,255,255,0.12)",
    isDark: true,
  },
  emerald_ink: {
    id: "emerald_ink",
    name: "Forest & Emerald",
    bg: "#07110E",
    surface: "#0F1E1A",
    text: "#F0FDF4",
    muted: "#9CA3AF",
    accent: "#10B981",
    accentText: "#052E16",
    border: "rgba(16,185,129,0.22)",
    isDark: true,
  },
  royal_indigo: {
    id: "royal_indigo",
    name: "Midnight & Indigo",
    bg: "#090D1A",
    surface: "#12192E",
    text: "#F8FAFC",
    muted: "#94A3B8",
    accent: "#6366F1",
    accentText: "#FFFFFF",
    border: "rgba(99,102,241,0.25)",
    isDark: true,
  },
  clean_ivory: {
    id: "clean_ivory",
    name: "Warm Ivory & Terracotta",
    bg: "#FAF7F2",
    surface: "#FFFFFF",
    text: "#1C1917",
    muted: "#57534E",
    accent: "#C2410C",
    accentText: "#FFFFFF",
    border: "#E7E5E4",
    isDark: false,
  },
  medical_teal: {
    id: "medical_teal",
    name: "Clinical White & Teal",
    bg: "#F4FAFA",
    surface: "#FFFFFF",
    text: "#0F172A",
    muted: "#475569",
    accent: "#0D9488",
    accentText: "#FFFFFF",
    border: "#CCFBF1",
    isDark: false,
  },
  crimson_slate: {
    id: "crimson_slate",
    name: "Charcoal & Crimson",
    bg: "#09090B",
    surface: "#141418",
    text: "#FAFAFA",
    muted: "#A1A1AA",
    accent: "#E11D48",
    accentText: "#FFFFFF",
    border: "rgba(255,255,255,0.12)",
    isDark: true,
  },
};

export const SITE_STYLE_LABELS: Record<SiteStyleId, string> = {
  modern_split: "Modern Split",
  editorial_center: "Editorial Center",
  bold_grid: "Bold Modular",
};

export interface SiteDraftService {
  title: string;
  description: string;
}

export interface SiteDraftSpec {
  businessName: string;
  tagline: string;
  about: string;
  services: SiteDraftService[];
  benefits: string[];
  ctaLabel: string;
  palette: SitePaletteId;
  style: SiteStyleId;
}

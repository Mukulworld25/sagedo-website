import type { PricingPackage } from "@shared/pricing";

export type MobileTab = "home" | "bruno" | "orders" | "services" | "more";

export interface BrunoChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  options?: string[];
  isError?: boolean;
}

export interface OrderSheetTarget {
  pkg: PricingPackage;
  initialRequirements?: string;
}

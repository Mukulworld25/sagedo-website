/**
 * Canonical Single Source of Truth for SAGEDO Brand Identity & Contact Info.
 */

export const phone = "+91 6284925684";
export const phoneDigits = "916284925684";
export const telHref = "tel:+916284925684";
export const whatsappUrl = "https://wa.me/916284925684";
export const email = "hello@sagedo.in";
export const brandName = "SAGEDO";
export const address = "SCO-38, Mohali City Centre, Aerocity, Mohali, Punjab 140306";

export const CONTACT = {
  phone,
  phoneDigits,
  telHref,
  whatsappUrl,
  email,
  brandName,
  address,
} as const;

export function getWhatsAppUrl(message?: string): string {
  if (!message) return whatsappUrl;
  return `${whatsappUrl}?text=${encodeURIComponent(message)}`;
}

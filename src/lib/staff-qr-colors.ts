/** Brand greens aligned with --primary (142 76% 36%) */
export const STAFF_QR_COLORS = {
  dark: "#14532d",
  light: "#ffffff",
  accent: "#16a34a",
} as const;

export const DEFAULT_QR_SIZE = 1024;
export const EXPORT_QR_SIZE = 2048;

/** Logo overlay proportions (source QR is 512px). */
export const STAFF_QR_LOGO = {
  sizeRatio: 88 / 512,
  paddingRatio: 10 / 512,
} as const;

export function isLegacyQrCode(qrCode: string | null | undefined): boolean {
  return !!qrCode?.startsWith("data:image/svg");
}

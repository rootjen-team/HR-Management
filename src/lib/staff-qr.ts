import QRCode from "qrcode";
import { STAFF_QR_COLORS, DEFAULT_QR_SIZE } from "@/lib/staff-qr-colors";

export { DEFAULT_QR_SIZE, EXPORT_QR_SIZE } from "@/lib/staff-qr-colors";

/** Plain PNG QR for reliable display/download. Logo is overlaid client-side. */
export async function generateStaffQr(
  staffId: string,
  size: number = DEFAULT_QR_SIZE
): Promise<string> {
  return QRCode.toDataURL(staffId, {
    width: size,
    margin: 2,
    errorCorrectionLevel: "H",
    color: {
      dark: STAFF_QR_COLORS.dark,
      light: STAFF_QR_COLORS.light,
    },
  });
}

/** @deprecated Use generateStaffQr. Kept for import compatibility. */
export const generateBrandedStaffQr = generateStaffQr;

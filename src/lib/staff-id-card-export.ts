import { STAFF_QR_COLORS, STAFF_QR_LOGO, EXPORT_QR_SIZE } from "@/lib/staff-qr-colors";

export interface StaffIdCardData {
  staffId: string;
  fullName: string;
  employeeNo: string;
  designation?: string;
  qrCode: string;
  mobile?: string;
  nic?: string;
  sectionName?: string;
  shiftLabel?: string;
  gender?: string;
}

const CARD_WIDTH = 360;
const CARD_HEIGHT = 620;
const HEADER_HEIGHT = 76;
const QR_DISPLAY_SIZE = 280;
const BOX_PADDING = 12;
const INNER_BOX_WIDTH = 280;

/** 4x scale → 1440×2080px output, suitable for print. */
const EXPORT_SCALE = 4;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (src.startsWith("http")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = src;
  });
}

async function fetchExportQrCode(staffId: string, fallback: string): Promise<string> {
  try {
    const res = await fetch(`/api/staff/${staffId}/qr?size=${EXPORT_QR_SIZE}`);
    if (!res.ok) return fallback;
    const data = await res.json();
    return data.qrCode ?? fallback;
  } catch {
    return fallback;
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawHeader(ctx: CanvasRenderingContext2D, logoText: HTMLImageElement | null) {
  const gradient = ctx.createLinearGradient(0, 0, CARD_WIDTH, HEADER_HEIGHT);
  gradient.addColorStop(0, "#14532d");
  gradient.addColorStop(0.5, STAFF_QR_COLORS.accent);
  gradient.addColorStop(1, "#22c55e");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, CARD_WIDTH, HEADER_HEIGHT);

  if (logoText) {
    const logoH = 28;
    const logoW = (logoText.width / logoText.height) * logoH;
    ctx.save();
    ctx.filter = "brightness(0) invert(1)";
    ctx.drawImage(logoText, (CARD_WIDTH - logoW) / 2, 14, logoW, logoH);
    ctx.restore();
  }

  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.font = "600 11px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("EMPLOYEE ID", CARD_WIDTH / 2, 58);
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function drawQrWithLogo(
  ctx: CanvasRenderingContext2D,
  qrCode: string,
  x: number,
  y: number,
  size: number,
  logoFull: HTMLImageElement
) {
  const qrImage = await loadImage(qrCode);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qrImage, x, y, size, size);
  ctx.restore();

  const logoSize = size * STAFF_QR_LOGO.sizeRatio;
  const padding = size * STAFF_QR_LOGO.paddingRatio;
  const boxSize = logoSize + padding * 2;
  const centerX = x + size / 2;
  const centerY = y + size / 2;
  const radius = 12 * (size / 512);

  ctx.fillStyle = STAFF_QR_COLORS.light;
  roundRect(ctx, centerX - boxSize / 2, centerY - boxSize / 2, boxSize, boxSize, radius);
  ctx.fill();

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(logoFull, centerX - logoSize / 2, centerY - logoSize / 2, logoSize, logoSize);
}

/** Renders the staff ID card to a high-resolution PNG blob for download/print. */
export async function exportStaffIdCardPng(data: StaffIdCardData): Promise<Blob> {
  const qrCode = await fetchExportQrCode(data.staffId, data.qrCode);

  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH * EXPORT_SCALE;
  canvas.height = CARD_HEIGHT * EXPORT_SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");

  ctx.scale(EXPORT_SCALE, EXPORT_SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const [logoText, logoFull] = await Promise.all([
    loadImage("/logo-text.png").catch(() => null),
    loadImage("/logo-full.png"),
  ]);

  ctx.fillStyle = STAFF_QR_COLORS.light;
  roundRect(ctx, 0, 0, CARD_WIDTH, CARD_HEIGHT, 20);
  ctx.fill();

  const bodyGradient = ctx.createLinearGradient(0, HEADER_HEIGHT, 0, CARD_HEIGHT);
  bodyGradient.addColorStop(0, "#ffffff");
  bodyGradient.addColorStop(1, "#f0fdf4");
  ctx.fillStyle = bodyGradient;
  ctx.fillRect(0, HEADER_HEIGHT, CARD_WIDTH, CARD_HEIGHT - HEADER_HEIGHT);

  ctx.save();
  roundRect(ctx, 0, 0, CARD_WIDTH, CARD_HEIGHT, 20);
  ctx.clip();

  drawHeader(ctx, logoText);

  const innerBoxX = (CARD_WIDTH - INNER_BOX_WIDTH) / 2;
  const qrX = (CARD_WIDTH - QR_DISPLAY_SIZE) / 2;
  const qrY = HEADER_HEIGHT + 24;

  ctx.font = "700 18px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  const nameLines = wrapText(ctx, data.fullName.toUpperCase(), INNER_BOX_WIDTH - BOX_PADDING * 2);
  const nameBlockHeight = 12 + nameLines.length * 24 + 8;
  const innerBoxHeight = BOX_PADDING + QR_DISPLAY_SIZE + 12 + nameBlockHeight + BOX_PADDING;

  ctx.fillStyle = "#f0fdf4";
  ctx.shadowColor = "rgba(20, 83, 45, 0.12)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, innerBoxX, qrY - BOX_PADDING, INNER_BOX_WIDTH, innerBoxHeight, 16);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  await drawQrWithLogo(ctx, qrCode, qrX, qrY, QR_DISPLAY_SIZE, logoFull);

  const dividerY = qrY + QR_DISPLAY_SIZE + 12;
  ctx.strokeStyle = "#dcfce7";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerBoxX + BOX_PADDING, dividerY);
  ctx.lineTo(innerBoxX + INNER_BOX_WIDTH - BOX_PADDING, dividerY);
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.font = "700 18px Inter, system-ui, sans-serif";
  nameLines.forEach((line, i) => {
    ctx.fillText(line, CARD_WIDTH / 2, dividerY + 20 + i * 24);
  });

  const metaY = qrY - BOX_PADDING + innerBoxHeight + 20;
  ctx.fillStyle = STAFF_QR_COLORS.accent;
  ctx.font = "600 13px Inter, system-ui, sans-serif";
  ctx.fillText(data.employeeNo, CARD_WIDTH / 2, metaY);

  if (data.designation) {
    ctx.fillStyle = "#64748b";
    ctx.font = "500 12px Inter, system-ui, sans-serif";
    ctx.fillText(data.designation, CARD_WIDTH / 2, metaY + 20);
  }

  const detailsStartY = metaY + (data.designation ? 44 : 24);
  const detailLines: string[] = [];
  if (data.mobile) detailLines.push(`Mobile: ${data.mobile}`);
  if (data.nic) detailLines.push(`NIC: ${data.nic}`);
  if (data.sectionName) detailLines.push(`Section: ${data.sectionName}`);
  if (data.shiftLabel) detailLines.push(`Shift: ${data.shiftLabel}`);
  if (data.gender) detailLines.push(`Gender: ${data.gender.charAt(0).toUpperCase()}${data.gender.slice(1)}`);

  if (detailLines.length > 0) {
    ctx.strokeStyle = "#dcfce7";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(BOX_PADDING + 8, detailsStartY - 8);
    ctx.lineTo(CARD_WIDTH - BOX_PADDING - 8, detailsStartY - 8);
    ctx.stroke();

    ctx.fillStyle = "#475569";
    ctx.font = "500 11px Inter, system-ui, sans-serif";
    detailLines.forEach((line, i) => {
      ctx.fillText(line, CARD_WIDTH / 2, detailsStartY + 14 + i * 18);
    });
  }

  const footerY = CARD_HEIGHT - 44;

  ctx.strokeStyle = "#dcfce7";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(BOX_PADDING, footerY);
  ctx.lineTo(CARD_WIDTH - BOX_PADDING, footerY);
  ctx.stroke();

  ctx.fillStyle = "#94a3b8";
  ctx.font = "500 10px Inter, system-ui, sans-serif";
  ctx.fillText("Scan for attendance", CARD_WIDTH / 2, CARD_HEIGHT - 20);

  ctx.restore();

  ctx.strokeStyle = "#bbf7d0";
  ctx.lineWidth = 2;
  roundRect(ctx, 1, 1, CARD_WIDTH - 2, CARD_HEIGHT - 2, 20);
  ctx.stroke();

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Failed to export ID card"));
      },
      "image/png",
      1
    );
  });
}

export function downloadStaffIdCard(blob: Blob, employeeNo: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `id-card-${employeeNo}.png`;
  link.click();
  URL.revokeObjectURL(url);
}

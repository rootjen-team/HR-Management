import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { staff } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requirePermission } from "@/lib/api-utils";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !requirePermission(user, "staff:crud")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const result = await db.select().from(staff).where(eq(staff.id, id)).limit(1);
  if (result.length === 0) {
    return NextResponse.json({ error: "Staff not found" }, { status: 404 });
  }

  let qrCode = result[0].qrCode;
  if (!qrCode) {
    qrCode = await QRCode.toDataURL(id, { width: 300, margin: 2 });
    await db.update(staff).set({ qrCode }).where(eq(staff.id, id));
  }

  return NextResponse.json({
    staffId: id,
    employeeNo: result[0].employeeNo,
    fullName: result[0].fullName,
    qrCode,
    qrPayload: id,
  });
}

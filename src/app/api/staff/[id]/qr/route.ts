import { NextRequest, NextResponse } from "next/server";
import { generateStaffQr } from "@/lib/staff-qr";
import { isLegacyQrCode, DEFAULT_QR_SIZE, EXPORT_QR_SIZE } from "@/lib/staff-qr-colors";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { staff } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requirePermission } from "@/lib/api-utils";
import { withTenant } from "@/lib/with-tenant";
import { loadTenantForRequest } from "@/lib/api-tenant";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !(await requirePermission(user, "staff:view"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenantResult = await loadTenantForRequest(request, user);
  if ("error" in tenantResult) return tenantResult.error;
  const { tenant } = tenantResult;

  const { id } = await params;
  const sizeParam = request.nextUrl.searchParams.get("size");
  const requestedSize = sizeParam
    ? Math.min(Math.max(parseInt(sizeParam, 10) || DEFAULT_QR_SIZE, 256), EXPORT_QR_SIZE)
    : null;

  const result = await db
    .select()
    .from(staff)
    .where(withTenant(tenant.id, staff.tenantId, eq(staff.id, id)))
    .limit(1);
  if (result.length === 0) {
    return NextResponse.json({ error: "Staff not found" }, { status: 404 });
  }

  let qrCode = result[0].qrCode;

  if (requestedSize) {
    qrCode = await generateStaffQr(id, requestedSize);
  } else if (!qrCode || isLegacyQrCode(qrCode)) {
    qrCode = await generateStaffQr(id);
    await db
      .update(staff)
      .set({ qrCode })
      .where(withTenant(tenant.id, staff.tenantId, eq(staff.id, id)));
  }

  return NextResponse.json({
    staffId: id,
    employeeNo: result[0].employeeNo,
    fullName: result[0].fullName,
    qrCode,
    qrPayload: id,
  });
}

import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { attendance } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requirePermission } from "@/lib/api-utils";
import { staffLookupSchema } from "@/lib/validations";
import {
  resolveStaffByIdentifier,
  INACTIVE_STAFF_ATTENDANCE_MESSAGE,
  getFirstValidationError,
} from "@/lib/staff-resolve";
import { getTodayDate, parseDateString } from "@/lib/utils";
import { getAppTimezone } from "@/lib/app-timezone";
import { withTenant } from "@/lib/with-tenant";
import { loadTenantForRequest } from "@/lib/api-tenant";

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthFromRequest(request);
    if (!requireAuth(user) || !(await requirePermission(user, "attendance_scan:view"))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const tenantResult = await loadTenantForRequest(request, user);
    if ("error" in tenantResult) return tenantResult.error;
    const { tenant } = tenantResult;

    const body = await request.json();
    const parsed = staffLookupSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstValidationError(parsed.error) },
        { status: 400 },
      );
    }

    const resolved = await resolveStaffByIdentifier(parsed.data.staffId, tenant.id);
    if (!resolved) {
      return NextResponse.json(
        { error: "Staff not found. Scan a valid QR code or enter a correct employee number." },
        { status: 404 },
      );
    }

    if (resolved.status !== "active") {
      return NextResponse.json(
        { error: INACTIVE_STAFF_ATTENDANCE_MESSAGE, staffName: resolved.fullName },
        { status: 403 },
      );
    }

    const timeZone = await getAppTimezone(tenant.id);
    const today = getTodayDate(timeZone);
    const existing = await db
      .select({
        checkIn: attendance.checkIn,
        checkOut: attendance.checkOut,
        status: attendance.status,
      })
      .from(attendance)
      .where(
        withTenant(
          tenant.id,
          attendance.tenantId,
          eq(attendance.staffId, resolved.id),
          eq(attendance.date, parseDateString(today)),
        ),
      )
      .limit(1);

    const record = existing[0] ?? null;
    const hasCheckIn = !!record?.checkIn;
    const hasCheckOut = !!record?.checkOut;
    const canCheckIn = !hasCheckIn;
    const canCheckOut = hasCheckIn && !hasCheckOut;
    const suggestedType = canCheckOut ? "check_out" : "check_in";

    return NextResponse.json({
      staffId: resolved.id,
      fullName: resolved.fullName,
      employeeNo: resolved.employeeNo,
      suggestedType,
      canCheckIn,
      canCheckOut,
      today: record
        ? {
            checkIn: record.checkIn?.toISOString() ?? null,
            checkOut: record.checkOut?.toISOString() ?? null,
            status: record.status,
          }
        : null,
    });
  } catch (error) {
    console.error("Attendance lookup error:", error);
    return NextResponse.json(
      { error: "Failed to look up staff. Please try again." },
      { status: 500 },
    );
  }
}

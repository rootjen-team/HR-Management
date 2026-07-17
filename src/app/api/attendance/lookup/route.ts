import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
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

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthFromRequest(request);
    if (!requireAuth(user) || !requirePermission(user, "attendance_scan:view")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = staffLookupSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstValidationError(parsed.error) },
        { status: 400 },
      );
    }

    const resolved = await resolveStaffByIdentifier(parsed.data.staffId);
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

    const today = getTodayDate();
    const existing = await db
      .select({
        checkIn: attendance.checkIn,
        checkOut: attendance.checkOut,
        status: attendance.status,
      })
      .from(attendance)
      .where(
        and(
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

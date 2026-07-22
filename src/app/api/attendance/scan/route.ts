import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { db } from "@/db";
import { staff, attendance, attendanceLogs, shifts } from "@/db/schema";
import {
  getAuthFromRequest,
  requireAuth,
  requirePermission,
  createAuditLog,
  resolveUserIdForDb,
} from "@/lib/api-utils";
import { scanAttendanceSchema } from "@/lib/validations";
import { getMinimumCheckoutGapMinutes } from "@/lib/settings";
import { isLateCheckIn, computeHoursWorked } from "@/lib/attendance-metrics";
import { resolveStaffShiftContext } from "@/lib/attendance-shift";
import { getAppTimezone } from "@/lib/app-timezone";
import { getTodayDate, parseDateString } from "@/lib/utils";
import {
  resolveStaffByIdentifier,
  INACTIVE_STAFF_ATTENDANCE_MESSAGE,
  getFirstValidationError,
} from "@/lib/staff-resolve";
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

    const performedBy = await resolveUserIdForDb(user.userId, user.email);

    const body = await request.json();
    const parsed = scanAttendanceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstValidationError(parsed.error) },
        { status: 400 }
      );
    }

    const { staffId: staffIdentifier, type } = parsed.data;
    const timeZone = await getAppTimezone(tenant.id);
    const today = getTodayDate(timeZone);
    const now = new Date();

    const resolved = await resolveStaffByIdentifier(staffIdentifier, tenant.id);
    if (!resolved) {
      return NextResponse.json(
        { error: "Staff not found. Scan a valid QR code or enter a correct employee number." },
        { status: 404 }
      );
    }

    if (resolved.status !== "active") {
      return NextResponse.json(
        { error: INACTIVE_STAFF_ATTENDANCE_MESSAGE, staffName: resolved.fullName },
        { status: 403 }
      );
    }

    const staffId = resolved.id;

    const staffMember = await db
      .select({
        id: staff.id,
        fullName: staff.fullName,
        employeeNo: staff.employeeNo,
        status: staff.status,
        shiftStartTime: staff.shiftStartTime,
        shiftEndTime: staff.shiftEndTime,
        legacyShiftStart: shifts.startTime,
        legacyShiftEnd: shifts.endTime,
        gracePeriodMinutes: shifts.gracePeriodMinutes,
      })
      .from(staff)
      .leftJoin(
        shifts,
        and(eq(staff.defaultShiftId, shifts.id), eq(shifts.tenantId, tenant.id))
      )
      .where(withTenant(tenant.id, staff.tenantId, eq(staff.id, staffId)))
      .limit(1);

    if (staffMember.length === 0) {
      return NextResponse.json({ error: "Invalid QR code - staff not found" }, { status: 404 });
    }

    const existing = await db
      .select()
      .from(attendance)
      .where(
        withTenant(
          tenant.id,
          attendance.tenantId,
          eq(attendance.staffId, staffId),
          eq(attendance.date, parseDateString(today))
        )
      )
      .limit(1);

    if (type === "check_in") {
      if (existing.length > 0 && existing[0].checkIn) {
        return NextResponse.json(
          { error: "Duplicate scan - already checked in today", staffName: staffMember[0].fullName },
          { status: 400 }
        );
      }

      let status: "present" | "late" = "present";
      const shiftContext = await resolveStaffShiftContext(staffMember[0], tenant.id);
      if (
        shiftContext.shiftStartTime &&
        isLateCheckIn(
          now,
          shiftContext.shiftStartTime,
          shiftContext.gracePeriodMinutes,
          timeZone
        )
      ) {
        status = "late";
      }

      if (existing.length > 0) {
        await db
          .update(attendance)
          .set({ checkIn: now, status: status === "late" ? "late" : "working" })
          .where(withTenant(tenant.id, attendance.tenantId, eq(attendance.id, existing[0].id)));

        await db.insert(attendanceLogs).values({
          tenantId: tenant.id,
          attendanceId: existing[0].id,
          staffId,
          action: "check_in",
          performedBy: performedBy ?? undefined,
        });
      } else {
        const result = await db.insert(attendance).values({
          tenantId: tenant.id,
          staffId,
          date: parseDateString(today),
          checkIn: now,
          status: status === "late" ? "late" : "working",
          manual: false,
        });

        const insertId = result[0].insertId;

        await db.insert(attendanceLogs).values({
          tenantId: tenant.id,
          attendanceId: insertId,
          staffId,
          action: "check_in",
          performedBy: performedBy ?? undefined,
        });
      }

      await createAuditLog(
        user.userId,
        "check_in",
        "attendance",
        staffId,
        `${staffMember[0].fullName} checked in`,
        undefined,
        { tenantId: tenant.id }
      );

      return NextResponse.json({
        success: true,
        message: `${staffMember[0].fullName} checked in successfully`,
        staffName: staffMember[0].fullName,
        type: "check_in",
        status,
        time: now.toISOString(),
      });
    }

    if (type === "check_out") {
      if (existing.length === 0 || !existing[0].checkIn) {
        return NextResponse.json(
          { error: "Cannot check out - not checked in today", staffName: staffMember[0].fullName },
          { status: 400 }
        );
      }

      if (existing[0].checkOut) {
        return NextResponse.json(
          { error: "Duplicate scan - already checked out today", staffName: staffMember[0].fullName },
          { status: 400 }
        );
      }

      const minGapMinutes = await getMinimumCheckoutGapMinutes(tenant.id);
      const checkInTime = new Date(existing[0].checkIn);
      const minutesWorked = (now.getTime() - checkInTime.getTime()) / (1000 * 60);
      const hoursWorked = computeHoursWorked(checkInTime, now);

      if (minutesWorked < minGapMinutes) {
        const gapLabel =
          minGapMinutes >= 60
            ? `${minGapMinutes / 60} hour(s)`
            : `${minGapMinutes} minute(s)`;
        return NextResponse.json(
          {
            error: `Early checkout - minimum ${gapLabel} required before checkout`,
            staffName: staffMember[0].fullName,
            hoursWorked,
            code: "EARLY_CHECKOUT",
          },
          { status: 400 }
        );
      }

      await db
        .update(attendance)
        .set({ checkOut: now, status: "checked_out" })
        .where(withTenant(tenant.id, attendance.tenantId, eq(attendance.id, existing[0].id)));

      await db.insert(attendanceLogs).values({
        tenantId: tenant.id,
        attendanceId: existing[0].id,
        staffId,
        action: "check_out",
        performedBy: performedBy ?? undefined,
      });

      await createAuditLog(
        user.userId,
        "check_out",
        "attendance",
        staffId,
        `${staffMember[0].fullName} checked out`,
        undefined,
        { tenantId: tenant.id }
      );

      return NextResponse.json({
        success: true,
        message: `${staffMember[0].fullName} checked out successfully`,
        staffName: staffMember[0].fullName,
        type: "check_out",
        time: now.toISOString(),
        hoursWorked,
      });
    }

    return NextResponse.json({ error: "Invalid scan type" }, { status: 400 });
  } catch (error) {
    console.error("Attendance scan error:", error);
    const err = error as { code?: string };
    if (err.code === "ETIMEDOUT" || err.code === "ECONNREFUSED" || err.code === "ENOTFOUND") {
      return NextResponse.json(
        { error: "Database connection failed. Please try again in a moment." },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { error: "Failed to process scan. Please try again." },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { db } from "@/db";
import { staff, attendance, attendanceLogs, shifts } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requirePermission, createAuditLog, resolveUserIdForDb } from "@/lib/api-utils";
import { manualAttendanceSchema } from "@/lib/validations";
import { parseDateString } from "@/lib/utils";
import { isLateCheckIn } from "@/lib/attendance-metrics";
import { resolveStaffShiftContext } from "@/lib/attendance-shift";
import { getAppTimezone } from "@/lib/app-timezone";
import { parseDateTimeInTimezone } from "@/lib/timezone-utils";
import { INACTIVE_STAFF_ATTENDANCE_MESSAGE, getFirstValidationError } from "@/lib/staff-resolve";
import { withTenant } from "@/lib/with-tenant";
import { loadTenantForRequest } from "@/lib/api-tenant";

export async function POST(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !(await requirePermission(user, "attendance_manual:create"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

    const tenantResult = await loadTenantForRequest(request, user);
    if ("error" in tenantResult) return tenantResult.error;
    const { tenant } = tenantResult;

  const body = await request.json();
  const parsed = manualAttendanceSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: getFirstValidationError(parsed.error) },
      { status: 400 }
    );
  }

  const { staffId, date, time, type, reason } = parsed.data;

  const performedBy = await resolveUserIdForDb(user.userId, user.email);
  const createdBy = performedBy;

  const staffMember = await db
    .select({
      id: staff.id,
      fullName: staff.fullName,
      status: staff.status,
      shiftStartTime: staff.shiftStartTime,
      shiftEndTime: staff.shiftEndTime,
      legacyShiftStart: shifts.startTime,
      legacyShiftEnd: shifts.endTime,
      gracePeriodMinutes: shifts.gracePeriodMinutes,
    })
    .from(staff)
    .leftJoin(shifts, eq(staff.defaultShiftId, shifts.id))
    .where(and(eq(staff.tenantId, tenant.id), eq(staff.id, staffId)))
    .limit(1);
  if (staffMember.length === 0) {
    return NextResponse.json({ error: "Staff not found" }, { status: 404 });
  }

  if (staffMember[0].status !== "active") {
    return NextResponse.json({ error: INACTIVE_STAFF_ATTENDANCE_MESSAGE }, { status: 403 });
  }

  const timeZone = await getAppTimezone(tenant.id);
  const timestamp = parseDateTimeInTimezone(date, time, timeZone);

  const existing = await db
    .select()
    .from(attendance)
    .where(and(eq(attendance.tenantId, tenant.id), eq(attendance.staffId, staffId), eq(attendance.date, parseDateString(date))))
    .limit(1);

  const resolveCheckInStatus = async () => {
    const shiftContext = await resolveStaffShiftContext(staffMember[0], tenant.id);
    if (
      shiftContext.shiftStartTime &&
      isLateCheckIn(
        timestamp,
        shiftContext.shiftStartTime,
        shiftContext.gracePeriodMinutes,
        timeZone
      )
    ) {
      return "late" as const;
    }
    return "working" as const;
  };

  if (type === "check_in") {
    if (existing.length > 0 && existing[0].checkIn) {
      return NextResponse.json({ error: "Already checked in for this date" }, { status: 400 });
    }

    const checkInStatus = await resolveCheckInStatus();

    if (existing.length > 0) {
      await db
        .update(attendance)
        .set({
          checkIn: timestamp,
          status: checkInStatus,
          manual: true,
          createdBy: createdBy ?? undefined,
        })
        .where(and(eq(attendance.tenantId, tenant.id), eq(attendance.id, existing[0].id)));

      await db.insert(attendanceLogs).values({
        tenantId: tenant.id,
        attendanceId: existing[0].id,
        staffId,
        action: "manual_edit",
        performedBy: performedBy ?? undefined,
        reason,
        metadata: JSON.stringify({ type: "check_in", time: timestamp.toISOString() }),
      });
    } else {
      const result = await db.insert(attendance).values({
        tenantId: tenant.id,
        staffId,
        date: parseDateString(date),
        checkIn: timestamp,
        status: checkInStatus,
        manual: true,
        createdBy: createdBy ?? undefined,
      });

      await db.insert(attendanceLogs).values({
        tenantId: tenant.id,
        attendanceId: result[0].insertId,
        staffId,
        action: "manual_edit",
        performedBy: performedBy ?? undefined,
        reason,
        metadata: JSON.stringify({ type: "check_in", time: timestamp.toISOString() }),
      });
    }
  } else {
    if (existing.length === 0 || !existing[0].checkIn) {
      return NextResponse.json({ error: "No check-in found for this date" }, { status: 400 });
    }

    if (existing[0].checkOut) {
      return NextResponse.json({ error: "Already checked out for this date" }, { status: 400 });
    }

    await db
      .update(attendance)
      .set({ checkOut: timestamp, status: "checked_out", manual: true, createdBy: createdBy ?? undefined })
      .where(and(eq(attendance.tenantId, tenant.id), eq(attendance.id, existing[0].id)));

    await db.insert(attendanceLogs).values({
      tenantId: tenant.id,
      attendanceId: existing[0].id,
      staffId,
      action: "manual_edit",
      performedBy: user.userId,
      reason,
      metadata: JSON.stringify({ type: "check_out", time: timestamp.toISOString() }),
    });
  }

  await createAuditLog(
    user.userId,
    "manual_attendance",
    "attendance",
    staffId,
    `Manual ${type} for ${staffMember[0].fullName} on ${date}. Reason: ${reason}`
  );

  return NextResponse.json({
    success: true,
    message: `Manual ${type.replace("_", " ")} recorded for ${staffMember[0].fullName}`,
  });
}

export async function GET(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !(await requirePermission(user, "attendance_manual:view"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date");

  const conditions = date ? eq(attendance.date, parseDateString(date)) : undefined;

  const result = await db
    .select({
      id: attendance.id,
      staffId: attendance.staffId,
      employeeNo: staff.employeeNo,
      fullName: staff.fullName,
      date: attendance.date,
      checkIn: attendance.checkIn,
      checkOut: attendance.checkOut,
      status: attendance.status,
      manual: attendance.manual,
    })
    .from(attendance)
    .innerJoin(staff, eq(attendance.staffId, staff.id))
    .where(conditions)
    .orderBy(staff.fullName);

  return NextResponse.json(result);
}

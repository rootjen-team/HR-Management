import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { db } from "@/db";
import { staff, attendance, attendanceLogs, shifts } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requirePermission, createAuditLog, resolveUserIdForDb } from "@/lib/api-utils";
import { scanAttendanceSchema } from "@/lib/validations";
import { getMinimumCheckoutGapMinutes, getSetting } from "@/lib/settings";
import { getTodayDate, parseDateString } from "@/lib/utils";
import {
  resolveStaffByIdentifier,
  INACTIVE_STAFF_ATTENDANCE_MESSAGE,
  getFirstValidationError,
} from "@/lib/staff-resolve";

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthFromRequest(request);
    if (!requireAuth(user) || !requirePermission(user, "attendance_scan:view")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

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
  const today = getTodayDate();
  const now = new Date();

  const resolved = await resolveStaffByIdentifier(staffIdentifier);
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
      legacyShiftStart: shifts.startTime,
      gracePeriodMinutes: shifts.gracePeriodMinutes,
      lateThresholdMinutes: shifts.lateThresholdMinutes,
    })
    .from(staff)
    .leftJoin(shifts, eq(staff.defaultShiftId, shifts.id))
    .where(eq(staff.id, staffId))
    .limit(1);

  if (staffMember.length === 0) {
    return NextResponse.json({ error: "Invalid QR code - staff not found" }, { status: 404 });
  }

  const existing = await db
    .select()
    .from(attendance)
    .where(and(eq(attendance.staffId, staffId), eq(attendance.date, parseDateString(today))))
    .limit(1);

  if (type === "check_in") {
    if (existing.length > 0 && existing[0].checkIn) {
      return NextResponse.json(
        { error: "Duplicate scan - already checked in today", staffName: staffMember[0].fullName },
        { status: 400 }
      );
    }

    let status: "present" | "late" = "present";
    const shiftStartTime = staffMember[0].shiftStartTime || staffMember[0].legacyShiftStart;
    if (shiftStartTime) {
      const [hours, minutes] = shiftStartTime.split(":").map(Number);
      const shiftStart = new Date(now);
      shiftStart.setHours(hours, minutes, 0, 0);
      const graceMinutes =
        staffMember[0].gracePeriodMinutes ||
        parseInt(await getSetting("grace_minutes", "15"), 10) ||
        15;
      const lateThreshold =
        staffMember[0].lateThresholdMinutes || graceMinutes + 15;
      const graceEnd = new Date(shiftStart.getTime() + graceMinutes * 60000);
      const lateEnd = new Date(shiftStart.getTime() + lateThreshold * 60000);

      if (now > lateEnd) status = "late";
      else if (now > graceEnd) status = "late";
    }

    if (existing.length > 0) {
      await db
        .update(attendance)
        .set({ checkIn: now, status: status === "late" ? "late" : "working" })
        .where(eq(attendance.id, existing[0].id));

      await db.insert(attendanceLogs).values({
        attendanceId: existing[0].id,
        staffId,
        action: "check_in",
        performedBy: performedBy ?? undefined,
      });
    } else {
      const result = await db.insert(attendance).values({
        staffId,
        date: parseDateString(today),
        checkIn: now,
        status: status === "late" ? "late" : "working",
        manual: false,
      });

      const insertId = result[0].insertId;

      await db.insert(attendanceLogs).values({
        attendanceId: insertId,
        staffId,
        action: "check_in",
        performedBy: performedBy ?? undefined,
      });
    }

    await createAuditLog(user.userId, "check_in", "attendance", staffId, `${staffMember[0].fullName} checked in`);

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

    const minGapMinutes = await getMinimumCheckoutGapMinutes();
    const checkInTime = new Date(existing[0].checkIn);
    const minutesWorked = (now.getTime() - checkInTime.getTime()) / (1000 * 60);
    const hoursWorked = minutesWorked / 60;

    if (minutesWorked < minGapMinutes) {
      const gapLabel =
        minGapMinutes >= 60
          ? `${minGapMinutes / 60} hour(s)`
          : `${minGapMinutes} minute(s)`;
      return NextResponse.json(
        {
          error: `Early checkout - minimum ${gapLabel} required before checkout`,
          staffName: staffMember[0].fullName,
          hoursWorked: Math.round(hoursWorked * 100) / 100,
          code: "EARLY_CHECKOUT",
        },
        { status: 400 }
      );
    }

    await db
      .update(attendance)
      .set({ checkOut: now, status: "checked_out" })
      .where(eq(attendance.id, existing[0].id));

    await db.insert(attendanceLogs).values({
      attendanceId: existing[0].id,
      staffId,
      action: "check_out",
      performedBy: performedBy ?? undefined,
    });

    await createAuditLog(user.userId, "check_out", "attendance", staffId, `${staffMember[0].fullName} checked out`);

    return NextResponse.json({
      success: true,
      message: `${staffMember[0].fullName} checked out successfully`,
      staffName: staffMember[0].fullName,
      type: "check_out",
      time: now.toISOString(),
      hoursWorked: Math.round(hoursWorked * 100) / 100,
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

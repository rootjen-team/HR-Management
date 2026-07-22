import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { db } from "@/db";
import { attendance, attendanceLogs, staff } from "@/db/schema";
import {
  getAuthFromRequest,
  requireAuth,
  requirePermission,
  createAuditLog,
  resolveUserIdForDb,
} from "@/lib/api-utils";
import { markLeaveSchema } from "@/lib/validations";
import { parseDateString } from "@/lib/utils";
import { withTenant } from "@/lib/with-tenant";
import { loadTenantForRequest } from "@/lib/api-tenant";

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthFromRequest(request);
    if (!requireAuth(user) || !(await requirePermission(user, "attendance_reports:mark_leave"))) {
      return NextResponse.json({ error: "Forbidden - admin only" }, { status: 403 });
    }

    const tenantResult = await loadTenantForRequest(request, user);
    if ("error" in tenantResult) return tenantResult.error;
    const { tenant } = tenantResult;

    const body = await request.json();
    const parsed = markLeaveSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { attendanceId, staffId, date, reason } = parsed.data;
    const performedBy = await resolveUserIdForDb(user.userId, user.email);

    if (attendanceId != null) {
      const record = await db
        .select({
          id: attendance.id,
          staffId: attendance.staffId,
          checkIn: attendance.checkIn,
          checkOut: attendance.checkOut,
          status: attendance.status,
          fullName: staff.fullName,
        })
        .from(attendance)
        .innerJoin(staff, eq(attendance.staffId, staff.id))
        .where(and(eq(attendance.tenantId, tenant.id), eq(attendance.id, attendanceId)))
        .limit(1);

      if (record.length === 0) {
        return NextResponse.json({ error: "Attendance record not found" }, { status: 404 });
      }

      const row = record[0];

      if (row.status === "leave") {
        return NextResponse.json({ error: "Already marked as leave" }, { status: 400 });
      }

      if (row.status !== "absent") {
        return NextResponse.json(
          { error: "Only absent staff can be marked as leave" },
          { status: 400 }
        );
      }

      await db.update(attendance).set({ status: "leave" }).where(and(eq(attendance.tenantId, tenant.id), eq(attendance.id, attendanceId)));

      await db.insert(attendanceLogs).values({
        tenantId: tenant.id,
        attendanceId,
        staffId: row.staffId,
        action: "manual_edit",
        performedBy: performedBy ?? undefined,
        reason: `Marked as leave: ${reason}`,
      });

      await createAuditLog(
        user.userId,
        "mark_leave",
        "attendance",
        String(attendanceId),
        `${row.fullName} marked as leave - ${reason}`
      );

      return NextResponse.json({ success: true, message: "Marked as leave day" });
    }

    if (!staffId || !date) {
      return NextResponse.json({ error: "Staff and date are required" }, { status: 400 });
    }

    const staffMember = await db
      .select({ id: staff.id, fullName: staff.fullName, status: staff.status })
      .from(staff)
      .where(and(eq(staff.tenantId, tenant.id), eq(staff.id, staffId)))
      .limit(1);

    if (staffMember.length === 0) {
      return NextResponse.json({ error: "Staff not found" }, { status: 404 });
    }

    if (staffMember[0].status !== "active") {
      return NextResponse.json({ error: "Staff is not active" }, { status: 400 });
    }

    const parsedDate = parseDateString(date);
    const existing = await db
      .select({
        id: attendance.id,
        checkIn: attendance.checkIn,
        checkOut: attendance.checkOut,
        status: attendance.status,
      })
      .from(attendance)
      .where(and(eq(attendance.tenantId, tenant.id), eq(attendance.staffId, staffId), eq(attendance.date, parsedDate)))
      .limit(1);

    if (existing.length > 0) {
      const row = existing[0];

      if (row.status === "leave") {
        return NextResponse.json({ error: "Already marked as leave" }, { status: 400 });
      }

      if (row.checkIn || row.checkOut || !["absent"].includes(row.status)) {
        return NextResponse.json(
          { error: "Only absent staff can be marked as leave" },
          { status: 400 }
        );
      }

      await db.update(attendance).set({ status: "leave" }).where(and(eq(attendance.tenantId, tenant.id), eq(attendance.id, row.id)));

      await db.insert(attendanceLogs).values({
        tenantId: tenant.id,
        attendanceId: row.id,
        staffId,
        action: "manual_edit",
        performedBy: performedBy ?? undefined,
        reason: `Marked as leave: ${reason}`,
      });

      await createAuditLog(
        user.userId,
        "mark_leave",
        "attendance",
        String(row.id),
        `${staffMember[0].fullName} marked as leave - ${reason}`
      );

      return NextResponse.json({ success: true, message: "Marked as leave day" });
    }

    const result = await db.insert(attendance).values({
      tenantId: tenant.id,
      staffId,
      date: parsedDate,
      status: "leave",
      manual: true,
      createdBy: performedBy ?? undefined,
    });

    const newAttendanceId = result[0].insertId;

    await db.insert(attendanceLogs).values({
      tenantId: tenant.id,
      attendanceId: newAttendanceId,
      staffId,
      action: "manual_edit",
      performedBy: performedBy ?? undefined,
      reason: `Marked as leave: ${reason}`,
    });

    await createAuditLog(
      user.userId,
      "mark_leave",
      "attendance",
      String(newAttendanceId),
      `${staffMember[0].fullName} marked as leave - ${reason}`
    );

    return NextResponse.json({ success: true, message: "Marked as leave day" });
  } catch (error) {
    console.error("Mark leave error:", error);
    return NextResponse.json({ error: "Failed to mark leave" }, { status: 500 });
  }
}

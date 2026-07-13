import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { attendance, attendanceLogs, staff } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requirePermission, createAuditLog, resolveUserIdForDb } from "@/lib/api-utils";
import { markLeaveSchema } from "@/lib/validations";

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthFromRequest(request);
    if (!requireAuth(user) || !requirePermission(user, "attendance_reports:mark_leave")) {
      return NextResponse.json({ error: "Forbidden - admin only" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = markLeaveSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { attendanceId, reason } = parsed.data;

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
      .where(eq(attendance.id, attendanceId))
      .limit(1);

    if (record.length === 0) {
      return NextResponse.json({ error: "Attendance record not found" }, { status: 404 });
    }

    const row = record[0];

    if (!row.checkIn || row.checkOut) {
      return NextResponse.json(
        { error: "Only missing checkout records can be marked as leave" },
        { status: 400 }
      );
    }

    if (row.status === "leave") {
      return NextResponse.json({ error: "Already marked as leave" }, { status: 400 });
    }

    await db
      .update(attendance)
      .set({ status: "leave" })
      .where(eq(attendance.id, attendanceId));

    const performedBy = await resolveUserIdForDb(user.userId, user.email);

    await db.insert(attendanceLogs).values({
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
  } catch (error) {
    console.error("Mark leave error:", error);
    return NextResponse.json({ error: "Failed to mark leave" }, { status: 500 });
  }
}

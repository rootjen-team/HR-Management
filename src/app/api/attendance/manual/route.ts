import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { db } from "@/db";
import { staff, attendance, attendanceLogs } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requirePermission, createAuditLog } from "@/lib/api-utils";
import { manualAttendanceSchema } from "@/lib/validations";
import { parseDateString } from "@/lib/utils";

export async function POST(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !requirePermission(user, "attendance:manual")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = manualAttendanceSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { staffId, date, time, type, reason } = parsed.data;

  const staffMember = await db.select().from(staff).where(eq(staff.id, staffId)).limit(1);
  if (staffMember.length === 0) {
    return NextResponse.json({ error: "Staff not found" }, { status: 404 });
  }

  const timestamp = new Date(`${date}T${time}`);

  const existing = await db
    .select()
    .from(attendance)
    .where(and(eq(attendance.staffId, staffId), eq(attendance.date, parseDateString(date))))
    .limit(1);

  if (type === "check_in") {
    if (existing.length > 0 && existing[0].checkIn) {
      return NextResponse.json({ error: "Already checked in for this date" }, { status: 400 });
    }

    if (existing.length > 0) {
      await db
        .update(attendance)
        .set({ checkIn: timestamp, status: "working", manual: true, createdBy: user.userId })
        .where(eq(attendance.id, existing[0].id));

      await db.insert(attendanceLogs).values({
        attendanceId: existing[0].id,
        staffId,
        action: "manual_edit",
        performedBy: user.userId,
        reason,
        metadata: JSON.stringify({ type: "check_in", time: timestamp.toISOString() }),
      });
    } else {
      const result = await db.insert(attendance).values({
        staffId,
        date: parseDateString(date),
        checkIn: timestamp,
        status: "working",
        manual: true,
        createdBy: user.userId,
      });

      await db.insert(attendanceLogs).values({
        attendanceId: result[0].insertId,
        staffId,
        action: "manual_edit",
        performedBy: user.userId,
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
      .set({ checkOut: timestamp, status: "checked_out", manual: true, createdBy: user.userId })
      .where(eq(attendance.id, existing[0].id));

    await db.insert(attendanceLogs).values({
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
  if (!requireAuth(user)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

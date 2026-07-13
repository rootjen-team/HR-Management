import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { staff, sections, shifts } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requirePermission, createAuditLog } from "@/lib/api-utils";
import { staffSchema } from "@/lib/validations";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !requirePermission(user, "staff:crud")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const result = await db
    .select({
      id: staff.id,
      employeeNo: staff.employeeNo,
      fullName: staff.fullName,
      mobile: staff.mobile,
      nic: staff.nic,
      gender: staff.gender,
      sectionId: staff.sectionId,
      sectionName: sections.name,
      designation: staff.designation,
      defaultShiftId: staff.defaultShiftId,
      shiftName: shifts.name,
      status: staff.status,
      notes: staff.notes,
      qrCode: staff.qrCode,
      createdAt: staff.createdAt,
      updatedAt: staff.updatedAt,
    })
    .from(staff)
    .leftJoin(sections, eq(staff.sectionId, sections.id))
    .leftJoin(shifts, eq(staff.defaultShiftId, shifts.id))
    .where(eq(staff.id, id))
    .limit(1);

  if (result.length === 0) {
    return NextResponse.json({ error: "Staff not found" }, { status: 404 });
  }

  return NextResponse.json(result[0]);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !requirePermission(user, "staff:crud")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  const parsed = staffSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const existing = await db.select().from(staff).where(eq(staff.id, id)).limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Staff not found" }, { status: 404 });
  }

  await db
    .update(staff)
    .set({
      ...parsed.data,
      sectionId: parsed.data.sectionId || null,
      defaultShiftId: parsed.data.defaultShiftId || null,
    })
    .where(eq(staff.id, id));

  await createAuditLog(user.userId, "update", "staff", id, `Updated staff: ${parsed.data.fullName}`);

  return NextResponse.json({ success: true });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !requirePermission(user, "staff:crud")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const existing = await db.select().from(staff).where(eq(staff.id, id)).limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Staff not found" }, { status: 404 });
  }

  await db.update(staff).set({ status: "inactive" }).where(eq(staff.id, id));

  await createAuditLog(user.userId, "deactivate", "staff", id, `Deactivated staff: ${existing[0].fullName}`);

  return NextResponse.json({ success: true });
}

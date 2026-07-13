import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import QRCode from "qrcode";
import { eq, like, or, and } from "drizzle-orm";
import { db } from "@/db";
import { staff, sections, shifts } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requirePermission, createAuditLog } from "@/lib/api-utils";
import { staffSchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !requirePermission(user, "staff:crud")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") || "";
  const status = searchParams.get("status");
  const sectionId = searchParams.get("sectionId");

  const conditions = [];
  if (search) {
    conditions.push(
      or(
        like(staff.fullName, `%${search}%`),
        like(staff.employeeNo, `%${search}%`),
        like(staff.mobile, `%${search}%`)
      )
    );
  }
  if (status) conditions.push(eq(staff.status, status as "active" | "inactive"));
  if (sectionId) conditions.push(eq(staff.sectionId, parseInt(sectionId)));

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
      createdAt: staff.createdAt,
      updatedAt: staff.updatedAt,
    })
    .from(staff)
    .leftJoin(sections, eq(staff.sectionId, sections.id))
    .leftJoin(shifts, eq(staff.defaultShiftId, shifts.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(staff.fullName);

  return NextResponse.json(result);
}

export async function POST(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !requirePermission(user, "staff:crud")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = staffSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const staffId = uuidv4();
  const qrDataUrl = await QRCode.toDataURL(staffId, { width: 300, margin: 2 });

  await db.insert(staff).values({
    id: staffId,
    ...parsed.data,
    sectionId: parsed.data.sectionId || null,
    defaultShiftId: parsed.data.defaultShiftId || null,
    qrCode: qrDataUrl,
  });

  await createAuditLog(user.userId, "create", "staff", staffId, `Created staff: ${parsed.data.fullName}`);

  return NextResponse.json({ id: staffId }, { status: 201 });
}

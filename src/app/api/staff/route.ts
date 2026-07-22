import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { generateStaffQr } from "@/lib/staff-qr";
import { eq, like, or, and, desc, sql } from "drizzle-orm";
import { db } from "@/db";
import { staff, sections, shifts } from "@/db/schema";
import {
  getAuthFromRequest,
  requireAuth,
  requirePermission,
  requireAnyPermission,
  createAuditLog,
} from "@/lib/api-utils";
import { staffSchema } from "@/lib/validations";
import { generateEmployeeNo, buildFullName } from "@/lib/employee-no";
import { formatShiftInterval, normalizeTimeToDb } from "@/lib/time-utils";
import {
  findStaffContactConflicts,
  buildStaffContactFieldErrors,
  getStaffMutationError,
} from "@/lib/staff-mutation";
import { withTenant } from "@/lib/with-tenant";
import { loadTenantForRequest } from "@/lib/api-tenant";

function resolveShiftLabel(
  staffStart?: string | null,
  staffEnd?: string | null,
  shiftStart?: string | null,
  shiftEnd?: string | null,
  shiftName?: string | null
) {
  if (staffStart && staffEnd) return formatShiftInterval(staffStart, staffEnd);
  if (shiftStart && shiftEnd) return formatShiftInterval(shiftStart, shiftEnd);
  return shiftName || null;
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthFromRequest(request);
    if (
      !requireAuth(user) ||
      !(await requireAnyPermission(user, [
        "staff:view",
        "attendance_reports:view",
        "attendance_reports_today:view",
        "attendance_manual:view",
      ]))
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const tenantResult = await loadTenantForRequest(request, user);
    if ("error" in tenantResult) return tenantResult.error;
    const { tenant } = tenantResult;

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status");
    const sectionId = searchParams.get("sectionId");

    const conditions = [];
    if (search) {
      conditions.push(
        or(
          like(staff.fullName, `%${search}%`),
          like(staff.firstName, `%${search}%`),
          like(staff.lastName, `%${search}%`),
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
        firstName: staff.firstName,
        lastName: staff.lastName,
        fullName: staff.fullName,
        mobile: staff.mobile,
        nic: staff.nic,
        gender: staff.gender,
        sectionId: staff.sectionId,
        sectionName: sections.name,
        shiftStartTime: staff.shiftStartTime,
        shiftEndTime: staff.shiftEndTime,
        defaultShiftId: staff.defaultShiftId,
        shiftName: shifts.name,
        legacyShiftStart: shifts.startTime,
        legacyShiftEnd: shifts.endTime,
        status: staff.status,
        notes: staff.notes,
        createdAt: staff.createdAt,
        updatedAt: staff.updatedAt,
      })
      .from(staff)
      .leftJoin(
        sections,
        and(eq(staff.sectionId, sections.id), eq(sections.tenantId, tenant.id))
      )
      .leftJoin(
        shifts,
        and(eq(staff.defaultShiftId, shifts.id), eq(shifts.tenantId, tenant.id))
      )
      .where(withTenant(tenant.id, staff.tenantId, ...conditions))
      .orderBy(sql`COALESCE(${staff.updatedAt}, ${staff.createdAt}) DESC`, desc(staff.createdAt));

    const mapped = result.map((row) => ({
      id: row.id,
      employeeNo: row.employeeNo,
      firstName: row.firstName,
      lastName: row.lastName,
      fullName: row.fullName,
      mobile: row.mobile,
      nic: row.nic,
      gender: row.gender,
      sectionId: row.sectionId,
      sectionName: row.sectionName,
      shiftStartTime: row.shiftStartTime,
      shiftEndTime: row.shiftEndTime,
      status: row.status,
      notes: row.notes,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      shiftLabel: resolveShiftLabel(
        row.shiftStartTime,
        row.shiftEndTime,
        row.legacyShiftStart,
        row.legacyShiftEnd,
        row.shiftName
      ),
    }));

    return NextResponse.json(mapped);
  } catch (error) {
    console.error("Staff GET error:", error);
    const message = getStaffMutationError(error, "Failed to fetch staff");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthFromRequest(request);
    if (!requireAuth(user) || !(await requirePermission(user, "staff:create"))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const tenantResult = await loadTenantForRequest(request, user);
    if ("error" in tenantResult) return tenantResult.error;
    const { tenant } = tenantResult;

    const body = await request.json();
    const parsed = staffSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const staffId = uuidv4();
    const employeeNo = await generateEmployeeNo(tenant.id);
    const fullName = buildFullName(parsed.data.firstName, parsed.data.lastName);
    const qrDataUrl = await generateStaffQr(staffId);

    const contactConflicts = await findStaffContactConflicts(
      tenant.id,
      parsed.data.mobile,
      parsed.data.nic
    );
    if (contactConflicts.length > 0) {
      return NextResponse.json(
        { error: "Validation failed", fieldErrors: buildStaffContactFieldErrors(contactConflicts) },
        { status: 409 }
      );
    }

    const now = new Date();
    await db.insert(staff).values({
      id: staffId,
      tenantId: tenant.id,
      employeeNo,
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      fullName,
      mobile: parsed.data.mobile,
      nic: parsed.data.nic,
      gender: parsed.data.gender,
      sectionId: parsed.data.sectionId || null,
      shiftStartTime: normalizeTimeToDb(parsed.data.shiftStartTime),
      shiftEndTime: normalizeTimeToDb(parsed.data.shiftEndTime),
      defaultShiftId: null,
      status: parsed.data.status,
      notes: parsed.data.notes || null,
      qrCode: qrDataUrl,
      createdAt: now,
      updatedAt: now,
    });

    await createAuditLog(
      user.userId,
      "create",
      "staff",
      staffId,
      `Created staff: ${fullName} (${employeeNo})`,
      undefined,
      { tenantId: tenant.id }
    );

    return NextResponse.json({ id: staffId, employeeNo }, { status: 201 });
  } catch (error) {
    console.error("Staff POST error:", error);
    const message = getStaffMutationError(error, "Failed to create staff");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

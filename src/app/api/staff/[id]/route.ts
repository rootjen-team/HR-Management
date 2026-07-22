import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { staff, sections, shifts } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requirePermission, createAuditLog } from "@/lib/api-utils";
import { staffSchema } from "@/lib/validations";
import { buildFullName } from "@/lib/employee-no";
import { formatShiftInterval, normalizeTimeToDb } from "@/lib/time-utils";
import {
  findStaffContactConflicts,
  buildStaffContactFieldErrors,
  getStaffMutationError,
} from "@/lib/staff-mutation";
import { withTenant } from "@/lib/with-tenant";
import { loadTenantForRequest } from "@/lib/api-tenant";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthFromRequest(request);
    if (!requireAuth(user) || !(await requirePermission(user, "staff:view"))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const tenantResult = await loadTenantForRequest(request, user);
    if ("error" in tenantResult) return tenantResult.error;
    const { tenant } = tenantResult;

    const { id } = await params;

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
        qrCode: staff.qrCode,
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
      .where(withTenant(tenant.id, staff.tenantId, eq(staff.id, id)))
      .limit(1);

    if (result.length === 0) {
      return NextResponse.json({ error: "Staff not found" }, { status: 404 });
    }

    const row = result[0];
    const start = row.shiftStartTime || row.legacyShiftStart;
    const end = row.shiftEndTime || row.legacyShiftEnd;

    return NextResponse.json({
      ...row,
      shiftLabel: start && end ? formatShiftInterval(start, end) : row.shiftName,
    });
  } catch (error) {
    console.error("Staff GET by id error:", error);
    return NextResponse.json({ error: "Failed to fetch staff" }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthFromRequest(request);
    if (!requireAuth(user) || !(await requirePermission(user, "staff:edit"))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const tenantResult = await loadTenantForRequest(request, user);
    if ("error" in tenantResult) return tenantResult.error;
    const { tenant } = tenantResult;

    const { id } = await params;
    const body = await request.json();
    const parsed = staffSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await db
      .select()
      .from(staff)
      .where(withTenant(tenant.id, staff.tenantId, eq(staff.id, id)))
      .limit(1);
    if (existing.length === 0) {
      return NextResponse.json({ error: "Staff not found" }, { status: 404 });
    }

    const fullName = buildFullName(parsed.data.firstName, parsed.data.lastName);

    const contactConflicts = await findStaffContactConflicts(
      tenant.id,
      parsed.data.mobile,
      parsed.data.nic,
      id
    );
    if (contactConflicts.length > 0) {
      return NextResponse.json(
        { error: "Validation failed", fieldErrors: buildStaffContactFieldErrors(contactConflicts) },
        { status: 409 }
      );
    }

    await db
      .update(staff)
      .set({
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        fullName,
        mobile: parsed.data.mobile,
        nic: parsed.data.nic,
        gender: parsed.data.gender,
        sectionId: parsed.data.sectionId || null,
        shiftStartTime: normalizeTimeToDb(parsed.data.shiftStartTime),
        shiftEndTime: normalizeTimeToDb(parsed.data.shiftEndTime),
        status: parsed.data.status,
        notes: parsed.data.notes || null,
      })
      .where(withTenant(tenant.id, staff.tenantId, eq(staff.id, id)));

    await createAuditLog(user.userId, "update", "staff", id, `Updated staff: ${fullName}`, undefined, {
      tenantId: tenant.id,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Staff PUT error:", error);
    const message = getStaffMutationError(error, "Failed to update staff");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !(await requirePermission(user, "staff:delete"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenantResult = await loadTenantForRequest(request, user);
  if ("error" in tenantResult) return tenantResult.error;
  const { tenant } = tenantResult;

  const { id } = await params;

  const existing = await db
    .select()
    .from(staff)
    .where(withTenant(tenant.id, staff.tenantId, eq(staff.id, id)))
    .limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Staff not found" }, { status: 404 });
  }

  await db
    .update(staff)
    .set({ status: "inactive" })
    .where(withTenant(tenant.id, staff.tenantId, eq(staff.id, id)));

  await createAuditLog(
    user.userId,
    "deactivate",
    "staff",
    id,
    `Deactivated staff: ${existing[0].fullName}`,
    undefined,
    { tenantId: tenant.id }
  );

  return NextResponse.json({ success: true });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthFromRequest(request);
    if (!requireAuth(user) || !(await requirePermission(user, "staff:edit"))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const tenantResult = await loadTenantForRequest(request, user);
    if ("error" in tenantResult) return tenantResult.error;
    const { tenant } = tenantResult;

    const { id } = await params;
    const body = await request.json();

    if (body.action !== "restore") {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const existing = await db
      .select()
      .from(staff)
      .where(withTenant(tenant.id, staff.tenantId, eq(staff.id, id)))
      .limit(1);
    if (existing.length === 0) {
      return NextResponse.json({ error: "Staff not found" }, { status: 404 });
    }

    if (existing[0].status === "active") {
      return NextResponse.json({ error: "Staff is already active" }, { status: 400 });
    }

    const contactConflicts = await findStaffContactConflicts(
      tenant.id,
      existing[0].mobile,
      existing[0].nic,
      id
    );
    if (contactConflicts.length > 0) {
      return NextResponse.json(
        { error: "Validation failed", fieldErrors: buildStaffContactFieldErrors(contactConflicts) },
        { status: 409 }
      );
    }

    await db
      .update(staff)
      .set({ status: "active" })
      .where(withTenant(tenant.id, staff.tenantId, eq(staff.id, id)));

    await createAuditLog(
      user.userId,
      "restore",
      "staff",
      id,
      `Restored staff: ${existing[0].fullName}`,
      undefined,
      { tenantId: tenant.id }
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Staff PATCH error:", error);
    const message = getStaffMutationError(error, "Failed to restore staff");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

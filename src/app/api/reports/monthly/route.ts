import { NextRequest, NextResponse } from "next/server";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { staff, attendance, sections } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requirePermission } from "@/lib/api-utils";
import { parseDateString } from "@/lib/utils";
import { withTenant } from "@/lib/with-tenant";
import { loadTenantForRequest } from "@/lib/api-tenant";

export async function GET(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !(await requirePermission(user, "attendance_reports:view"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

    const tenantResult = await loadTenantForRequest(request, user);
    if ("error" in tenantResult) return tenantResult.error;
    const { tenant } = tenantResult;

  const { searchParams } = new URL(request.url);
  const year = parseInt(searchParams.get("year") || new Date().getFullYear().toString());
  const month = parseInt(searchParams.get("month") || (new Date().getMonth() + 1).toString());
  const staffId = searchParams.get("staffId");
  const sectionId = searchParams.get("sectionId");

  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = new Date(year, month, 0).toISOString().split("T")[0];

  const conditions = [
    eq(attendance.tenantId, tenant.id),
    gte(attendance.date, parseDateString(startDate)),
    lte(attendance.date, parseDateString(endDate)),
  ];

  if (staffId) conditions.push(eq(attendance.staffId, staffId));

  const records = await db
    .select({
      id: attendance.id,
      staffId: attendance.staffId,
      employeeNo: staff.employeeNo,
      fullName: staff.fullName,
      sectionName: sections.name,
      date: attendance.date,
      checkIn: attendance.checkIn,
      checkOut: attendance.checkOut,
      status: attendance.status,
      manual: attendance.manual,
    })
    .from(attendance)
    .innerJoin(staff, and(eq(attendance.staffId, staff.id), eq(staff.tenantId, tenant.id)))
    .leftJoin(sections, and(eq(staff.sectionId, sections.id), eq(sections.tenantId, tenant.id)))
    .where(
      sectionId
        ? and(...conditions, eq(staff.sectionId, parseInt(sectionId)))
        : and(...conditions)
    )
    .orderBy(attendance.date, staff.fullName);

  const summary = await db
    .select({
      status: attendance.status,
      count: sql<number>`count(*)`,
    })
    .from(attendance)
    .where(
      and(
        eq(attendance.tenantId, tenant.id),
        gte(attendance.date, parseDateString(startDate)),
        lte(attendance.date, parseDateString(endDate))
      )
    )
    .groupBy(attendance.status);

  const statusCounts: Record<string, number> = {};
  summary.forEach((row) => {
    statusCounts[row.status] = Number(row.count);
  });

  const employeeSummary = await db
    .select({
      staffId: attendance.staffId,
      fullName: staff.fullName,
      employeeNo: staff.employeeNo,
      presentDays: sql<number>`SUM(CASE WHEN ${attendance.status} IN ('present', 'working', 'checked_out', 'late') THEN 1 ELSE 0 END)`,
      lateDays: sql<number>`SUM(CASE WHEN ${attendance.status} = 'late' THEN 1 ELSE 0 END)`,
      totalDays: sql<number>`COUNT(*)`,
    })
    .from(attendance)
    .innerJoin(staff, and(eq(attendance.staffId, staff.id), eq(staff.tenantId, tenant.id)))
    .where(
      and(
        eq(attendance.tenantId, tenant.id),
        gte(attendance.date, parseDateString(startDate)),
        lte(attendance.date, parseDateString(endDate))
      )
    )
    .groupBy(attendance.staffId, staff.fullName, staff.employeeNo);

  return NextResponse.json({
    year,
    month,
    startDate,
    endDate,
    records,
    summary: statusCounts,
    employeeSummary,
  });
}

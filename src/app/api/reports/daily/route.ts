import { NextRequest, NextResponse } from "next/server";
import { eq, and, sql, inArray, desc, like, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { staff, attendance, sections, attendanceLogs, users, shifts } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requirePermission, requireAnyPermission } from "@/lib/api-utils";
import { TODAY_REPORT_VIEW_PERMISSIONS } from "@/lib/permissions";
import { getTodayDate, parseDateString } from "@/lib/utils";
import { getThisMonthRange } from "@/lib/date-ranges";
import { getSetting } from "@/lib/settings";
import { getAppTimezone } from "@/lib/app-timezone";
import {
  enrichRecordsWithMetrics,
  computeMetricsTotals,
  toPublicReportRecord,
} from "@/lib/attendance-report-utils";
import { isRecordLate } from "@/lib/attendance-metrics";
import { withTenant } from "@/lib/with-tenant";
import { loadTenantForRequest } from "@/lib/api-tenant";

function parseLeaveReason(reason: string | null | undefined): string {
  if (!reason) return "No reason recorded";
  const prefix = "Marked as leave: ";
  return reason.startsWith(prefix) ? reason.slice(prefix.length) : reason;
}

export async function GET(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

    const tenantResult = await loadTenantForRequest(request, user);
    if ("error" in tenantResult) return tenantResult.error;
    const { tenant } = tenantResult;

  const { searchParams } = new URL(request.url);
  const timeZone = await getAppTimezone(tenant.id);
  const date = searchParams.get("date") || getTodayDate(timeZone);
  const sectionId = searchParams.get("sectionId");
  const type = searchParams.get("type") || "daily";

  if (type === "dashboard") {
    if (!(await requirePermission(user, "dashboard:view"))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const defaultGrace = parseInt(await getSetting("grace_minutes", "15", tenant.id), 10) || 15;

    const totalStaff = await db
      .select({ count: sql<number>`count(*)` })
      .from(staff)
      .where(and(eq(staff.tenantId, tenant.id), eq(staff.status, "active")));

    const todayAttendance = await db
      .select({
        status: attendance.status,
        count: sql<number>`count(*)`,
      })
      .from(attendance)
      .where(and(eq(attendance.tenantId, tenant.id), eq(attendance.date, parseDateString(date))))
      .groupBy(attendance.status);

    const statusCounts: Record<string, number> = {
      present: 0,
      absent: 0,
      late: 0,
      working: 0,
      checked_out: 0,
      leave: 0,
    };

    todayAttendance.forEach((row) => {
      statusCounts[row.status] = Number(row.count);
    });

    const todayRecords = await db
      .select({
        status: attendance.status,
        checkIn: attendance.checkIn,
        shiftStartTime: staff.shiftStartTime,
        shiftEndTime: staff.shiftEndTime,
        legacyShiftStart: shifts.startTime,
        legacyShiftEnd: shifts.endTime,
        gracePeriodMinutes: shifts.gracePeriodMinutes,
      })
      .from(attendance)
      .innerJoin(staff, eq(attendance.staffId, staff.id))
      .leftJoin(shifts, eq(staff.defaultShiftId, shifts.id))
      .where(and(eq(attendance.tenantId, tenant.id), eq(attendance.date, parseDateString(date))));

    const computedLateCount = enrichRecordsWithMetrics(todayRecords, defaultGrace, timeZone).filter(
      (r) => isRecordLate(r.status, r.lateMinutes)
    ).length;
    statusCounts.late = computedLateCount;

    const totalActive = Number(totalStaff[0]?.count || 0);
    const accounted = Object.values(statusCounts).reduce((a, b) => a + b, 0);
    statusCounts.absent = Math.max(0, totalActive - accounted + statusCounts.absent);

    const weeklyTrend = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];

      const dayData = await db
        .select({
          status: attendance.status,
          count: sql<number>`count(*)`,
        })
        .from(attendance)
        .where(and(eq(attendance.tenantId, tenant.id), eq(attendance.date, parseDateString(dateStr))))
        .groupBy(attendance.status);

      const present = dayData
        .filter((r) => ["present", "working", "checked_out", "late"].includes(r.status))
        .reduce((sum, r) => sum + Number(r.count), 0);

      weeklyTrend.push({
        date: dateStr,
        day: d.toLocaleDateString("en-GB", { weekday: "short" }),
        present,
        absent: Math.max(0, totalActive - present),
      });
    }

    const { startDate: monthStart, endDate: monthEnd } = getThisMonthRange();
    const monthSummaryRows = await db
      .select({
        status: attendance.status,
        count: sql<number>`count(*)`,
      })
      .from(attendance)
      .where(
        and(
          gte(attendance.date, parseDateString(monthStart)),
          lte(attendance.date, parseDateString(monthEnd))
        )
      )
      .groupBy(attendance.status);

    const monthSummary: Record<string, number> = {
      present: 0,
      late: 0,
      working: 0,
      checked_out: 0,
      leave: 0,
      total: 0,
    };
    monthSummaryRows.forEach((row) => {
      monthSummary[row.status] = Number(row.count);
      monthSummary.total += Number(row.count);
    });

    return NextResponse.json({
      totalStaff: totalActive,
      ...statusCounts,
      checkedIn: statusCounts.working + statusCounts.checked_out + statusCounts.late,
      weeklyTrend,
      monthSummary,
    });
  }

  if (!(await requireAnyPermission(user, [...TODAY_REPORT_VIEW_PERMISSIONS]))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const conditions = [
    eq(attendance.tenantId, tenant.id),
    eq(attendance.date, parseDateString(date)),
  ];
  if (sectionId) conditions.push(eq(staff.sectionId, parseInt(sectionId)));

  const defaultGrace = parseInt(await getSetting("grace_minutes", "15", tenant.id), 10) || 15;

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
      shiftStartTime: staff.shiftStartTime,
      shiftEndTime: staff.shiftEndTime,
      legacyShiftStart: shifts.startTime,
      legacyShiftEnd: shifts.endTime,
      gracePeriodMinutes: shifts.gracePeriodMinutes,
    })
    .from(attendance)
    .innerJoin(staff, and(eq(attendance.staffId, staff.id), eq(staff.tenantId, tenant.id)))
    .leftJoin(sections, and(eq(staff.sectionId, sections.id), eq(sections.tenantId, tenant.id)))
    .leftJoin(shifts, and(eq(staff.defaultShiftId, shifts.id), eq(shifts.tenantId, tenant.id)))
    .where(and(...conditions))
    .orderBy(staff.fullName);

  const enrichedRecords = enrichRecordsWithMetrics(records, defaultGrace, timeZone).map((record) =>
    toPublicReportRecord(record)
  );

  if (type === "late") {
    const lateRecords = enrichedRecords.filter((r) =>
      isRecordLate(r.status, r.lateMinutes)
    );
    return NextResponse.json({ date, records: lateRecords, count: lateRecords.length });
  }

  if (type === "missing_checkout") {
    const missing = enrichedRecords.filter(
      (r) =>
        r.checkIn &&
        !r.checkOut &&
        r.status != null &&
        !["checked_out", "leave"].includes(r.status)
    );
    return NextResponse.json({ date, records: missing, count: missing.length });
  }

  if (type === "leave") {
    const leaveRecords = enrichedRecords.filter((r) => r.status === "leave" && r.id != null);
    const leaveIds = leaveRecords.map((r) => r.id!);

    const logs =
      leaveIds.length > 0
        ? await db
            .select({
              attendanceId: attendanceLogs.attendanceId,
              reason: attendanceLogs.reason,
              markedAt: attendanceLogs.createdAt,
              markedBy: users.fullName,
            })
            .from(attendanceLogs)
            .leftJoin(users, eq(attendanceLogs.performedBy, users.id))
            .where(
              and(
                eq(attendanceLogs.tenantId, tenant.id),
                inArray(attendanceLogs.attendanceId, leaveIds),
                like(attendanceLogs.reason, "Marked as leave:%")
              )
            )
            .orderBy(desc(attendanceLogs.createdAt))
        : [];

    const logByAttendance = new Map<number, (typeof logs)[number]>();
    for (const log of logs) {
      if (!logByAttendance.has(log.attendanceId)) {
        logByAttendance.set(log.attendanceId, log);
      }
    }

    const enriched = leaveRecords.map((record) => {
      const log = logByAttendance.get(record.id!);
      return {
        ...record,
        leaveReason: parseLeaveReason(log?.reason),
        markedBy: log?.markedBy || "System",
        markedAt: log?.markedAt?.toISOString() || null,
      };
    });

    return NextResponse.json({ date, records: enriched, count: enriched.length });
  }

  if (type === "overtime") {
    const overtime = enrichedRecords.filter(
      (r) => r.checkIn && r.checkOut && (r.extraCheckOutMinutes ?? 0) > 0
    );
    return NextResponse.json({ date, records: overtime, count: overtime.length });
  }

  const allActiveStaff = await db
    .select({
      id: staff.id,
      employeeNo: staff.employeeNo,
      fullName: staff.fullName,
      sectionName: sections.name,
    })
    .from(staff)
    .leftJoin(sections, and(eq(staff.sectionId, sections.id), eq(sections.tenantId, tenant.id)))
    .where(
      sectionId
        ? and(
            eq(staff.tenantId, tenant.id),
            eq(staff.status, "active"),
            eq(staff.sectionId, parseInt(sectionId))
          )
        : and(eq(staff.tenantId, tenant.id), eq(staff.status, "active"))
    );

  const attendedIds = new Set(enrichedRecords.map((r) => r.staffId));
  const absentStaff = allActiveStaff
    .filter((s) => !attendedIds.has(s.id))
    .map((s) => ({
      staffId: s.id,
      employeeNo: s.employeeNo,
      fullName: s.fullName,
      sectionName: s.sectionName,
      status: "absent" as const,
      hoursWorked: null,
      lateMinutes: null,
      earlyCheckInMinutes: null,
      extraCheckOutMinutes: null,
      extraTimeMinutes: null,
    }));

  const hoursTotals = computeMetricsTotals(enrichedRecords);

  return NextResponse.json({
    date,
    records: [...enrichedRecords, ...absentStaff],
    summary: {
      total: allActiveStaff.length,
      present: enrichedRecords.filter((r) =>
        r.status != null && ["present", "working", "checked_out"].includes(r.status)
      ).length,
      late: enrichedRecords.filter((r) => isRecordLate(r.status, r.lateMinutes)).length,
      working: enrichedRecords.filter((r) => r.status === "working").length,
      checkedOut: enrichedRecords.filter((r) => r.status === "checked_out").length,
      leave: enrichedRecords.filter((r) => r.status === "leave").length,
      absent: absentStaff.length,
      totalHoursWorked: hoursTotals.totalHoursWorked,
      totalLateMinutes: hoursTotals.totalLateMinutes,
      totalExtraTimeMinutes: hoursTotals.totalExtraTimeMinutes,
    },
  });
}

import { NextRequest, NextResponse } from "next/server";
import { eq, and, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { staff, attendance, sections } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requirePermission } from "@/lib/api-utils";
import { parseDateString } from "@/lib/utils";
import { validateCustomDateRange } from "@/lib/date-ranges";

interface RangeRecord {
  id: number;
  staffId: string;
  employeeNo: string;
  fullName: string;
  sectionName: string | null;
  date: string | Date | null;
  checkIn: string | Date | null;
  checkOut: string | Date | null;
  status: string;
  manual: boolean | null;
}

interface StaffGroupStats {
  present: number;
  late: number;
  working: number;
  checked_out: number;
  leave: number;
  totalDays: number;
}

interface StaffGroup {
  staffId: string;
  employeeNo: string;
  fullName: string;
  sectionName: string | null;
  records: RangeRecord[];
  stats: StaffGroupStats;
}

function computeStaffStats(records: RangeRecord[]): StaffGroupStats {
  return {
    present: records.filter((r) =>
      ["present", "working", "checked_out", "late"].includes(r.status)
    ).length,
    late: records.filter((r) => r.status === "late").length,
    working: records.filter((r) => r.status === "working").length,
    checked_out: records.filter((r) => r.status === "checked_out").length,
    leave: records.filter((r) => r.status === "leave").length,
    totalDays: records.length,
  };
}

function groupRecordsByStaff(records: RangeRecord[]): StaffGroup[] {
  const map = new Map<string, StaffGroup>();

  for (const record of records) {
    if (!map.has(record.staffId)) {
      map.set(record.staffId, {
        staffId: record.staffId,
        employeeNo: record.employeeNo,
        fullName: record.fullName,
        sectionName: record.sectionName,
        records: [],
        stats: { present: 0, late: 0, working: 0, checked_out: 0, leave: 0, totalDays: 0 },
      });
    }
    map.get(record.staffId)!.records.push(record);
  }

  return Array.from(map.values())
    .map((group) => ({
      ...group,
      records: group.records.sort((a, b) => {
        const dateA = a.date ? new Date(a.date).getTime() : 0;
        const dateB = b.date ? new Date(b.date).getTime() : 0;
        return dateA - dateB;
      }),
      stats: computeStaffStats(group.records),
    }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export async function GET(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !requirePermission(user, "attendance_reports:view")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const sectionId = searchParams.get("sectionId");
  const staffId = searchParams.get("staffId");
  const groupBy = searchParams.get("groupBy");

  if (!startDate || !endDate) {
    return NextResponse.json({ error: "startDate and endDate are required" }, { status: 400 });
  }

  const dateValidation = validateCustomDateRange(startDate, endDate);
  if (!dateValidation.valid) {
    return NextResponse.json({ error: dateValidation.error }, { status: 400 });
  }

  const conditions = [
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
    .innerJoin(staff, eq(attendance.staffId, staff.id))
    .leftJoin(sections, eq(staff.sectionId, sections.id))
    .where(
      sectionId
        ? and(...conditions, eq(staff.sectionId, parseInt(sectionId)))
        : and(...conditions)
    )
    .orderBy(staff.fullName, attendance.date);

  const serialized = records.map((r) => ({
    ...r,
    date: r.date?.toISOString?.() ?? r.date,
    checkIn: r.checkIn?.toISOString?.() ?? r.checkIn,
    checkOut: r.checkOut?.toISOString?.() ?? r.checkOut,
  }));

  if (groupBy === "staff") {
    const groups = groupRecordsByStaff(serialized);
    return NextResponse.json({
      startDate,
      endDate,
      groups,
      count: groups.length,
      message:
        groups.length === 0
          ? "No attendance records found for the selected date range"
          : undefined,
    });
  }

  if (staffId) {
    const [staffInfo] = await db
      .select({
        staffId: staff.id,
        employeeNo: staff.employeeNo,
        fullName: staff.fullName,
        sectionName: sections.name,
      })
      .from(staff)
      .leftJoin(sections, eq(staff.sectionId, sections.id))
      .where(eq(staff.id, staffId))
      .limit(1);

    if (!staffInfo) {
      return NextResponse.json({ error: "Staff not found" }, { status: 404 });
    }

    const stats = computeStaffStats(serialized);
    return NextResponse.json({
      startDate,
      endDate,
      staffId,
      staff: staffInfo,
      records: serialized,
      stats,
      count: serialized.length,
      message:
        serialized.length === 0
          ? "No attendance records found for this staff in the selected date range"
          : undefined,
    });
  }

  return NextResponse.json({
    startDate,
    endDate,
    records: serialized,
    count: serialized.length,
    message:
      serialized.length === 0
        ? "No attendance records found for the selected date range"
        : undefined,
  });
}

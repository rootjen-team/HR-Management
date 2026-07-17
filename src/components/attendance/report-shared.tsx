"use client";

import { useState } from "react";
import { CalendarOff, ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatTime, formatDateTime, cn } from "@/lib/utils";
import {
  formatDurationMinutes,
  formatExtraTime,
  formatHours,
  getDisplayStatus,
  isRecordLate,
} from "@/lib/attendance-metrics";

export interface AttendanceRecord {
  id?: number;
  staffId: string;
  employeeNo: string;
  fullName: string;
  sectionName?: string;
  date?: string;
  checkIn?: string;
  checkOut?: string;
  status: string;
  manual?: boolean;
  hoursWorked?: number | null;
  lateMinutes?: number | null;
  earlyCheckInMinutes?: number | null;
  extraCheckOutMinutes?: number | null;
  extraTimeMinutes?: number | null;
}

export interface ReportSummary {
  total: number;
  present: number;
  late: number;
  working: number;
  checkedOut: number;
  absent: number;
  leave?: number;
  totalHoursWorked?: number;
  totalLateMinutes?: number;
  totalExtraTimeMinutes?: number;
}

export interface LeaveRecord extends AttendanceRecord {
  leaveReason?: string;
  markedBy?: string;
  markedAt?: string | null;
}

export interface RangeSummary {
  total: number;
  present: number;
  late: number;
  working: number;
  checked_out: number;
  leave: number;
  absent: number;
}

export interface StaffGroupStats {
  present: number;
  late: number;
  working: number;
  checked_out: number;
  leave: number;
  totalDays: number;
  totalHoursWorked?: number;
  totalLateMinutes?: number;
  totalExtraTimeMinutes?: number;
}

export interface StaffReportGroup {
  staffId: string;
  employeeNo: string;
  fullName: string;
  sectionName?: string | null;
  records: AttendanceRecord[];
  stats: StaffGroupStats;
}

export interface IndividualStaffStats extends StaffGroupStats {
  absent?: number;
}

export function exportGroupedCSV(groups: StaffReportGroup[], filename: string) {
  const headers = [
    "Employee No",
    "Name",
    "Section",
    "Date",
    "Check In",
    "Check Out",
    "Hours Worked",
    "Late",
    "Extra Time",
    "Status",
    "Manual",
  ];
  const rows: string[][] = [];
  for (const group of groups) {
    for (const r of group.records) {
      rows.push([
        group.employeeNo,
        group.fullName,
        group.sectionName || "",
        r.date ? formatDate(r.date) : "",
        r.checkIn ? formatTime(r.checkIn) : "",
        r.checkOut ? formatTime(r.checkOut) : "",
        r.hoursWorked != null ? String(r.hoursWorked) : "",
        formatDurationMinutes(r.lateMinutes),
        formatExtraTime(r.earlyCheckInMinutes, r.extraCheckOutMinutes),
        r.status,
        r.manual ? "Yes" : "No",
      ]);
    }
  }
  const csv = [headers, ...rows].map((row) => row.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportLeaveCSV(records: LeaveRecord[], filename: string) {
  const headers = ["Employee No", "Name", "Section", "Date", "Reason", "Marked By", "Marked At"];
  const rows = records.map((r) => [
    r.employeeNo,
    r.fullName,
    r.sectionName || "",
    r.date || "",
    r.leaveReason || "",
    r.markedBy || "",
    r.markedAt ? formatDateTime(r.markedAt) : "",
  ]);

  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportCSV(
  records: AttendanceRecord[],
  filename: string,
  options?: { includeDate?: boolean }
) {
  const headers = options?.includeDate
    ? [
        "Employee No",
        "Name",
        "Section",
        "Date",
        "Check In",
        "Check Out",
        "Hours Worked",
        "Late",
        "Extra Time",
        "Status",
        "Manual",
      ]
    : [
        "Employee No",
        "Name",
        "Section",
        "Check In",
        "Check Out",
        "Hours Worked",
        "Late",
        "Extra Time",
        "Status",
        "Manual",
      ];

  const rows = records.map((r) => {
    const base = [r.employeeNo, r.fullName, r.sectionName || ""];
    if (options?.includeDate) {
      base.push(r.date ? formatDate(r.date) : "");
    }
    base.push(
      r.checkIn ? formatTime(r.checkIn) : "",
      r.checkOut ? formatTime(r.checkOut) : "",
      r.hoursWorked != null ? String(r.hoursWorked) : "",
      formatDurationMinutes(r.lateMinutes),
      formatExtraTime(r.earlyCheckInMinutes, r.extraCheckOutMinutes),
      r.status,
      r.manual ? "Yes" : "No"
    );
    return base;
  });

  const csv = [headers, ...rows].map((row) => row.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function statusBadge(status: string, lateMinutes?: number | null) {
  const displayStatus = getDisplayStatus({ status, lateMinutes });
  const variants: Record<string, "default" | "success" | "warning" | "destructive" | "secondary"> = {
    present: "success",
    working: "default",
    late: "warning",
    checked_out: "secondary",
    absent: "destructive",
    leave: "warning",
  };
  return <Badge variant={variants[displayStatus] || "default"}>{displayStatus.replace("_", " ")}</Badge>;
}

export function isAbsentRecord(record: AttendanceRecord) {
  return record.status === "absent";
}

export function RecordTable({
  records,
  showLeaveAction = false,
  showDate = false,
  canMarkLeave = false,
  onMarkLeave,
}: {
  records: AttendanceRecord[];
  showLeaveAction?: boolean;
  showDate?: boolean;
  canMarkLeave?: boolean;
  onMarkLeave?: (record: AttendanceRecord) => void;
}) {
  const hasActionCol = showLeaveAction && canMarkLeave;
  const colCount = 9 + (showDate ? 1 : 0) + (hasActionCol ? 1 : 0);

  return (
    <div className="overflow-x-auto -mx-4 sm:mx-0">
      <table className="w-full min-w-[900px] text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="text-left p-2">Emp No</th>
            <th className="text-left p-2">Name</th>
            <th className="text-left p-2">Section</th>
            {showDate && <th className="text-left p-2">Date</th>}
            <th className="text-left p-2">Check In</th>
            <th className="text-left p-2">Check Out</th>
            <th className="text-left p-2">Hours</th>
            <th className="text-left p-2">Late</th>
            <th className="text-left p-2">Extra</th>
            <th className="text-left p-2">Status</th>
            {hasActionCol && <th className="table-actions-header text-left">Action</th>}
          </tr>
        </thead>
        <tbody>
          {records.map((r, i) => (
            <tr key={r.id || `${r.staffId}-${r.date || i}`} className="border-b">
              <td className="p-2">{r.employeeNo}</td>
              <td className="p-2">{r.fullName}</td>
              <td className="p-2">{r.sectionName || "-"}</td>
              {showDate && (
                <td className="p-2 whitespace-nowrap">{r.date ? formatDate(r.date) : "-"}</td>
              )}
              <td className="p-2">{r.checkIn ? formatTime(r.checkIn) : "-"}</td>
              <td className="p-2">{r.checkOut ? formatTime(r.checkOut) : "-"}</td>
              <td className="p-2 whitespace-nowrap">{formatHours(r.hoursWorked)}</td>
              <td className="p-2 whitespace-nowrap">{formatDurationMinutes(r.lateMinutes)}</td>
              <td className="p-2 whitespace-nowrap">
                {formatExtraTime(r.earlyCheckInMinutes, r.extraCheckOutMinutes)}
              </td>
              <td className="p-2">{statusBadge(r.status, r.lateMinutes)}</td>
              {hasActionCol && (
                <td className="table-actions-cell">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!isAbsentRecord(r)}
                    title={
                      isAbsentRecord(r)
                        ? "Mark as leave"
                        : "Only absent staff can be marked as leave"
                    }
                    className={cn(!isAbsentRecord(r) && "opacity-40 cursor-not-allowed")}
                    onClick={() => isAbsentRecord(r) && onMarkLeave?.(r)}
                  >
                    <CalendarOff className="h-4 w-4 sm:mr-1" />
                    <span className="hidden sm:inline">Mark Leave</span>
                  </Button>
                </td>
              )}
            </tr>
          ))}
          {records.length === 0 && (
            <tr>
              <td colSpan={colCount} className="p-4 text-center text-muted-foreground">
                No records found
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function StaffDayRecordsTable({ records }: { records: AttendanceRecord[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm">
        <thead>
          <tr className="border-b bg-muted/30">
            <th className="text-left p-2">Date</th>
            <th className="text-left p-2">Check In</th>
            <th className="text-left p-2">Check Out</th>
            <th className="text-left p-2">Hours</th>
            <th className="text-left p-2">Late</th>
            <th className="text-left p-2">Extra</th>
            <th className="text-left p-2">Status</th>
            <th className="text-left p-2">Manual</th>
          </tr>
        </thead>
        <tbody>
          {records.map((r, i) => (
            <tr key={r.id || `${r.staffId}-${r.date || i}`} className="border-b">
              <td className="p-2 whitespace-nowrap">{r.date ? formatDate(r.date) : "-"}</td>
              <td className="p-2">{r.checkIn ? formatTime(r.checkIn) : "-"}</td>
              <td className="p-2">{r.checkOut ? formatTime(r.checkOut) : "-"}</td>
              <td className="p-2 whitespace-nowrap">{formatHours(r.hoursWorked)}</td>
              <td className="p-2 whitespace-nowrap">{formatDurationMinutes(r.lateMinutes)}</td>
              <td className="p-2 whitespace-nowrap">
                {formatExtraTime(r.earlyCheckInMinutes, r.extraCheckOutMinutes)}
              </td>
              <td className="p-2">{statusBadge(r.status, r.lateMinutes)}</td>
              <td className="p-2">{r.manual ? "Yes" : "No"}</td>
            </tr>
          ))}
          {records.length === 0 && (
            <tr>
              <td colSpan={8} className="p-4 text-center text-muted-foreground">
                No records in this period
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function GroupedStaffReport({ groups }: { groups: StaffReportGroup[] }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const toggle = (staffId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(staffId)) next.delete(staffId);
      else next.add(staffId);
      return next;
    });
  };

  if (groups.length === 0) {
    return <p className="py-12 text-center text-muted-foreground">No records found</p>;
  }

  return (
    <div className="space-y-3">
      {groups.map((group) => {
        const isOpen = expanded.has(group.staffId);
        return (
          <Card key={group.staffId}>
            <button
              type="button"
              className="w-full text-left"
              onClick={() => toggle(group.staffId)}
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  {isOpen ? (
                    <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground mt-0.5" />
                  ) : (
                    <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-semibold">{group.fullName}</p>
                        <p className="text-sm text-muted-foreground">
                          {group.employeeNo}
                          {group.sectionName ? ` · ${group.sectionName}` : ""}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-2 sm:mt-0">
                        <Badge variant="secondary">{group.stats.totalDays} days</Badge>
                        <Badge variant="success">{group.stats.present} present</Badge>
                        {group.stats.late > 0 && (
                          <Badge variant="warning">{group.stats.late} late</Badge>
                        )}
                        {group.stats.leave > 0 && (
                          <Badge variant="warning">{group.stats.leave} leave</Badge>
                        )}
                        {(group.stats.totalHoursWorked ?? 0) > 0 && (
                          <Badge variant="outline">
                            {formatHours(group.stats.totalHoursWorked)} worked
                          </Badge>
                        )}
                        {(group.stats.totalLateMinutes ?? 0) > 0 && (
                          <Badge variant="warning">
                            {formatDurationMinutes(group.stats.totalLateMinutes)} late total
                          </Badge>
                        )}
                        {(group.stats.totalExtraTimeMinutes ?? 0) > 0 && (
                          <Badge variant="outline">
                            {formatDurationMinutes(group.stats.totalExtraTimeMinutes)} extra
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </button>
            {isOpen && (
              <CardContent className="pt-0 pb-4 px-4">
                <StaffDayRecordsTable records={group.records} />
              </CardContent>
            )}
          </Card>
        );
      })}
    </div>
  );
}

export function LeaveReportSection({ records }: { records: LeaveRecord[] }) {
  return (
    <>
      <div className="space-y-3 md:hidden">
        {records.map((r, i) => (
          <Card key={r.id || r.staffId || i}>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold truncate">{r.fullName}</p>
                  <p className="text-sm text-muted-foreground">{r.employeeNo}</p>
                </div>
                <Badge variant="warning">Leave</Badge>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Reason
                </p>
                <p className="mt-1 text-sm">{r.leaveReason || "No reason recorded"}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <p className="text-muted-foreground">Section</p>
                  <p className="truncate">{r.sectionName || "-"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Marked by</p>
                  <p className="truncate">{r.markedBy || "-"}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {records.length === 0 && (
          <p className="py-8 text-center text-muted-foreground">No leave records for today</p>
        )}
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="text-left p-2">Emp No</th>
              <th className="text-left p-2">Name</th>
              <th className="text-left p-2">Section</th>
              <th className="text-left p-2">Reason</th>
              <th className="text-left p-2">Marked By</th>
              <th className="text-left p-2">Marked At</th>
            </tr>
          </thead>
          <tbody>
            {records.map((r, i) => (
              <tr key={r.id || r.staffId || i} className="border-b">
                <td className="p-2">{r.employeeNo}</td>
                <td className="p-2">{r.fullName}</td>
                <td className="p-2">{r.sectionName || "-"}</td>
                <td className="p-2 max-w-xs">
                  <span className="line-clamp-2">{r.leaveReason || "No reason recorded"}</span>
                </td>
                <td className="p-2">{r.markedBy || "-"}</td>
                <td className="p-2 whitespace-nowrap">
                  {r.markedAt ? formatDateTime(r.markedAt) : "-"}
                </td>
              </tr>
            ))}
            {records.length === 0 && (
              <tr>
                <td colSpan={6} className="p-4 text-center text-muted-foreground">
                  No leave records for today
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

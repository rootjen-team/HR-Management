"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, FileSpreadsheet, CalendarOff, CalendarDays } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatTime, formatDateTime, getTodayDate, cn } from "@/lib/utils";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { toast } from "@/hooks/use-toast";
import { usePermissions } from "@/hooks/use-permissions";

interface AttendanceRecord {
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
  hoursWorked?: number;
}

interface ReportSummary {
  total: number;
  present: number;
  late: number;
  working: number;
  checkedOut: number;
  absent: number;
  leave?: number;
}

interface LeaveRecord extends AttendanceRecord {
  leaveReason?: string;
  markedBy?: string;
  markedAt?: string | null;
}

function exportLeaveCSV(records: LeaveRecord[], filename: string) {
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

  const csv = [headers, ...rows].map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function exportCSV(records: AttendanceRecord[], filename: string) {
  const headers = ["Employee No", "Name", "Section", "Date", "Check In", "Check Out", "Status", "Manual"];
  const rows = records.map((r) => [
    r.employeeNo,
    r.fullName,
    r.sectionName || "",
    r.date || "",
    r.checkIn ? formatTime(r.checkIn) : "",
    r.checkOut ? formatTime(r.checkOut) : "",
    r.status,
    r.manual ? "Yes" : "No",
  ]);

  const csv = [headers, ...rows].map((row) => row.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const router = useRouter();
  const { can } = usePermissions();
  const [activeTab, setActiveTab] = useState("daily");
  const [date, setDate] = useState(getTodayDate());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [dailyRecords, setDailyRecords] = useState<AttendanceRecord[]>([]);
  const [monthlyRecords, setMonthlyRecords] = useState<AttendanceRecord[]>([]);
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [lateRecords, setLateRecords] = useState<AttendanceRecord[]>([]);
  const [missingCheckout, setMissingCheckout] = useState<AttendanceRecord[]>([]);
  const [leaveRecords, setLeaveRecords] = useState<LeaveRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<AttendanceRecord | null>(null);
  const [leaveReason, setLeaveReason] = useState("");
  const [markingLeave, setMarkingLeave] = useState(false);

  const canMarkLeave = can("attendance_reports:mark_leave");
  const canExport = can("attendance_reports:export");

  const reportTabs = ["daily", "monthly", "late", "leave", "missing"] as const;

  const switchTab = (tab: (typeof reportTabs)[number]) => {
    setActiveTab(tab);
    router.replace(`/attendance/reports?tab=${tab}`, { scroll: false });
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    if (tab && reportTabs.includes(tab as (typeof reportTabs)[number])) {
      setActiveTab(tab);
    }
  }, []);

  const fetchDaily = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reports/daily?date=${date}`);
      const data = await res.json();
      setDailyRecords(data.records || []);
      setSummary(data.summary || null);
    } finally {
      setLoading(false);
    }
  };

  const fetchMonthly = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reports/monthly?year=${year}&month=${month}`);
      const data = await res.json();
      setMonthlyRecords(data.records || []);
    } finally {
      setLoading(false);
    }
  };

  const fetchSpecial = async (type: string) => {
    const res = await fetch(`/api/reports/daily?date=${date}&type=${type}`);
    const data = await res.json();
    if (type === "late") setLateRecords(data.records || []);
    if (type === "missing_checkout") setMissingCheckout(data.records || []);
    if (type === "leave") setLeaveRecords(data.records || []);
  };

  const fetchLeave = async () => {
    const res = await fetch(`/api/reports/daily?date=${date}&type=leave`);
    const data = await res.json();
    setLeaveRecords(data.records || []);
  };

  useEffect(() => {
    fetchDaily();
    fetchSpecial("late");
    fetchSpecial("missing_checkout");
    fetchLeave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  useEffect(() => {
    fetchMonthly();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month]);

  const openLeaveDialog = (record: AttendanceRecord) => {
    setSelectedRecord(record);
    setLeaveReason("");
    setLeaveDialogOpen(true);
  };

  const confirmMarkLeave = async () => {
    if (!selectedRecord || !leaveReason.trim()) return;

    setMarkingLeave(true);
    try {
      const payload = selectedRecord.id
        ? { attendanceId: selectedRecord.id, reason: leaveReason }
        : { staffId: selectedRecord.staffId, date, reason: leaveReason };

      const res = await fetch("/api/attendance/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        toast({ title: "Failed", description: data.error, variant: "destructive" });
        return;
      }

      toast({ title: "Success", description: "Marked as leave day" });
      setLeaveDialogOpen(false);
      fetchDaily();
      fetchSpecial("missing_checkout");
      fetchLeave();
    } catch {
      toast({ title: "Error", description: "Something went wrong", variant: "destructive" });
    } finally {
      setMarkingLeave(false);
    }
  };

  const statusBadge = (status: string) => {
    const variants: Record<string, "default" | "success" | "warning" | "destructive" | "secondary"> = {
      present: "success",
      working: "default",
      late: "warning",
      checked_out: "secondary",
      absent: "destructive",
      leave: "warning",
    };
    return <Badge variant={variants[status] || "default"}>{status.replace("_", " ")}</Badge>;
  };

  const RecordTable = ({
    records,
    showLeaveAction = false,
  }: {
    records: AttendanceRecord[];
    showLeaveAction?: boolean;
  }) => {
    const hasActionCol = showLeaveAction && canMarkLeave;
    const colCount = hasActionCol ? 7 : 6;

    return (
      <div className="overflow-x-auto -mx-4 sm:mx-0">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="text-left p-2">Emp No</th>
              <th className="text-left p-2">Name</th>
              <th className="text-left p-2">Section</th>
              <th className="text-left p-2">Check In</th>
              <th className="text-left p-2">Check Out</th>
              <th className="text-left p-2">Status</th>
              {hasActionCol && <th className="table-actions-header text-left">Action</th>}
            </tr>
          </thead>
          <tbody>
            {records.map((r, i) => (
              <tr key={r.id || r.staffId || i} className="border-b">
                <td className="p-2">{r.employeeNo}</td>
                <td className="p-2">{r.fullName}</td>
                <td className="p-2">{r.sectionName || "-"}</td>
                <td className="p-2">{r.checkIn ? formatTime(r.checkIn) : "-"}</td>
                <td className="p-2">{r.checkOut ? formatTime(r.checkOut) : "-"}</td>
                <td className="p-2">{statusBadge(r.status)}</td>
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
                      onClick={() => isAbsentRecord(r) && openLeaveDialog(r)}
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
  };

  const isAbsentRecord = (record: AttendanceRecord) => record.status === "absent";

  const LeaveReportSection = ({ records }: { records: LeaveRecord[] }) => (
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
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Reason</p>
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
          <p className="py-8 text-center text-muted-foreground">No leave records for this date</p>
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
                  No leave records for this date
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        title="Attendance Reports"
        description="View and export attendance data"
      >
        <Button
          variant="outline"
          className="w-full sm:w-auto"
          onClick={() => switchTab("leave")}
        >
          <CalendarDays className="h-4 w-4 mr-2" />
          View Leave Staff
        </Button>
      </PageHeader>

      {summary && (
        <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4 lg:grid-cols-7">
          {[
            { label: "Total", value: summary.total, tab: null },
            { label: "Present", value: summary.present, tab: null },
            { label: "Late", value: summary.late, tab: "late" as const },
            { label: "Working", value: summary.working, tab: null },
            { label: "Checked Out", value: summary.checkedOut, tab: null },
            { label: "Leave", value: summary.leave || 0, tab: "leave" as const },
            { label: "Absent", value: summary.absent, tab: "daily" as const },
          ].map((s) => (
            <Card
              key={s.label}
              className={cn(
                s.tab && "cursor-pointer transition-colors hover:border-primary/40 hover:bg-muted/30"
              )}
              onClick={() => s.tab && switchTab(s.tab)}
              role={s.tab ? "button" : undefined}
              tabIndex={s.tab ? 0 : undefined}
              onKeyDown={(e) => {
                if (s.tab && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  switchTab(s.tab);
                }
              }}
            >
              <CardContent className="p-3 sm:pt-4">
                <p className="text-xs text-muted-foreground sm:text-sm">{s.label}</p>
                <p className="text-lg font-bold sm:text-2xl">{s.value}</p>
                {s.label === "Leave" && (
                  <p className="mt-1 text-[10px] text-primary sm:text-xs">Tap to view leave staff</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Tabs value={activeTab} onValueChange={(value) => switchTab(value as (typeof reportTabs)[number])}>
        <div className="mobile-sticky-tabs">
          <TabsList className="h-auto w-full min-w-0 flex-wrap justify-start gap-1 p-1 sm:flex-nowrap">
            <TabsTrigger value="daily" className="flex-1 px-2 text-xs sm:flex-none sm:px-3 sm:text-sm">
              Daily
            </TabsTrigger>
            <TabsTrigger value="monthly" className="flex-1 px-2 text-xs sm:flex-none sm:px-3 sm:text-sm">
              Monthly
            </TabsTrigger>
            <TabsTrigger value="late" className="flex-1 px-2 text-xs sm:flex-none sm:px-3 sm:text-sm">
              Late
            </TabsTrigger>
            <TabsTrigger value="leave" className="flex-1 px-2 text-xs sm:flex-none sm:px-3 sm:text-sm">
              Leave
            </TabsTrigger>
            <TabsTrigger value="missing" className="flex-1 px-2 text-xs sm:flex-none sm:px-3 sm:text-sm">
              Missing
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="daily" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full sm:w-auto"
            />
            {canExport && (
              <Button
                variant="outline"
                className="w-full sm:w-auto"
                onClick={() => exportCSV(dailyRecords, `attendance-${date}.csv`)}
              >
                <FileSpreadsheet className="h-4 w-4 mr-2" />
                Export CSV
              </Button>
            )}
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Daily Report - {formatDate(date)}</CardTitle>
              {canMarkLeave && (
                <p className="text-sm text-muted-foreground">
                  Mark Leave is available only for absent staff in the daily report
                </p>
              )}
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-12">
                  <LoadingSpinner useLogo label="Loading report..." />
                </div>
              ) : (
                <RecordTable records={dailyRecords} showLeaveAction />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="monthly" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="flex gap-3">
              <Input
                type="number"
                value={month}
                onChange={(e) => setMonth(parseInt(e.target.value))}
                className="w-full min-w-0 flex-1 sm:w-20"
                min={1}
                max={12}
                aria-label="Month"
              />
              <Input
                type="number"
                value={year}
                onChange={(e) => setYear(parseInt(e.target.value))}
                className="w-full min-w-0 flex-1 sm:w-24"
                aria-label="Year"
              />
            </div>
            {canExport && (
              <Button
                variant="outline"
                className="w-full sm:w-auto"
                onClick={() => exportCSV(monthlyRecords, `attendance-${year}-${month}.csv`)}
              >
                <Download className="h-4 w-4 mr-2" />
                Export CSV
              </Button>
            )}
          </div>
          <Card>
            <CardHeader>
              <CardTitle>
                Monthly Report - {month}/{year}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-12">
                  <LoadingSpinner useLogo label="Loading report..." />
                </div>
              ) : (
                <RecordTable records={monthlyRecords} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="late">
          <Card>
            <CardHeader>
              <CardTitle>Late Arrivals - {formatDate(date)}</CardTitle>
            </CardHeader>
            <CardContent>
              <RecordTable records={lateRecords} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="leave" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full sm:w-auto"
            />
            {canExport && (
              <Button
                variant="outline"
                className="w-full sm:w-auto"
                onClick={() => exportLeaveCSV(leaveRecords, `leave-staff-${date}.csv`)}
              >
                <Download className="h-4 w-4 mr-2" />
                Export Leave CSV
              </Button>
            )}
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-amber-600" />
                Leave Staff - {formatDate(date)}
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Staff marked as leave with recorded reason ({leaveRecords.length})
              </p>
            </CardHeader>
            <CardContent>
              <LeaveReportSection records={leaveRecords} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="missing">
          <Card>
            <CardHeader>
              <CardTitle>Missing Checkout - {formatDate(date)}</CardTitle>
              <p className="text-sm text-muted-foreground">
                Staff who checked in but have not checked out yet
              </p>
            </CardHeader>
            <CardContent>
              <RecordTable records={missingCheckout} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={leaveDialogOpen}
        onOpenChange={setLeaveDialogOpen}
        title="Mark as Leave Day"
        description={`Confirm marking ${selectedRecord?.fullName} as leave for ${formatDate(date)}. This action is for admin only.`}
        confirmLabel="Confirm Leave"
        variant="default"
        loading={markingLeave}
        confirmDisabled={!leaveReason.trim()}
        onConfirm={confirmMarkLeave}
      >
        <div className="space-y-2">
          <Label htmlFor="leaveReason">Reason *</Label>
          <Textarea
            id="leaveReason"
            value={leaveReason}
            onChange={(e) => setLeaveReason(e.target.value)}
            placeholder="Enter reason for leave..."
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}

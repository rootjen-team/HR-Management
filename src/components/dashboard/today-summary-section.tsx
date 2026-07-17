"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Download,
  FileSpreadsheet,
  CalendarDays,
  Clock,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, getTodayDate } from "@/lib/utils";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { toast } from "@/hooks/use-toast";
import { usePermissions } from "@/hooks/use-permissions";
import {
  type AttendanceRecord,
  type LeaveRecord,
  type ReportSummary,
  exportCSV,
  exportLeaveCSV,
  RecordTable,
  LeaveReportSection,
} from "@/components/attendance/report-shared";

export type TodayTab = "all" | "late" | "leave" | "missing";

interface TodaySummarySectionProps {
  tabQueryKey?: string;
}

export function TodaySummarySection({ tabQueryKey = "tab" }: TodaySummarySectionProps) {
  const router = useRouter();
  const { can } = usePermissions();
  const today = getTodayDate();

  const [todayTab, setTodayTab] = useState<TodayTab>("all");
  const [dailyRecords, setDailyRecords] = useState<AttendanceRecord[]>([]);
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

  const switchTodayTab = (tab: TodayTab) => {
    setTodayTab(tab);
    router.replace(`/dashboard?${tabQueryKey}=${tab}`, { scroll: false });
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get(tabQueryKey);
    if (tab && ["all", "late", "leave", "missing"].includes(tab)) {
      setTodayTab(tab as TodayTab);
    }
  }, [tabQueryKey]);

  const fetchTodayData = async () => {
    setLoading(true);
    try {
      const [dailyRes, lateRes, missingRes, leaveRes] = await Promise.all([
        fetch(`/api/reports/daily?date=${today}`),
        fetch(`/api/reports/daily?date=${today}&type=late`),
        fetch(`/api/reports/daily?date=${today}&type=missing_checkout`),
        fetch(`/api/reports/daily?date=${today}&type=leave`),
      ]);

      const [dailyData, lateData, missingData, leaveData] = await Promise.all([
        dailyRes.json(),
        lateRes.json(),
        missingRes.json(),
        leaveRes.json(),
      ]);

      setDailyRecords(dailyData.records || []);
      setSummary(dailyData.summary || null);
      setLateRecords(lateData.records || []);
      setMissingCheckout(missingData.records || []);
      setLeaveRecords(leaveData.records || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTodayData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        : { staffId: selectedRecord.staffId, date: today, reason: leaveReason };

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
      fetchTodayData();
    } catch {
      toast({ title: "Error", description: "Something went wrong", variant: "destructive" });
    } finally {
      setMarkingLeave(false);
    }
  };

  const todaySummaryCards = summary
    ? [
        { label: "Total", value: summary.total, tab: "all" as const },
        { label: "Present", value: summary.present, tab: "all" as const },
        { label: "Late", value: summary.late, tab: "late" as const },
        { label: "Working", value: summary.working, tab: "all" as const },
        { label: "Checked Out", value: summary.checkedOut, tab: "all" as const },
        { label: "Leave", value: summary.leave || 0, tab: "leave" as const },
        { label: "Absent", value: summary.absent, tab: "all" as const },
        { label: "Missing Logout", value: missingCheckout.length, tab: "missing" as const },
        ...(summary.totalHoursWorked != null && summary.totalHoursWorked > 0
          ? [{ label: "Hours Worked", value: `${summary.totalHoursWorked.toFixed(1)}h`, tab: "all" as const }]
          : []),
      ]
    : [];

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
        <p className="text-sm font-medium text-primary">Today&apos;s Summary</p>
        <p className="text-sm text-muted-foreground">
          Live attendance for {formatDate(today)} — tap a stat to jump to that list
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
        {canExport && (
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => exportCSV(dailyRecords, `attendance-today-${today}.csv`)}
          >
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            Export Today CSV
          </Button>
        )}
      </div>

      {todaySummaryCards.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4 lg:grid-cols-8">
          {todaySummaryCards.map((s) => (
            <Card
              key={s.label}
              className="cursor-pointer transition-colors hover:border-primary/40 hover:bg-muted/30"
              onClick={() => switchTodayTab(s.tab)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  switchTodayTab(s.tab);
                }
              }}
            >
              <CardContent className="p-3 sm:pt-4">
                <p className="text-xs text-muted-foreground sm:text-sm">{s.label}</p>
                <p className="text-lg font-bold sm:text-2xl">{s.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Tabs value={todayTab} onValueChange={(value) => switchTodayTab(value as TodayTab)}>
        <div className="mobile-sticky-tabs">
          <TabsList className="h-auto w-full min-w-0 flex-wrap justify-start gap-1 p-1 sm:flex-nowrap">
            <TabsTrigger value="all" className="flex-1 px-2 text-xs sm:flex-none sm:px-3 sm:text-sm">
              All Staff
            </TabsTrigger>
            <TabsTrigger value="late" className="flex-1 px-2 text-xs sm:flex-none sm:px-3 sm:text-sm">
              <Clock className="h-3.5 w-3.5 mr-1 hidden sm:inline" />
              Late ({lateRecords.length})
            </TabsTrigger>
            <TabsTrigger value="leave" className="flex-1 px-2 text-xs sm:flex-none sm:px-3 sm:text-sm">
              <CalendarDays className="h-3.5 w-3.5 mr-1 hidden sm:inline" />
              Leave ({leaveRecords.length})
            </TabsTrigger>
            <TabsTrigger value="missing" className="flex-1 px-2 text-xs sm:flex-none sm:px-3 sm:text-sm">
              <AlertTriangle className="h-3.5 w-3.5 mr-1 hidden sm:inline" />
              Missing Logout ({missingCheckout.length})
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="all">
          <Card>
            <CardHeader>
              <CardTitle>All Staff</CardTitle>
              {canMarkLeave && (
                <p className="text-sm text-muted-foreground">
                  Mark Leave is available only for absent staff
                </p>
              )}
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-12">
                  <LoadingSpinner useLogo label="Loading today's report..." />
                </div>
              ) : (
                <RecordTable
                  records={dailyRecords}
                  showLeaveAction
                  canMarkLeave={canMarkLeave}
                  onMarkLeave={openLeaveDialog}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="late">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-amber-600" />
                Late Arrivals
              </CardTitle>
            </CardHeader>
            <CardContent>
              <RecordTable records={lateRecords} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="leave" className="space-y-4">
          {canExport && (
            <div className="flex justify-end">
              <Button
                variant="outline"
                className="w-full sm:w-auto"
                onClick={() => exportLeaveCSV(leaveRecords, `leave-staff-${today}.csv`)}
              >
                <Download className="h-4 w-4 mr-2" />
                Export Leave CSV
              </Button>
            </div>
          )}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-amber-600" />
                Leave Staff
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
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-orange-600" />
                Missing Logout
              </CardTitle>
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
        description={`Confirm marking ${selectedRecord?.fullName} as leave for ${formatDate(today)}. This action is for admin only.`}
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

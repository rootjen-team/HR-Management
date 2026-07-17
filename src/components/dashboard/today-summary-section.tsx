"use client";

import { memo, useEffect, useState } from "react";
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
import { useDailyReport, useInvalidateCache } from "@/hooks/use-data";
import {
  type AttendanceRecord,
  type LeaveRecord,
  exportCSV,
  exportLeaveCSV,
  RecordTable,
  LeaveReportSection,
} from "@/components/attendance/report-shared";

export type TodayTab = "all" | "late" | "leave" | "missing";

interface TodaySummarySectionProps {
  tabQueryKey?: string;
  basePath?: string;
}

const SummaryStatCard = memo(function SummaryStatCard({
  label,
  value,
  onSelect,
}: {
  label: string;
  value: string | number;
  onSelect: () => void;
}) {
  return (
    <Card
      className="cursor-pointer transition-colors hover:border-primary/40 hover:bg-muted/30"
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      <CardContent className="p-3 sm:pt-4">
        <p className="text-xs text-muted-foreground sm:text-sm">{label}</p>
        <p className="text-lg font-bold sm:text-2xl">{value}</p>
      </CardContent>
    </Card>
  );
});

const TodaySummaryCards = memo(function TodaySummaryCards({
  date,
  onSelectTab,
}: {
  date: string;
  onSelectTab: (tab: TodayTab) => void;
}) {
  const { summary, loading: dailyLoading } = useDailyReport(date);
  const { records: missingRecords, loading: missingLoading } = useDailyReport(
    date,
    "missing_checkout"
  );

  if (dailyLoading && !summary) {
    return (
      <div className="flex justify-center py-8">
        <LoadingSpinner useLogo label="Loading summary..." />
      </div>
    );
  }

  if (!summary) return null;

  const cards: { label: string; value: string | number; tab: TodayTab }[] = [
    { label: "Total", value: summary.total, tab: "all" },
    { label: "Present", value: summary.present, tab: "all" },
    { label: "Late", value: summary.late, tab: "late" },
    { label: "Working", value: summary.working, tab: "all" },
    { label: "Checked Out", value: summary.checkedOut, tab: "all" },
    { label: "Leave", value: summary.leave || 0, tab: "leave" },
    { label: "Absent", value: summary.absent, tab: "all" },
    {
      label: "Missing Logout",
      value: missingLoading && missingRecords.length === 0 ? "…" : missingRecords.length,
      tab: "missing",
    },
    ...(summary.totalHoursWorked != null && summary.totalHoursWorked > 0
      ? [
          {
            label: "Hours Worked",
            value: `${summary.totalHoursWorked.toFixed(1)}h`,
            tab: "all" as const,
          },
        ]
      : []),
  ];

  return (
    <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4 lg:grid-cols-8">
      {cards.map((s) => (
        <SummaryStatCard
          key={s.label}
          label={s.label}
          value={s.value}
          onSelect={() => onSelectTab(s.tab)}
        />
      ))}
    </div>
  );
});

const TodayAllTab = memo(function TodayAllTab({
  date,
  canMarkLeave,
  onMarkLeave,
}: {
  date: string;
  canMarkLeave: boolean;
  onMarkLeave: (record: AttendanceRecord) => void;
}) {
  const { records, loading } = useDailyReport(date);

  return (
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
        {loading && records.length === 0 ? (
          <div className="flex justify-center py-12">
            <LoadingSpinner useLogo label="Loading today's report..." />
          </div>
        ) : (
          <RecordTable
            records={records as AttendanceRecord[]}
            showLeaveAction
            canMarkLeave={canMarkLeave}
            onMarkLeave={onMarkLeave}
          />
        )}
      </CardContent>
    </Card>
  );
});

const TodayLateTab = memo(function TodayLateTab({ date }: { date: string }) {
  const { records, loading } = useDailyReport(date, "late");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-amber-600" />
          Late Arrivals
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading && records.length === 0 ? (
          <div className="flex justify-center py-12">
            <LoadingSpinner useLogo label="Loading late arrivals..." />
          </div>
        ) : (
          <RecordTable records={records as AttendanceRecord[]} />
        )}
      </CardContent>
    </Card>
  );
});

const TodayLeaveTab = memo(function TodayLeaveTab({
  date,
  canExport,
}: {
  date: string;
  canExport: boolean;
}) {
  const { records, loading } = useDailyReport(date, "leave");
  const leaveRecords = records as LeaveRecord[];

  return (
    <div className="space-y-4">
      {canExport && (
        <div className="flex justify-end">
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => exportLeaveCSV(leaveRecords, `leave-staff-${date}.csv`)}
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
          {loading && leaveRecords.length === 0 ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner useLogo label="Loading leave records..." />
            </div>
          ) : (
            <LeaveReportSection records={leaveRecords} />
          )}
        </CardContent>
      </Card>
    </div>
  );
});

const TodayMissingTab = memo(function TodayMissingTab({ date }: { date: string }) {
  const { records, loading } = useDailyReport(date, "missing_checkout");

  return (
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
        {loading && records.length === 0 ? (
          <div className="flex justify-center py-12">
            <LoadingSpinner useLogo label="Loading missing logouts..." />
          </div>
        ) : (
          <RecordTable records={records as AttendanceRecord[]} />
        )}
      </CardContent>
    </Card>
  );
});

const TodayTabBadges = memo(function TodayTabBadges({ date }: { date: string }) {
  const { records: lateRecords } = useDailyReport(date, "late");
  const { records: leaveRecords } = useDailyReport(date, "leave");
  const { records: missingRecords } = useDailyReport(date, "missing_checkout");

  return (
    <>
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
        Missing Logout ({missingRecords.length})
      </TabsTrigger>
    </>
  );
});

function TodayExportButton({ date }: { date: string }) {
  const { records } = useDailyReport(date);

  return (
    <Button
      variant="outline"
      className="w-full sm:w-auto"
      onClick={() => exportCSV(records as AttendanceRecord[], `attendance-today-${date}.csv`)}
    >
      <FileSpreadsheet className="h-4 w-4 mr-2" />
      Export Today CSV
    </Button>
  );
}

export function TodaySummarySection({
  tabQueryKey = "tab",
  basePath = "/dashboard",
}: TodaySummarySectionProps) {
  const router = useRouter();
  const { can } = usePermissions();
  const { invalidateDailyReports } = useInvalidateCache();
  const today = getTodayDate();

  const [todayTab, setTodayTab] = useState<TodayTab>("all");
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<AttendanceRecord | null>(null);
  const [leaveReason, setLeaveReason] = useState("");
  const [markingLeave, setMarkingLeave] = useState(false);

  const canMarkLeave = can("attendance_reports:mark_leave");
  const canExport = can("attendance_reports:export");

  const switchTodayTab = (tab: TodayTab) => {
    setTodayTab(tab);
    router.replace(`${basePath}?${tabQueryKey}=${tab}`, { scroll: false });
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get(tabQueryKey);
    if (tab && ["all", "late", "leave", "missing"].includes(tab)) {
      setTodayTab(tab as TodayTab);
    }
  }, [tabQueryKey]);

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
      invalidateDailyReports(today);
    } catch {
      toast({ title: "Error", description: "Something went wrong", variant: "destructive" });
    } finally {
      setMarkingLeave(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
        <p className="text-sm font-medium text-primary">Today&apos;s Summary</p>
        <p className="text-sm text-muted-foreground">
          Live attendance for {formatDate(today)} — tap a stat to jump to that list
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
        {canExport && <TodayExportButton date={today} />}
      </div>

      <TodaySummaryCards date={today} onSelectTab={switchTodayTab} />

      <Tabs value={todayTab} onValueChange={(value) => switchTodayTab(value as TodayTab)}>
        <div className="mobile-sticky-tabs">
          <TabsList className="h-auto w-full min-w-0 flex-wrap justify-start gap-1 p-1 sm:flex-nowrap">
            <TabsTrigger value="all" className="flex-1 px-2 text-xs sm:flex-none sm:px-3 sm:text-sm">
              All Staff
            </TabsTrigger>
            <TodayTabBadges date={today} />
          </TabsList>
        </div>

        <TabsContent value="all">
          <TodayAllTab date={today} canMarkLeave={canMarkLeave} onMarkLeave={openLeaveDialog} />
        </TabsContent>

        <TabsContent value="late">
          <TodayLateTab date={today} />
        </TabsContent>

        <TabsContent value="leave">
          <TodayLeaveTab date={today} canExport={canExport} />
        </TabsContent>

        <TabsContent value="missing">
          <TodayMissingTab date={today} />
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

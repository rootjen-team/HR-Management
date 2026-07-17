"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Filter, User } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DateRangeInputs } from "@/components/attendance/date-range-inputs";
import { formatDate } from "@/lib/utils";
import { getThisWeekRange, getThisMonthRange, validateCustomDateRange } from "@/lib/date-ranges";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { toast } from "@/hooks/use-toast";
import { usePermissions } from "@/hooks/use-permissions";
import {
  type AttendanceRecord,
  type IndividualStaffStats,
  exportCSV,
  StaffDayRecordsTable,
} from "@/components/attendance/report-shared";
import { formatHours, formatDurationMinutes } from "@/lib/attendance-metrics";

type RangeFilter = "week" | "month" | "custom";

interface StaffOption {
  id: string;
  employeeNo: string;
  fullName: string;
}

interface StaffInfo {
  staffId: string;
  employeeNo: string;
  fullName: string;
  sectionName?: string | null;
}

export default function IndividualSummaryPage() {
  const { can, loading: permLoading } = usePermissions();
  const canView = can("attendance_reports:view");

  const [rangeFilter, setRangeFilter] = useState<RangeFilter>("week");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [fetchingStaff, setFetchingStaff] = useState(false);

  const [appliedRange, setAppliedRange] = useState<{ startDate: string; endDate: string } | null>(
    null
  );
  const [staffInfo, setStaffInfo] = useState<StaffInfo | null>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [stats, setStats] = useState<IndividualStaffStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [customSearched, setCustomSearched] = useState(false);
  const [emptyMessage, setEmptyMessage] = useState<string | null>(null);

  const canExport = can("attendance_reports:export");

  useEffect(() => {
    setFetchingStaff(true);
    fetch("/api/staff?status=active")
      .then((res) => res.json())
      .then((data) => {
        setStaffList(Array.isArray(data) ? data : []);
      })
      .catch(() => setStaffList([]))
      .finally(() => setFetchingStaff(false));
  }, []);

  const fetchIndividualData = useCallback(
    async (startDate: string, endDate: string, staffId: string, fromCustom = false) => {
      setLoading(true);
      setEmptyMessage(null);
      try {
        const res = await fetch(
          `/api/reports/range?startDate=${startDate}&endDate=${endDate}&staffId=${staffId}`
        );
        const data = await res.json();
        if (!res.ok) {
          toast({ title: "Failed", description: data.error, variant: "destructive" });
          return;
        }
        setStaffInfo(data.staff || null);
        setRecords(data.records || []);
        setStats(data.stats || null);
        setAppliedRange({ startDate, endDate });
        if (fromCustom) setCustomSearched(true);
        if ((data.records || []).length === 0) {
          setEmptyMessage(
            data.message ||
              "No attendance records found for this staff in the selected date range"
          );
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!selectedStaffId) {
      setStaffInfo(null);
      setRecords([]);
      setStats(null);
      setAppliedRange(null);
      setCustomSearched(false);
      setEmptyMessage(null);
      return;
    }
    if (rangeFilter === "custom") {
      setRecords([]);
      setStats(null);
      setAppliedRange(null);
      setStaffInfo(null);
      setCustomSearched(false);
      setEmptyMessage(null);
      return;
    }
    const range = rangeFilter === "week" ? getThisWeekRange() : getThisMonthRange();
    fetchIndividualData(range.startDate, range.endDate, selectedStaffId);
  }, [rangeFilter, selectedStaffId, fetchIndividualData]);

  const applyCustomRange = (e?: React.MouseEvent | React.FormEvent) => {
    e?.preventDefault();

    const validation = validateCustomDateRange(customStartDate, customEndDate);
    if (!validation.valid) {
      toast({ title: "Invalid dates", description: validation.error, variant: "destructive" });
      return;
    }
    if (!selectedStaffId) {
      toast({
        title: "Select staff",
        description: "Please select a staff member",
        variant: "destructive",
      });
      return;
    }
    fetchIndividualData(customStartDate, customEndDate, selectedStaffId, true);
  };

  const selectedStaff = staffList.find((s) => s.id === selectedStaffId);

  const statCards = stats
    ? [
        { label: "Total Days", value: stats.totalDays },
        { label: "Present", value: stats.present },
        { label: "Late", value: stats.late },
        { label: "Working", value: stats.working },
        { label: "Checked Out", value: stats.checked_out },
        { label: "Leave", value: stats.leave },
        ...(stats.totalHoursWorked != null && stats.totalHoursWorked > 0
          ? [{ label: "Hours Worked", value: formatHours(stats.totalHoursWorked) }]
          : []),
        ...(stats.totalLateMinutes != null && stats.totalLateMinutes > 0
          ? [{ label: "Late Total", value: formatDurationMinutes(stats.totalLateMinutes) }]
          : []),
        ...(stats.totalExtraTimeMinutes != null && stats.totalExtraTimeMinutes > 0
          ? [{ label: "Extra Time", value: formatDurationMinutes(stats.totalExtraTimeMinutes) }]
          : []),
      ]
    : [];

  const showEmptyCustom =
    rangeFilter === "custom" && customSearched && records.length === 0 && !loading;
  const showCustomPrompt =
    rangeFilter === "custom" && !customSearched && !loading;

  if (permLoading) {
    return (
      <div className="flex justify-center py-24">
        <LoadingSpinner useLogo label="Loading..." />
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="space-y-4 sm:space-y-6">
        <PageHeader title="Individual Summary" description="Detailed attendance summary" />
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            You do not have permission to view individual attendance summaries.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        title="Individual Summary"
        description="Detailed attendance summary for a selected staff member"
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Filter</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5 max-w-md">
            <Label>Staff *</Label>
            <Select value={selectedStaffId} onValueChange={setSelectedStaffId}>
              <SelectTrigger disabled={fetchingStaff}>
                <SelectValue placeholder={fetchingStaff ? "Loading staff..." : "Select staff"} />
              </SelectTrigger>
              <SelectContent>
                {staffList.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.employeeNo} — {s.fullName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={rangeFilter === "week" ? "default" : "outline"}
              size="sm"
              onClick={() => setRangeFilter("week")}
              disabled={!selectedStaffId}
            >
              This Week
            </Button>
            <Button
              type="button"
              variant={rangeFilter === "month" ? "default" : "outline"}
              size="sm"
              onClick={() => setRangeFilter("month")}
              disabled={!selectedStaffId}
            >
              This Month
            </Button>
            <Button
              type="button"
              variant={rangeFilter === "custom" ? "default" : "outline"}
              size="sm"
              onClick={() => setRangeFilter("custom")}
              disabled={!selectedStaffId}
            >
              Between Dates
            </Button>
          </div>

          {rangeFilter === "custom" && (
            <div
              className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyCustomRange();
                }
              }}
            >
              <DateRangeInputs
                startId="indStartDate"
                endId="indEndDate"
                startDate={customStartDate}
                endDate={customEndDate}
                onStartChange={setCustomStartDate}
                onEndChange={setCustomEndDate}
                disabled={loading}
              />
              <Button
                type="button"
                onClick={applyCustomRange}
                disabled={!customStartDate || !customEndDate || !selectedStaffId || loading}
                className="w-full sm:w-auto"
              >
                <Filter className="h-4 w-4 mr-2" />
                {loading ? "Filtering..." : "Filter"}
              </Button>
            </div>
          )}

          {appliedRange && rangeFilter !== "custom" && (
            <p className="text-sm text-muted-foreground">
              Showing: {formatDate(appliedRange.startDate)} — {formatDate(appliedRange.endDate)}
            </p>
          )}
          {rangeFilter === "custom" && customSearched && appliedRange && (
            <p className="text-sm text-muted-foreground">
              Applied: {formatDate(appliedRange.startDate)} — {formatDate(appliedRange.endDate)}
            </p>
          )}
        </CardContent>
      </Card>

      {!selectedStaffId ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Select a staff member to view their individual summary
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-start gap-3">
                <div className="rounded-full bg-primary/10 p-3">
                  <User className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold">
                    {staffInfo?.fullName ?? selectedStaff?.fullName}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {staffInfo?.employeeNo ?? selectedStaff?.employeeNo}
                    {staffInfo?.sectionName ? ` · ${staffInfo.sectionName}` : ""}
                  </p>
                  {appliedRange && (
                    <p className="text-sm text-muted-foreground mt-1">
                      {formatDate(appliedRange.startDate)} — {formatDate(appliedRange.endDate)}
                    </p>
                  )}
                  {loading && (
                    <p className="text-sm text-muted-foreground mt-1">Updating results...</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {loading && records.length === 0 && rangeFilter !== "custom" ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner useLogo label="Loading summary..." />
            </div>
          ) : (
            <>
              {statCards.length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-6">
                  {statCards.map((s) => (
                    <Card key={s.label}>
                      <CardContent className="p-3 sm:pt-4">
                        <p className="text-xs text-muted-foreground sm:text-sm">{s.label}</p>
                        <p className="text-lg font-bold sm:text-2xl">{s.value}</p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              <Card>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <CardTitle>Daily Breakdown</CardTitle>
                  {canExport && records.length > 0 && appliedRange && selectedStaff && (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full sm:w-auto"
                      onClick={() =>
                        exportCSV(
                          records,
                          `individual-${selectedStaff.employeeNo}-${appliedRange.startDate}-to-${appliedRange.endDate}.csv`,
                          { includeDate: true }
                        )
                      }
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Export CSV
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  {showCustomPrompt ? (
                    <p className="py-12 text-center text-muted-foreground">
                      Select dates and click Filter to view records
                    </p>
                  ) : showEmptyCustom ? (
                    <p className="py-12 text-center text-muted-foreground">
                      {emptyMessage ||
                        `No attendance records found between ${formatDate(appliedRange!.startDate)} and ${formatDate(appliedRange!.endDate)}`}
                    </p>
                  ) : (
                    <div className={loading ? "opacity-60 pointer-events-none" : undefined}>
                      <StaffDayRecordsTable records={records} />
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}

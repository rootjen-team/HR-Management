"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Filter } from "lucide-react";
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
  type StaffReportGroup,
  exportCSV,
  exportGroupedCSV,
  RecordTable,
  GroupedStaffReport,
} from "@/components/attendance/report-shared";

type RangeFilter = "week" | "month" | "custom";

interface StaffOption {
  id: string;
  employeeNo: string;
  fullName: string;
}

export default function AllReportsPage() {
  const { can, loading: permLoading } = usePermissions();
  const canView = can("attendance_reports:view");

  const [rangeFilter, setRangeFilter] = useState<RangeFilter>("week");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [fetchingStaff, setFetchingStaff] = useState(false);

  const [appliedRange, setAppliedRange] = useState<{ startDate: string; endDate: string }>(() =>
    getThisWeekRange()
  );
  const [groups, setGroups] = useState<StaffReportGroup[]>([]);
  const [flatRecords, setFlatRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [customSearched, setCustomSearched] = useState(false);
  const [emptyMessage, setEmptyMessage] = useState<string | null>(null);

  const canExport = can("attendance_reports:export");
  const isGroupedView = rangeFilter === "week" || rangeFilter === "month";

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

  const fetchGroupedData = useCallback(async (startDate: string, endDate: string) => {
    setLoading(true);
    setEmptyMessage(null);
    try {
      const res = await fetch(
        `/api/reports/range?startDate=${startDate}&endDate=${endDate}&groupBy=staff`
      );
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Failed", description: data.error, variant: "destructive" });
        return;
      }
      setGroups(data.groups || []);
      setFlatRecords([]);
      setAppliedRange({ startDate, endDate });
      if ((data.groups || []).length === 0) {
        setEmptyMessage(data.message || "No attendance records found for the selected date range");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchStaffRangeData = useCallback(
    async (startDate: string, endDate: string, staffId: string) => {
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
        setFlatRecords(data.records || []);
        setGroups([]);
        setAppliedRange({ startDate, endDate });
        setCustomSearched(true);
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
    if (rangeFilter === "custom") {
      return;
    }
    setCustomSearched(false);
    setEmptyMessage(null);
    const range = rangeFilter === "week" ? getThisWeekRange() : getThisMonthRange();
    fetchGroupedData(range.startDate, range.endDate);
  }, [rangeFilter, fetchGroupedData]);

  const switchToCustom = () => {
    setRangeFilter("custom");
    setCustomSearched(false);
    setEmptyMessage(null);
    setFlatRecords([]);
    setGroups([]);
  };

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
        description: "Please select a staff member for between dates report",
        variant: "destructive",
      });
      return;
    }
    fetchStaffRangeData(customStartDate, customEndDate, selectedStaffId);
  };

  const selectedStaff = staffList.find((s) => s.id === selectedStaffId);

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
        <PageHeader title="All Reports" description="Filter and export attendance records" />
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            You do not have permission to view attendance reports.
          </CardContent>
        </Card>
      </div>
    );
  }

  const renderResults = () => {
    if (isGroupedView) {
      if (loading && groups.length === 0) {
        return (
          <div className="flex justify-center py-12">
            <LoadingSpinner useLogo label="Loading reports..." />
          </div>
        );
      }
      if (groups.length === 0) {
        return (
          <p className="py-12 text-center text-muted-foreground">
            {emptyMessage || "No attendance records found for the selected date range"}
          </p>
        );
      }
      return (
        <div className={loading ? "opacity-60 pointer-events-none" : undefined}>
          <GroupedStaffReport groups={groups} />
        </div>
      );
    }

    if (!customSearched) {
      return (
        <p className="py-12 text-center text-muted-foreground">
          Select dates and staff, then click Filter to view records
        </p>
      );
    }

    if (flatRecords.length === 0) {
      return (
        <p className="py-12 text-center text-muted-foreground">
          {emptyMessage ||
            `No attendance records found for ${selectedStaff?.fullName || "selected staff"} between ${formatDate(appliedRange.startDate)} and ${formatDate(appliedRange.endDate)}`}
        </p>
      );
    }

    return (
      <div className={loading ? "opacity-60 pointer-events-none" : undefined}>
        <RecordTable records={flatRecords} showDate />
      </div>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        title="All Reports"
        description="Weekly and monthly reports grouped by staff, or filter by staff and date range"
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Filter</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={rangeFilter === "week" ? "default" : "outline"}
              size="sm"
              onClick={() => setRangeFilter("week")}
            >
              This Week
            </Button>
            <Button
              type="button"
              variant={rangeFilter === "month" ? "default" : "outline"}
              size="sm"
              onClick={() => setRangeFilter("month")}
            >
              This Month
            </Button>
            <Button
              type="button"
              variant={rangeFilter === "custom" ? "default" : "outline"}
              size="sm"
              onClick={switchToCustom}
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
                startDate={customStartDate}
                endDate={customEndDate}
                onStartChange={setCustomStartDate}
                onEndChange={setCustomEndDate}
                disabled={loading}
              />
              <div className="space-y-1.5 flex-1 min-w-[180px]">
                <Label>Staff *</Label>
                <Select value={selectedStaffId} onValueChange={setSelectedStaffId}>
                  <SelectTrigger disabled={fetchingStaff || loading}>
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
              Showing grouped by staff: {formatDate(appliedRange.startDate)} —{" "}
              {formatDate(appliedRange.endDate)}
            </p>
          )}
          {rangeFilter === "custom" && customSearched && selectedStaff && (
            <p className="text-sm text-muted-foreground">
              {selectedStaff.fullName} ({selectedStaff.employeeNo}):{" "}
              {formatDate(appliedRange.startDate)} — {formatDate(appliedRange.endDate)}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>
              {isGroupedView ? "Staff Grouped Report" : "Staff Attendance Records"}
              {appliedRange && (groups.length > 0 || flatRecords.length > 0) && (
                <span className="block text-sm font-normal text-muted-foreground mt-1">
                  {formatDate(appliedRange.startDate)} — {formatDate(appliedRange.endDate)}
                </span>
              )}
            </CardTitle>
            {isGroupedView && (
              <p className="text-sm text-muted-foreground mt-1">
                Tap each staff row to expand daily records
              </p>
            )}
            {loading && (
              <p className="text-sm text-muted-foreground mt-1">Updating results...</p>
            )}
          </div>
          {canExport && groups.length > 0 && (
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              onClick={() =>
                exportGroupedCSV(
                  groups,
                  `attendance-grouped-${appliedRange.startDate}-to-${appliedRange.endDate}.csv`
                )
              }
            >
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          )}
          {canExport && flatRecords.length > 0 && selectedStaff && (
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              onClick={() =>
                exportCSV(
                  flatRecords,
                  `attendance-${selectedStaff.employeeNo}-${appliedRange.startDate}-to-${appliedRange.endDate}.csv`,
                  { includeDate: true }
                )
              }
            >
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          )}
        </CardHeader>
        <CardContent>{renderResults()}</CardContent>
      </Card>
    </div>
  );
}

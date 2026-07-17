"use client";

import { useEffect, useState } from "react";
import { Download, Filter } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate } from "@/lib/utils";
import { getThisWeekRange, getThisMonthRange } from "@/lib/date-ranges";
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
  const { can } = usePermissions();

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

  const fetchGroupedData = async (startDate: string, endDate: string) => {
    setLoading(true);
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
    } finally {
      setLoading(false);
    }
  };

  const fetchStaffRangeData = async (startDate: string, endDate: string, staffId: string) => {
    setLoading(true);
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
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (rangeFilter === "custom") {
      setGroups([]);
      setFlatRecords([]);
      return;
    }
    const range = rangeFilter === "week" ? getThisWeekRange() : getThisMonthRange();
    fetchGroupedData(range.startDate, range.endDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangeFilter]);

  const applyCustomRange = () => {
    if (!customStartDate || !customEndDate) {
      toast({
        title: "Select dates",
        description: "Please select both start and end dates",
        variant: "destructive",
      });
      return;
    }
    if (customStartDate > customEndDate) {
      toast({
        title: "Invalid range",
        description: "Start date must be before or equal to end date",
        variant: "destructive",
      });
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
              variant={rangeFilter === "week" ? "default" : "outline"}
              size="sm"
              onClick={() => setRangeFilter("week")}
            >
              This Week
            </Button>
            <Button
              variant={rangeFilter === "month" ? "default" : "outline"}
              size="sm"
              onClick={() => setRangeFilter("month")}
            >
              This Month
            </Button>
            <Button
              variant={rangeFilter === "custom" ? "default" : "outline"}
              size="sm"
              onClick={() => setRangeFilter("custom")}
            >
              Between Dates
            </Button>
          </div>

          {rangeFilter === "custom" && (
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
              <div className="space-y-1.5 flex-1 min-w-[140px]">
                <Label htmlFor="startDate">From</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full"
                />
              </div>
              <div className="space-y-1.5 flex-1 min-w-[140px]">
                <Label htmlFor="endDate">To</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="w-full"
                />
              </div>
              <div className="space-y-1.5 flex-1 min-w-[180px]">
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
              <Button
                onClick={applyCustomRange}
                disabled={!customStartDate || !customEndDate || !selectedStaffId}
                className="w-full sm:w-auto"
              >
                <Filter className="h-4 w-4 mr-2" />
                Filter
              </Button>
            </div>
          )}

          {appliedRange && rangeFilter !== "custom" && (
            <p className="text-sm text-muted-foreground">
              Showing grouped by staff: {formatDate(appliedRange.startDate)} —{" "}
              {formatDate(appliedRange.endDate)}
            </p>
          )}
          {rangeFilter === "custom" && flatRecords.length > 0 && selectedStaff && (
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
          </div>
          {canExport && groups.length > 0 && (
            <Button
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
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner useLogo label="Loading reports..." />
            </div>
          ) : rangeFilter === "custom" && flatRecords.length === 0 ? (
            <p className="py-12 text-center text-muted-foreground">
              Select dates and staff, then click Filter to view records
            </p>
          ) : isGroupedView ? (
            <GroupedStaffReport groups={groups} />
          ) : (
            <RecordTable records={flatRecords} showDate />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Download, FileSpreadsheet, CalendarOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatTime, getTodayDate } from "@/lib/utils";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { toast } from "@/hooks/use-toast";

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
  const [date, setDate] = useState(getTodayDate());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [dailyRecords, setDailyRecords] = useState<AttendanceRecord[]>([]);
  const [monthlyRecords, setMonthlyRecords] = useState<AttendanceRecord[]>([]);
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [lateRecords, setLateRecords] = useState<AttendanceRecord[]>([]);
  const [missingCheckout, setMissingCheckout] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [canMarkLeave, setCanMarkLeave] = useState(false);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<AttendanceRecord | null>(null);
  const [leaveReason, setLeaveReason] = useState("");
  const [markingLeave, setMarkingLeave] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        setCanMarkLeave(data.role === "admin" || data.role === "super_admin");
      });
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
  };

  useEffect(() => {
    fetchDaily();
    fetchSpecial("late");
    fetchSpecial("missing_checkout");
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
    if (!selectedRecord?.id || !leaveReason.trim()) return;

    setMarkingLeave(true);
    try {
      const res = await fetch("/api/attendance/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attendanceId: selectedRecord.id, reason: leaveReason }),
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
  }) => (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b">
            <th className="text-left p-2">Emp No</th>
            <th className="text-left p-2">Name</th>
            <th className="text-left p-2">Section</th>
            <th className="text-left p-2">Check In</th>
            <th className="text-left p-2">Check Out</th>
            <th className="text-left p-2">Status</th>
            {showLeaveAction && canMarkLeave && <th className="text-left p-2">Action</th>}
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
              {showLeaveAction && canMarkLeave && (
                <td className="p-2">
                  {r.id && r.status !== "leave" && (
                    <Button variant="outline" size="sm" onClick={() => openLeaveDialog(r)}>
                      <CalendarOff className="h-4 w-4 mr-1" />
                      Mark Leave
                    </Button>
                  )}
                </td>
              )}
            </tr>
          ))}
          {records.length === 0 && (
            <tr>
              <td colSpan={showLeaveAction && canMarkLeave ? 7 : 6} className="p-4 text-center text-muted-foreground">
                No records found
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Attendance Reports</h1>
          <p className="text-muted-foreground">View and export attendance data</p>
        </div>
      </div>

      {summary && (
        <div className="grid gap-4 md:grid-cols-7">
          {[
            { label: "Total", value: summary.total },
            { label: "Present", value: summary.present },
            { label: "Late", value: summary.late },
            { label: "Working", value: summary.working },
            { label: "Checked Out", value: summary.checkedOut },
            { label: "Leave", value: summary.leave || 0 },
            { label: "Absent", value: summary.absent },
          ].map((s) => (
            <Card key={s.label}>
              <CardContent className="pt-4">
                <p className="text-sm text-muted-foreground">{s.label}</p>
                <p className="text-2xl font-bold">{s.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Tabs defaultValue="daily">
        <TabsList>
          <TabsTrigger value="daily">Daily</TabsTrigger>
          <TabsTrigger value="monthly">Monthly</TabsTrigger>
          <TabsTrigger value="late">Late Arrivals</TabsTrigger>
          <TabsTrigger value="missing">Missing Checkout</TabsTrigger>
        </TabsList>

        <TabsContent value="daily" className="space-y-4">
          <div className="flex gap-4 items-center">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-auto" />
            <Button variant="outline" onClick={() => exportCSV(dailyRecords, `attendance-${date}.csv`)}>
              <FileSpreadsheet className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Daily Report - {formatDate(date)}</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-12">
                  <LoadingSpinner useLogo label="Loading report..." />
                </div>
              ) : (
                <RecordTable records={dailyRecords} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="monthly" className="space-y-4">
          <div className="flex gap-4 items-center">
            <Input
              type="number"
              value={month}
              onChange={(e) => setMonth(parseInt(e.target.value))}
              className="w-20"
              min={1}
              max={12}
            />
            <Input
              type="number"
              value={year}
              onChange={(e) => setYear(parseInt(e.target.value))}
              className="w-24"
            />
            <Button
              variant="outline"
              onClick={() => exportCSV(monthlyRecords, `attendance-${year}-${month}.csv`)}
            >
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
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

        <TabsContent value="missing">
          <Card>
            <CardHeader>
              <CardTitle>Missing Checkout - {formatDate(date)}</CardTitle>
              {canMarkLeave && (
                <p className="text-sm text-muted-foreground">
                  Admin can mark missing checkout as leave day with confirmation
                </p>
              )}
            </CardHeader>
            <CardContent>
              <RecordTable records={missingCheckout} showLeaveAction />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={leaveDialogOpen} onOpenChange={setLeaveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark as Leave Day</DialogTitle>
            <DialogDescription>
              Confirm marking {selectedRecord?.fullName} as leave for {formatDate(date)}.
              This action is for admin only.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="leaveReason">Reason *</Label>
            <Textarea
              id="leaveReason"
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              placeholder="Enter reason for leave..."
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLeaveDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={confirmMarkLeave} disabled={markingLeave || !leaveReason.trim()}>
              {markingLeave ? (
                <span className="flex items-center gap-2">
                  <LoadingSpinner size="sm" />
                  Saving...
                </span>
              ) : (
                "Confirm Leave"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

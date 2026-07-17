"use client";

import { memo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend,
} from "recharts";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { usePermissions } from "@/hooks/use-permissions";
import { useDashboardStats } from "@/hooks/use-data";

type GraphView = "summary" | "weekly" | "all";

const StatCard = memo(function StatCard({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-xl font-bold">{value}</p>
      </CardContent>
    </Card>
  );
});

const TodayBreakdownChart = memo(function TodayBreakdownChart({
  totalStaff,
  checkedIn,
  working,
  late,
  checkedOut,
  leave,
  absent,
}: {
  totalStaff: number;
  checkedIn: number;
  working: number;
  late: number;
  checkedOut: number;
  leave: number;
  absent: number;
}) {
  const todayBreakdown = [
    { name: "Working", value: working, fill: "hsl(217, 91%, 60%)" },
    { name: "Late", value: late, fill: "hsl(38, 92%, 50%)" },
    { name: "Checked Out", value: checkedOut, fill: "hsl(142, 71%, 45%)" },
    { name: "Leave", value: leave, fill: "hsl(271, 81%, 56%)" },
    { name: "Absent", value: absent, fill: "hsl(0, 84%, 60%)" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Today&apos;s Status Breakdown</CardTitle>
        <p className="text-sm text-muted-foreground">
          {totalStaff} active staff · {checkedIn} checked in
        </p>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={todayBreakdown}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="value" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
});

const MonthBreakdownChart = memo(function MonthBreakdownChart({
  monthSummary,
}: {
  monthSummary?: {
    present: number;
    late: number;
    working: number;
    checked_out: number;
    leave: number;
    total: number;
  };
}) {
  const monthBreakdown = monthSummary
    ? [
        { name: "Present", value: monthSummary.present || 0 },
        { name: "Late", value: monthSummary.late || 0 },
        { name: "Working", value: monthSummary.working || 0 },
        { name: "Checked Out", value: monthSummary.checked_out || 0 },
        { name: "Leave", value: monthSummary.leave || 0 },
      ]
    : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>This Month Overview</CardTitle>
        <p className="text-sm text-muted-foreground">
          {monthSummary?.total || 0} attendance records this month
        </p>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={monthBreakdown}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="value" fill="hsl(24, 95%, 53%)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
});

const WeeklyTrendChart = memo(function WeeklyTrendChart({
  weeklyTrend,
}: {
  weeklyTrend: { date: string; day: string; present: number; absent: number }[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Weekly Attendance Trend</CardTitle>
        <p className="text-sm text-muted-foreground">Present vs absent over the last 7 days</p>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={320}>
          <LineChart data={weeklyTrend}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="day" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Legend />
            <Line
              type="monotone"
              dataKey="present"
              stroke="#22c55e"
              strokeWidth={2}
              name="Present"
              dot={{ r: 4 }}
            />
            <Line
              type="monotone"
              dataKey="absent"
              stroke="#ef4444"
              strokeWidth={2}
              name="Absent"
              dot={{ r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
});

export function AttendanceActivityContent() {
  const { can, loading: permLoading } = usePermissions();
  const canView = can("dashboard:view");
  const { data, loading, error } = useDashboardStats(!permLoading && canView);
  const [view, setView] = useState<GraphView>("summary");

  if (permLoading) {
    return (
      <div className="flex justify-center py-24">
        <LoadingSpinner useLogo label="Loading..." />
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="space-y-6">
        <PageHeader title="Attendance Activity" description="Graphical attendance overview" />
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            You do not have permission to view attendance activity graphs.
          </CardContent>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <LoadingSpinner useLogo label="Loading activity data..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Attendance Activity" description="Graphical attendance overview" />
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            {error || "Unable to load activity data"}
          </CardContent>
        </Card>
      </div>
    );
  }

  const showSummary = view === "summary" || view === "all";
  const showWeekly = view === "weekly" || view === "all";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Activity"
        description="Graphical overview of attendance trends and status breakdowns"
      />

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={view === "summary" ? "default" : "outline"}
          size="sm"
          onClick={() => setView("summary")}
        >
          Summary
        </Button>
        <Button
          type="button"
          variant={view === "weekly" ? "default" : "outline"}
          size="sm"
          onClick={() => setView("weekly")}
        >
          Weekly Trend
        </Button>
        <Button
          type="button"
          variant={view === "all" ? "default" : "outline"}
          size="sm"
          onClick={() => setView("all")}
        >
          All
        </Button>
      </div>

      {showSummary && (
        <div className="grid gap-4 md:grid-cols-2">
          <TodayBreakdownChart
            totalStaff={data.totalStaff || 0}
            checkedIn={data.checkedIn || 0}
            working={data.working || 0}
            late={data.late || 0}
            checkedOut={data.checked_out || 0}
            leave={data.leave || 0}
            absent={data.absent || 0}
          />
          <MonthBreakdownChart monthSummary={data.monthSummary} />
        </div>
      )}

      {showWeekly && <WeeklyTrendChart weeklyTrend={data.weeklyTrend || []} />}

      {view === "all" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Total Staff", value: data.totalStaff || 0 },
            { label: "Present Today", value: data.present || 0 },
            { label: "Late Today", value: data.late || 0 },
            { label: "Absent Today", value: data.absent || 0 },
            { label: "Checked In", value: data.checkedIn || 0 },
            { label: "Checked Out", value: data.checked_out || 0 },
          ].map((stat) => (
            <StatCard key={stat.label} label={stat.label} value={stat.value} />
          ))}
        </div>
      )}
    </div>
  );
}

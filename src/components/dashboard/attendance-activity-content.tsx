"use client";

import { useEffect, useState } from "react";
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
import { getThisMonthRange } from "@/lib/date-ranges";

type GraphView = "summary" | "weekly" | "all";

interface DashboardData {
  totalStaff: number;
  present: number;
  absent: number;
  late: number;
  working: number;
  checked_out: number;
  leave: number;
  checkedIn: number;
  weeklyTrend: { date: string; day: string; present: number; absent: number }[];
}

interface MonthSummary {
  present: number;
  late: number;
  working: number;
  checked_out: number;
  leave: number;
  total: number;
}

export function AttendanceActivityContent() {
  const [view, setView] = useState<GraphView>("summary");
  const [data, setData] = useState<DashboardData | null>(null);
  const [monthSummary, setMonthSummary] = useState<MonthSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [dashboardRes, monthRange] = await Promise.all([
          fetch("/api/reports/daily?type=dashboard"),
          Promise.resolve(getThisMonthRange()),
        ]);

        const dashboardData = await dashboardRes.json();
        setData(dashboardData);

        const rangeRes = await fetch(
          `/api/reports/range?startDate=${monthRange.startDate}&endDate=${monthRange.endDate}`
        );
        const rangeData = await rangeRes.json();
        if (rangeData.summary) {
          setMonthSummary(rangeData.summary);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <LoadingSpinner useLogo label="Loading activity data..." />
      </div>
    );
  }

  const todayBreakdown = [
    { name: "Working", value: data?.working || 0, fill: "hsl(217, 91%, 60%)" },
    { name: "Late", value: data?.late || 0, fill: "hsl(38, 92%, 50%)" },
    { name: "Checked Out", value: data?.checked_out || 0, fill: "hsl(142, 71%, 45%)" },
    { name: "Leave", value: data?.leave || 0, fill: "hsl(271, 81%, 56%)" },
    { name: "Absent", value: data?.absent || 0, fill: "hsl(0, 84%, 60%)" },
  ];

  const monthBreakdown = monthSummary
    ? [
        { name: "Present", value: monthSummary.present || 0 },
        { name: "Late", value: monthSummary.late || 0 },
        { name: "Working", value: monthSummary.working || 0 },
        { name: "Checked Out", value: monthSummary.checked_out || 0 },
        { name: "Leave", value: monthSummary.leave || 0 },
      ]
    : [];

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
          variant={view === "summary" ? "default" : "outline"}
          size="sm"
          onClick={() => setView("summary")}
        >
          Summary
        </Button>
        <Button
          variant={view === "weekly" ? "default" : "outline"}
          size="sm"
          onClick={() => setView("weekly")}
        >
          Weekly Trend
        </Button>
        <Button
          variant={view === "all" ? "default" : "outline"}
          size="sm"
          onClick={() => setView("all")}
        >
          All
        </Button>
      </div>

      {showSummary && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Today&apos;s Status Breakdown</CardTitle>
              <p className="text-sm text-muted-foreground">
                {data?.totalStaff || 0} active staff · {data?.checkedIn || 0} checked in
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
        </div>
      )}

      {showWeekly && (
        <Card>
          <CardHeader>
            <CardTitle>Weekly Attendance Trend</CardTitle>
            <p className="text-sm text-muted-foreground">Present vs absent over the last 7 days</p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={data?.weeklyTrend || []}>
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
      )}

      {view === "all" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Total Staff", value: data?.totalStaff || 0 },
            { label: "Present Today", value: data?.present || 0 },
            { label: "Late Today", value: data?.late || 0 },
            { label: "Absent Today", value: data?.absent || 0 },
            { label: "Checked In", value: data?.checkedIn || 0 },
            { label: "Checked Out", value: data?.checked_out || 0 },
          ].map((stat) => (
            <Card key={stat.label}>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{stat.label}</p>
                <p className="text-xl font-bold">{stat.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

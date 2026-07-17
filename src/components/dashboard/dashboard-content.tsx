"use client";

import { PageHeader } from "@/components/layout/page-header";
import { DashboardQuickLinks } from "@/components/dashboard/dashboard-quick-links";
import { TodaySummarySection } from "@/components/dashboard/today-summary-section";
import { Card, CardContent } from "@/components/ui/card";
import { usePermissions } from "@/hooks/use-permissions";
import { formatDate, getTodayDate } from "@/lib/utils";

export function DashboardContent() {
  const { can, loading } = usePermissions();
  const today = getTodayDate();
  const canViewTodaySummary = can("attendance_reports:view");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={`Welcome back — ${formatDate(today)}`}
      />

      <DashboardQuickLinks />

      {!loading && canViewTodaySummary ? (
        <TodaySummarySection />
      ) : !loading ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            You do not have permission to view today&apos;s attendance summary.
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

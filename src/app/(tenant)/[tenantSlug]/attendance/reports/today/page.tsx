"use client";

import { PageHeader } from "@/components/layout/page-header";
import { TodaySummarySection } from "@/components/dashboard/today-summary-section";
import { Card, CardContent } from "@/components/ui/card";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { usePermissions } from "@/hooks/use-permissions";
import { TODAY_REPORT_VIEW_PERMISSIONS } from "@/lib/permissions";
import { formatDate, getTodayDate } from "@/lib/utils";

import { useTenantPath } from "@/hooks/use-tenant-path";

export default function TodayReportPage() {
  const { canAny, loading } = usePermissions();
  const { tenantPath } = useTenantPath();
  const today = getTodayDate();
  const canView = canAny([...TODAY_REPORT_VIEW_PERMISSIONS]);

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <LoadingSpinner useLogo label="Loading today's report..." />
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="space-y-6">
        <PageHeader title="Today's Report" description={`Attendance for ${formatDate(today)}`} />
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            You do not have permission to view today&apos;s attendance report.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Today's Report" description={`Live attendance for ${formatDate(today)}`} />
      <TodaySummarySection basePath={tenantPath("/attendance/reports/today")} />
    </div>
  );
}

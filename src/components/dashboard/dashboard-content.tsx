"use client";

import { PageHeader } from "@/components/layout/page-header";
import { DashboardQuickLinks } from "@/components/dashboard/dashboard-quick-links";
import { TodaySummarySection } from "@/components/dashboard/today-summary-section";
import { formatDate, getTodayDate } from "@/lib/utils";

export function DashboardContent() {
  const today = getTodayDate();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={`Welcome back — ${formatDate(today)}`}
      />

      <DashboardQuickLinks />

      <TodaySummarySection />
    </div>
  );
}

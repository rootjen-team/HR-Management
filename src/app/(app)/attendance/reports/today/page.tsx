"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { usePermissions } from "@/hooks/use-permissions";
import { LoadingSpinner } from "@/components/ui/loading-spinner";

export default function TodayReportRedirectPage() {
  const router = useRouter();
  const { can, loading } = usePermissions();

  useEffect(() => {
    if (loading) return;
    if (can("dashboard:view")) {
      router.replace("/dashboard");
      return;
    }
    if (can("attendance_reports:view")) {
      router.replace("/attendance/reports/all");
      return;
    }
    router.replace("/profile");
  }, [can, loading, router]);

  return (
    <div className="flex justify-center py-24">
      <LoadingSpinner useLogo label="Redirecting..." />
    </div>
  );
}

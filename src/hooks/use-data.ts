"use client";

import { useCallback } from "react";
import useSWR, { useSWRConfig } from "swr";
import { fetcher } from "@/lib/fetcher";
import {
  AUTH_ME_KEY,
  DASHBOARD_STATS_KEY,
  dailyReportKey,
  isDailyReportKey,
  isStaffKey,
  type DailyReportType,
} from "@/lib/swr-keys";
import type {
  AttendanceRecord,
  LeaveRecord,
  ReportSummary,
} from "@/components/attendance/report-shared";

export interface StaffMember {
  id: string;
  employeeNo: string;
  firstName?: string;
  lastName?: string;
  fullName: string;
  mobile?: string;
  nic?: string;
  sectionName?: string;
  shiftLabel?: string;
  status: string;
}

interface DailyReportResponse {
  records?: AttendanceRecord[] | LeaveRecord[];
  summary?: ReportSummary;
}

export function useInvalidateCache() {
  const { mutate } = useSWRConfig();

  const invalidateStaff = useCallback(() => {
    mutate(isStaffKey, undefined, { revalidate: true });
  }, [mutate]);

  const invalidateDailyReports = useCallback(
    (date: string) => {
      mutate((key) => isDailyReportKey(key, date), undefined, { revalidate: true });
      mutate(DASHBOARD_STATS_KEY, undefined, { revalidate: true });
    },
    [mutate]
  );

  const invalidateAuth = useCallback(() => {
    mutate(AUTH_ME_KEY, undefined, { revalidate: true });
  }, [mutate]);

  return { invalidateStaff, invalidateDailyReports, invalidateAuth };
}

export function useStaff(options?: {
  search?: string;
  status?: string;
  enabled?: boolean;
}) {
  const params = new URLSearchParams();
  if (options?.search) params.set("search", options.search);
  if (options?.status) params.set("status", options.status);
  const query = params.toString();
  const key = options?.enabled === false ? null : query ? `/api/staff?${query}` : "/api/staff";

  const { data, error, isLoading, isValidating, mutate } = useSWR<StaffMember[]>(
    key,
    fetcher,
    {
      keepPreviousData: true,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      revalidateIfStale: false,
    }
  );

  return {
    staff: Array.isArray(data) ? data : [],
    error: error?.message ?? null,
    loading: isLoading && !data,
    isValidating,
    mutate,
  };
}

export function useActiveStaff(enabled = true) {
  return useStaff({ status: "active", enabled });
}

export function useDailyReport(date: string, type?: DailyReportType) {
  const key = dailyReportKey(date, type);

  const { data, error, isLoading, isValidating, mutate } = useSWR<DailyReportResponse>(
    key,
    fetcher,
    { keepPreviousData: true }
  );

  return {
    records: (data?.records ?? []) as AttendanceRecord[] | LeaveRecord[],
    summary: data?.summary ?? null,
    error: error?.message ?? null,
    loading: isLoading && !data,
    isValidating,
    mutate,
  };
}

export interface DashboardStats {
  totalStaff: number;
  present: number;
  absent: number;
  late: number;
  working: number;
  checked_out: number;
  leave: number;
  checkedIn: number;
  weeklyTrend: { date: string; day: string; present: number; absent: number }[];
  monthSummary?: {
    present: number;
    late: number;
    working: number;
    checked_out: number;
    leave: number;
    total: number;
  };
}

export function useDashboardStats(enabled = true) {
  const { data, error, isLoading, isValidating, mutate } = useSWR<DashboardStats>(
    enabled ? "/api/reports/daily?type=dashboard" : null,
    fetcher,
    { keepPreviousData: true }
  );

  return {
    data: data ?? null,
    error: error?.message ?? null,
    loading: isLoading && !data,
    isValidating,
    mutate,
  };
}

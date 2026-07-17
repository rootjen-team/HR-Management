export type DailyReportType = "late" | "missing_checkout" | "leave";

export function staffKey(params?: { search?: string; status?: string }) {
  const searchParams = new URLSearchParams();
  if (params?.search) searchParams.set("search", params.search);
  if (params?.status) searchParams.set("status", params.status);
  const query = searchParams.toString();
  return query ? `/api/staff?${query}` : "/api/staff";
}

export function dailyReportKey(date: string, type?: DailyReportType) {
  const searchParams = new URLSearchParams({ date });
  if (type) searchParams.set("type", type);
  return `/api/reports/daily?${searchParams}`;
}

export const AUTH_ME_KEY = "/api/auth/me";
export const DASHBOARD_STATS_KEY = "/api/reports/daily?type=dashboard";

export function isStaffKey(key: unknown): key is string {
  return typeof key === "string" && key.startsWith("/api/staff");
}

export function isDailyReportKey(key: unknown, date?: string): key is string {
  if (typeof key !== "string" || !key.startsWith("/api/reports/daily")) return false;
  if (!date) return true;
  return key.includes(`date=${date}`);
}

/** Keys that change during the day and benefit from activity-based refresh. */
export function isLiveDataKey(key: unknown): key is string {
  return isDailyReportKey(key);
}

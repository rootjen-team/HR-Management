import { getTodayDate } from "@/lib/utils";

export function getThisWeekRange(): { startDate: string; endDate: string } {
  const today = getTodayDate();
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const endDate = sunday.toISOString().split("T")[0];
  return {
    startDate: monday.toISOString().split("T")[0],
    endDate: endDate > today ? today : endDate,
  };
}

export function getThisMonthRange(): { startDate: string; endDate: string } {
  const today = getTodayDate();
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const endDate = end.toISOString().split("T")[0];
  return {
    startDate: start.toISOString().split("T")[0],
    endDate: endDate > today ? today : endDate,
  };
}

export interface DateRangeValidationResult {
  valid: boolean;
  error?: string;
}

export function validateCustomDateRange(
  startDate: string,
  endDate: string
): DateRangeValidationResult {
  const today = getTodayDate();

  if (!startDate || !endDate) {
    return { valid: false, error: "Please select both start and end dates" };
  }
  if (startDate > today) {
    return { valid: false, error: "Start date cannot be after today" };
  }
  if (endDate > today) {
    return { valid: false, error: "End date cannot be after today" };
  }
  if (startDate > endDate) {
    return { valid: false, error: "From date must be on or before To date" };
  }
  return { valid: true };
}

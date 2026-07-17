import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { DEFAULT_TIMEZONE, getTodayDateInTimezone } from "@/lib/timezone-utils";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: Date | string | null): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatTime(date: Date | string | null): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function formatDateTime(date: Date | string | null): string {
  if (!date) return "-";
  return `${formatDate(date)} ${formatTime(date)}`;
}

export function getTodayDate(timeZone: string = DEFAULT_TIMEZONE): string {
  return getTodayDateInTimezone(timeZone);
}

export function parseDateString(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00`);
}

export function formatTime12h(time: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function formatShiftInterval(startTime: string, endTime: string): string {
  return `${formatTime12h(startTime)} - ${formatTime12h(endTime)}`;
}

/** Convert HTML time input (HH:mm) to MySQL time (HH:mm:ss) */
export function normalizeTimeToDb(time: string): string {
  if (!time) return time;
  return time.length === 5 ? `${time}:00` : time;
}

/** Normalize MySQL time / HTML time input to HH:mm:ss for calculations */
export function normalizeShiftTime(
  time: string | Date | null | undefined
): string | null {
  if (time == null || time === "") return null;

  if (time instanceof Date) {
    // MySQL TIME is a wall-clock value — use local hours, not UTC
    const hours = time.getHours();
    const minutes = time.getMinutes();
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:00`;
  }

  if (typeof time === "string") {
    const trimmed = time.trim();
    if (!trimmed) return null;
    return trimmed.length === 5 ? `${trimmed}:00` : trimmed;
  }

  return null;
}

/** Convert MySQL time to HTML time input value (HH:mm) */
export function normalizeTimeForInput(time: string | Date | null | undefined): string {
  const normalized = normalizeShiftTime(time);
  if (!normalized) return "";
  return normalized.slice(0, 5);
}

export function parseTimeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export { isLateCheckIn as isLateArrival } from "@/lib/attendance-metrics";

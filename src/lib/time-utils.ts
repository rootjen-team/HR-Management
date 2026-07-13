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

/** Convert MySQL time to HTML time input value (HH:mm) */
export function normalizeTimeForInput(time: string | null | undefined): string {
  if (!time) return "";
  return time.slice(0, 5);
}

export function parseTimeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function isLateArrival(
  checkIn: Date,
  shiftStartTime: string,
  graceMinutes: number,
  lateThresholdMinutes: number
): boolean {
  const [hours, minutes] = shiftStartTime.split(":").map(Number);
  const shiftStart = new Date(checkIn);
  shiftStart.setHours(hours, minutes, 0, 0);
  const lateAfter = new Date(shiftStart.getTime() + lateThresholdMinutes * 60000);
  return checkIn > lateAfter;
}

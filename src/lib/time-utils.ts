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

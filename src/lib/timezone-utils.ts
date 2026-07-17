export const DEFAULT_TIMEZONE = "Asia/Colombo";

export interface ZonedTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function getZonedTimeParts(date: Date, timeZone: string = DEFAULT_TIMEZONE): ZonedTimeParts {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  const hour = get("hour");

  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: hour === 24 ? 0 : hour,
    minute: get("minute"),
    second: get("second"),
  };
}

/** Build a UTC instant for a wall-clock date/time in the app timezone */
export function parseDateTimeInTimezone(
  dateStr: string,
  timeStr: string,
  timeZone: string = DEFAULT_TIMEZONE
): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  const normalizedTime = timeStr.trim().length === 5 ? `${timeStr.trim()}:00` : timeStr.trim();
  const [hour, minute, second = 0] = normalizedTime.split(":").map(Number);

  let utcMs = Date.UTC(year, month - 1, day, hour, minute, second);

  for (let i = 0; i < 4; i++) {
    const parts = getZonedTimeParts(new Date(utcMs), timeZone);
    if (
      parts.year === year &&
      parts.month === month &&
      parts.day === day &&
      parts.hour === hour &&
      parts.minute === minute
    ) {
      return new Date(utcMs);
    }

    const desiredMinutes = wallClockToMinutes(hour, minute);
    const actualMinutes = wallClockToMinutes(parts.hour, parts.minute);
    let deltaMinutes = desiredMinutes - actualMinutes;

    if (parts.day !== day) {
      deltaMinutes += (day - parts.day) * 24 * 60;
    }

    utcMs += deltaMinutes * 60 * 1000;
  }

  return new Date(utcMs);
}

export function getTodayDateInTimezone(timeZone: string = DEFAULT_TIMEZONE): string {
  const { year, month, day } = getZonedTimeParts(new Date(), timeZone);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function wallClockToMinutes(hour: number, minute: number): number {
  return hour * 60 + minute;
}

export function parseShiftTimeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(":").map(Number);
  return wallClockToMinutes(hours, minutes);
}

/** Minutes after shift start + grace on the check-in calendar day in app timezone */
export function minutesAfterShiftStart(
  checkIn: Date,
  shiftStartTime: string,
  graceMinutes: number,
  timeZone: string = DEFAULT_TIMEZONE
): number {
  const { hour, minute } = getZonedTimeParts(checkIn, timeZone);
  const checkInMinutes = wallClockToMinutes(hour, minute);
  const shiftStartMinutes = parseShiftTimeToMinutes(shiftStartTime);
  return checkInMinutes - (shiftStartMinutes + graceMinutes);
}

/** Minutes before shift start on the check-in calendar day in app timezone */
export function minutesBeforeShiftStart(
  checkIn: Date,
  shiftStartTime: string,
  timeZone: string = DEFAULT_TIMEZONE
): number {
  const { hour, minute } = getZonedTimeParts(checkIn, timeZone);
  const checkInMinutes = wallClockToMinutes(hour, minute);
  const shiftStartMinutes = parseShiftTimeToMinutes(shiftStartTime);
  return shiftStartMinutes - checkInMinutes;
}

/** Minutes after shift end on the check-out calendar day in app timezone */
export function minutesAfterShiftEnd(
  checkOut: Date,
  shiftEndTime: string,
  timeZone: string = DEFAULT_TIMEZONE
): number {
  const { hour, minute } = getZonedTimeParts(checkOut, timeZone);
  const checkOutMinutes = wallClockToMinutes(hour, minute);
  const shiftEndMinutes = parseShiftTimeToMinutes(shiftEndTime);
  return checkOutMinutes - shiftEndMinutes;
}

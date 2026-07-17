import {
  DEFAULT_TIMEZONE,
  minutesAfterShiftEnd,
  minutesAfterShiftStart,
  minutesBeforeShiftStart,
} from "@/lib/timezone-utils";

export interface StaffShiftTimes {
  shiftStartTime: string | null;
  shiftEndTime: string | null;
}

export interface AttendanceMetrics {
  hoursWorked: number | null;
  lateMinutes: number | null;
  earlyCheckInMinutes: number | null;
  extraCheckOutMinutes: number | null;
  extraTimeMinutes: number | null;
}

export interface AttendanceMetricsTotals {
  totalHoursWorked: number;
  totalLateMinutes: number;
  totalExtraTimeMinutes: number;
}

export function roundHours(hours: number): number {
  return Math.round(hours * 100) / 100;
}

/** @deprecated Use timezone-aware helpers; kept for compatibility */
export function buildShiftDateTime(baseDate: Date, timeStr: string): Date {
  const [hours, minutes] = timeStr.split(":").map(Number);
  const dt = new Date(baseDate);
  dt.setHours(hours, minutes, 0, 0);
  return dt;
}

/** Late if check-in is after shift start + grace period (in app timezone) */
export function isLateCheckIn(
  checkIn: Date,
  shiftStartTime: string,
  graceMinutes: number,
  timeZone: string = DEFAULT_TIMEZONE
): boolean {
  return minutesAfterShiftStart(checkIn, shiftStartTime, graceMinutes, timeZone) > 0;
}

/** Minutes late beyond grace period after usual (shift) start time */
export function computeLateMinutes(
  checkIn: Date,
  shiftStartTime: string,
  graceMinutes: number,
  timeZone: string = DEFAULT_TIMEZONE
): number {
  const lateBy = minutesAfterShiftStart(checkIn, shiftStartTime, graceMinutes, timeZone);
  return lateBy > 0 ? lateBy : 0;
}

/** Minutes before usual (shift) start time when checking in early */
export function computeEarlyCheckInMinutes(
  checkIn: Date,
  shiftStartTime: string,
  timeZone: string = DEFAULT_TIMEZONE
): number {
  const earlyBy = minutesBeforeShiftStart(checkIn, shiftStartTime, timeZone);
  return earlyBy > 0 ? earlyBy : 0;
}

/** Minutes after usual (shift) end time when checking out late */
export function computeExtraCheckOutMinutes(
  checkOut: Date,
  shiftEndTime: string,
  timeZone: string = DEFAULT_TIMEZONE
): number {
  const extraBy = minutesAfterShiftEnd(checkOut, shiftEndTime, timeZone);
  return extraBy > 0 ? extraBy : 0;
}

export function computeHoursWorked(checkIn: Date, checkOut: Date): number {
  return roundHours((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60));
}

export function computeAttendanceMetrics(
  checkIn: Date | string | null | undefined,
  checkOut: Date | string | null | undefined,
  shift: StaffShiftTimes,
  graceMinutes: number = 15,
  timeZone: string = DEFAULT_TIMEZONE
): AttendanceMetrics {
  const metrics: AttendanceMetrics = {
    hoursWorked: null,
    lateMinutes: null,
    earlyCheckInMinutes: null,
    extraCheckOutMinutes: null,
    extraTimeMinutes: null,
  };

  if (!checkIn) return metrics;

  const checkInDate = checkIn instanceof Date ? checkIn : new Date(checkIn);

  if (shift.shiftStartTime) {
    metrics.lateMinutes = computeLateMinutes(
      checkInDate,
      shift.shiftStartTime,
      graceMinutes,
      timeZone
    );
    metrics.earlyCheckInMinutes = computeEarlyCheckInMinutes(
      checkInDate,
      shift.shiftStartTime,
      timeZone
    );
  }

  if (checkOut) {
    const checkOutDate = checkOut instanceof Date ? checkOut : new Date(checkOut);
    metrics.hoursWorked = computeHoursWorked(checkInDate, checkOutDate);

    if (shift.shiftEndTime) {
      metrics.extraCheckOutMinutes = computeExtraCheckOutMinutes(
        checkOutDate,
        shift.shiftEndTime,
        timeZone
      );
    }
  }

  const early = metrics.earlyCheckInMinutes ?? 0;
  const extraOut = metrics.extraCheckOutMinutes ?? 0;
  if (shift.shiftStartTime || shift.shiftEndTime) {
    metrics.extraTimeMinutes = early + extraOut;
  }

  return metrics;
}

export function sumAttendanceMetrics(
  records: Array<{
    hoursWorked?: number | null;
    lateMinutes?: number | null;
    extraTimeMinutes?: number | null;
  }>
): AttendanceMetricsTotals {
  return records.reduce(
    (acc, record) => ({
      totalHoursWorked: roundHours(acc.totalHoursWorked + (record.hoursWorked ?? 0)),
      totalLateMinutes: acc.totalLateMinutes + (record.lateMinutes ?? 0),
      totalExtraTimeMinutes: acc.totalExtraTimeMinutes + (record.extraTimeMinutes ?? 0),
    }),
    { totalHoursWorked: 0, totalLateMinutes: 0, totalExtraTimeMinutes: 0 }
  );
}

export function formatDurationMinutes(minutes: number | null | undefined): string {
  if (minutes == null || minutes <= 0) return "-";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

export function formatHours(hours: number | null | undefined): string {
  if (hours == null) return "-";
  return `${hours.toFixed(2)}h`;
}

export function isRecordLate(
  status: string | null | undefined,
  lateMinutes?: number | null
): boolean {
  if (status === "absent" || status === "leave") return false;
  return status === "late" || (lateMinutes ?? 0) > 0;
}

/** Status for display — recomputes late from check-in vs usual start time */
export function getDisplayStatus(record: {
  status: string;
  lateMinutes?: number | null;
}): string {
  if (record.status === "absent" || record.status === "leave") return record.status;
  if (isRecordLate(record.status, record.lateMinutes)) {
    return record.status === "checked_out" ? "checked_out" : "late";
  }
  return record.status;
}

export function formatExtraTime(
  earlyCheckInMinutes: number | null | undefined,
  extraCheckOutMinutes: number | null | undefined
): string {
  const parts: string[] = [];
  if (earlyCheckInMinutes && earlyCheckInMinutes > 0) {
    parts.push(`${formatDurationMinutes(earlyCheckInMinutes)} early`);
  }
  if (extraCheckOutMinutes && extraCheckOutMinutes > 0) {
    parts.push(`${formatDurationMinutes(extraCheckOutMinutes)} after shift`);
  }
  return parts.length > 0 ? parts.join(", ") : "-";
}

import {
  computeAttendanceMetrics,
  sumAttendanceMetrics,
  type AttendanceMetrics,
  type AttendanceMetricsTotals,
} from "@/lib/attendance-metrics";
import { resolveStaffShiftContextSync } from "@/lib/attendance-shift";

export interface AttendanceRecordWithMetrics {
  hoursWorked: number | null;
  lateMinutes: number | null;
  earlyCheckInMinutes: number | null;
  extraCheckOutMinutes: number | null;
  extraTimeMinutes: number | null;
}

interface RawAttendanceRecord {
  checkIn?: Date | string | null;
  checkOut?: Date | string | null;
  shiftStartTime?: string | Date | null;
  shiftEndTime?: string | Date | null;
  legacyShiftStart?: string | Date | null;
  legacyShiftEnd?: string | Date | null;
  gracePeriodMinutes?: number | null;
}

export function enrichRecordWithMetrics<T extends RawAttendanceRecord>(
  record: T,
  defaultGraceMinutes: number = 15,
  timeZone?: string
): T & AttendanceRecordWithMetrics {
  const shiftContext = resolveStaffShiftContextSync(record, defaultGraceMinutes);
  const metrics = computeAttendanceMetrics(
    record.checkIn,
    record.checkOut,
    shiftContext,
    shiftContext.gracePeriodMinutes,
    timeZone
  );

  return {
    ...record,
    ...metrics,
  };
}

export function enrichRecordsWithMetrics<T extends RawAttendanceRecord>(
  records: T[],
  defaultGraceMinutes: number = 15,
  timeZone?: string
): Array<T & AttendanceRecordWithMetrics> {
  return records.map((record) => enrichRecordWithMetrics(record, defaultGraceMinutes, timeZone));
}

export function computeMetricsTotals(
  records: Array<{
    hoursWorked?: number | null;
    lateMinutes?: number | null;
    extraTimeMinutes?: number | null;
  }>
): AttendanceMetricsTotals {
  return sumAttendanceMetrics(records);
}

export function serializeAttendanceRecord<
  T extends {
    date?: Date | string | null;
    checkIn?: Date | string | null;
    checkOut?: Date | string | null;
  },
>(record: T): T {
  return {
    ...record,
    date: record.date instanceof Date ? record.date.toISOString() : record.date,
    checkIn: record.checkIn instanceof Date ? record.checkIn.toISOString() : record.checkIn,
    checkOut: record.checkOut instanceof Date ? record.checkOut.toISOString() : record.checkOut,
  };
}

export function toPublicReportRecord(record: RawAttendanceRecord & AttendanceRecordWithMetrics & {
  id?: number;
  staffId?: string;
  employeeNo?: string;
  fullName?: string;
  sectionName?: string | null;
  date?: Date | string | null;
  status?: string;
  manual?: boolean | null;
}) {
  const {
    shiftStartTime: _shiftStartTime,
    shiftEndTime: _shiftEndTime,
    legacyShiftStart: _legacyShiftStart,
    legacyShiftEnd: _legacyShiftEnd,
    gracePeriodMinutes: _gracePeriodMinutes,
    ...publicRecord
  } = record;

  return {
    ...publicRecord,
    date:
      publicRecord.date instanceof Date ? publicRecord.date.toISOString() : publicRecord.date,
    checkIn:
      publicRecord.checkIn instanceof Date
        ? publicRecord.checkIn.toISOString()
        : publicRecord.checkIn,
    checkOut:
      publicRecord.checkOut instanceof Date
        ? publicRecord.checkOut.toISOString()
        : publicRecord.checkOut,
  };
}

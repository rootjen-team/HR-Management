import { getSetting } from "@/lib/settings";
import { normalizeShiftTime } from "@/lib/time-utils";

export interface StaffShiftContext {
  shiftStartTime: string | null;
  shiftEndTime: string | null;
  gracePeriodMinutes: number;
}

interface StaffShiftRow {
  shiftStartTime?: string | Date | null;
  shiftEndTime?: string | Date | null;
  legacyShiftStart?: string | Date | null;
  legacyShiftEnd?: string | Date | null;
  gracePeriodMinutes?: number | null;
  lateThresholdMinutes?: number | null;
}

export async function resolveStaffShiftContext(
  row: StaffShiftRow,
  tenantId?: string | null
): Promise<StaffShiftContext> {
  const defaultGrace =
    parseInt(await getSetting("grace_minutes", "15", tenantId), 10) || 15;

  return {
    shiftStartTime:
      normalizeShiftTime(row.shiftStartTime) || normalizeShiftTime(row.legacyShiftStart),
    shiftEndTime:
      normalizeShiftTime(row.shiftEndTime) || normalizeShiftTime(row.legacyShiftEnd),
    gracePeriodMinutes: row.gracePeriodMinutes ?? defaultGrace,
  };
}

export function resolveStaffShiftContextSync(
  row: StaffShiftRow,
  defaultGraceMinutes: number = 15
): StaffShiftContext {
  return {
    shiftStartTime:
      normalizeShiftTime(row.shiftStartTime) || normalizeShiftTime(row.legacyShiftStart),
    shiftEndTime:
      normalizeShiftTime(row.shiftEndTime) || normalizeShiftTime(row.legacyShiftEnd),
    gracePeriodMinutes: row.gracePeriodMinutes ?? defaultGraceMinutes,
  };
}

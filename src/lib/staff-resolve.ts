import { eq, or, and } from "drizzle-orm";
import { db } from "@/db";
import { staff } from "@/db/schema";
import { withTenant } from "@/lib/with-tenant";

export interface ResolvedStaff {
  id: string;
  fullName: string;
  employeeNo: string;
  status: "active" | "inactive";
  tenantId: string;
}

export async function resolveStaffByIdentifier(
  identifier: string,
  tenantId: string
): Promise<ResolvedStaff | null> {
  const trimmed = identifier.trim();
  if (!trimmed) return null;

  const result = await db
    .select({
      id: staff.id,
      fullName: staff.fullName,
      employeeNo: staff.employeeNo,
      status: staff.status,
      tenantId: staff.tenantId,
    })
    .from(staff)
    .where(
      withTenant(
        tenantId,
        staff.tenantId,
        or(eq(staff.id, trimmed), eq(staff.employeeNo, trimmed))
      )
    )
    .limit(1);

  return result[0] ?? null;
}

export const INACTIVE_STAFF_ATTENDANCE_MESSAGE =
  "This staff member is inactive and cannot check in or check out.";

import type { ZodError } from "zod";

export function getFirstValidationError(error: ZodError): string {
  return error.issues[0]?.message ?? "Validation failed";
}

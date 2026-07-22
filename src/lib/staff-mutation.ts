import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { staff } from "@/db/schema";
import { withTenant } from "@/lib/with-tenant";

export type StaffContactField = "mobile" | "nic";

export async function findStaffContactConflicts(
  tenantId: string,
  mobile: string,
  nic: string,
  excludeId?: string
): Promise<StaffContactField[]> {
  const mobileWhere = excludeId
    ? withTenant(tenantId, staff.tenantId, ne(staff.id, excludeId), eq(staff.mobile, mobile))
    : withTenant(tenantId, staff.tenantId, eq(staff.mobile, mobile));
  const nicWhere = excludeId
    ? withTenant(tenantId, staff.tenantId, ne(staff.id, excludeId), eq(staff.nic, nic))
    : withTenant(tenantId, staff.tenantId, eq(staff.nic, nic));

  const [mobileConflict, nicConflict] = await Promise.all([
    db.select({ id: staff.id }).from(staff).where(mobileWhere).limit(1),
    db.select({ id: staff.id }).from(staff).where(nicWhere).limit(1),
  ]);

  const conflicts: StaffContactField[] = [];
  if (mobileConflict.length > 0) conflicts.push("mobile");
  if (nicConflict.length > 0) conflicts.push("nic");
  return conflicts;
}

export function buildStaffContactFieldErrors(
  fields: StaffContactField[]
): Partial<Record<StaffContactField, string>> {
  return Object.fromEntries(
    fields.map((field) => [field, getStaffContactConflictMessage(field)])
  );
}

export function getStaffContactConflictMessage(field: "mobile" | "nic"): string {
  return field === "mobile"
    ? "This mobile number is already registered to another staff member."
    : "This NIC is already registered to another staff member.";
}

export function getStaffMutationError(error: unknown, fallback: string): string {
  const err = error as { code?: string; sqlMessage?: string };
  if (err.code === "ER_DUP_ENTRY") {
    if (err.sqlMessage?.includes("mobile")) {
      return getStaffContactConflictMessage("mobile");
    }
    if (err.sqlMessage?.includes("nic")) {
      return getStaffContactConflictMessage("nic");
    }
    return "A staff member with this mobile number or NIC already exists.";
  }
  if (err.code === "ETIMEDOUT" || err.code === "ECONNREFUSED" || err.code === "ENOTFOUND") {
    return "Database connection failed. Please try again in a moment.";
  }
  if (err.code === "ER_BAD_FIELD_ERROR") {
    return "Database schema is out of date. Run the multi-tenant migration on the database.";
  }
  if (process.env.NODE_ENV === "development" && err.sqlMessage) {
    return err.sqlMessage;
  }
  return fallback;
}

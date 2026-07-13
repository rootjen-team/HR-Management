import { and, eq, ne, or } from "drizzle-orm";
import { db } from "@/db";
import { staff } from "@/db/schema";

export async function findStaffContactConflict(
  mobile: string,
  nic: string,
  excludeId?: string
): Promise<{ field: "mobile" | "nic" } | null> {
  const conflict = await db
    .select({ mobile: staff.mobile, nic: staff.nic })
    .from(staff)
    .where(
      excludeId
        ? and(ne(staff.id, excludeId), or(eq(staff.mobile, mobile), eq(staff.nic, nic)))
        : or(eq(staff.mobile, mobile), eq(staff.nic, nic))
    )
    .limit(1);

  if (conflict.length === 0) return null;

  const row = conflict[0];
  if (row.mobile === mobile) return { field: "mobile" };
  return { field: "nic" };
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
    return "Database schema is out of date. Run the staff migration on the database.";
  }
  if (process.env.NODE_ENV === "development" && err.sqlMessage) {
    return err.sqlMessage;
  }
  return fallback;
}

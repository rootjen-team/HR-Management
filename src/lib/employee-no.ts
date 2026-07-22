import { db } from "@/db";
import { staff, tenants } from "@/db/schema";
import { like, desc, eq, and } from "drizzle-orm";
import { withTenant } from "@/lib/with-tenant";

export async function generateEmployeeNo(tenantId: string): Promise<string> {
  const tenantRows = await db
    .select({ prefix: tenants.employeeNoPrefix })
    .from(tenants)
    .where(eq(tenants.id, tenantId))
    .limit(1);

  const prefix = (tenantRows[0]?.prefix || "EMP").toUpperCase();

  const result = await db
    .select({ employeeNo: staff.employeeNo })
    .from(staff)
    .where(withTenant(tenantId, staff.tenantId, like(staff.employeeNo, `${prefix}%`)))
    .orderBy(desc(staff.employeeNo))
    .limit(1);

  if (result.length === 0) return `${prefix}001`;

  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = result[0].employeeNo.match(new RegExp(`${escaped}(\\d+)`));
  const nextNum = match ? parseInt(match[1], 10) + 1 : 1;
  return `${prefix}${String(nextNum).padStart(3, "0")}`;
}

export function buildFullName(firstName: string, lastName: string): string {
  return `${firstName.trim()} ${lastName.trim()}`.trim();
}

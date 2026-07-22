import { and, eq, SQL } from "drizzle-orm";
import type { AnyMySqlColumn } from "drizzle-orm/mysql-core";

/**
 * Central tenant-scoping helper. Prefer this over ad-hoc
 * `.where(eq(table.tenantId, id))` so every query is consistently filtered.
 */
export function withTenant(
  tenantId: string,
  tenantColumn: AnyMySqlColumn,
  ...conditions: (SQL | undefined)[]
): SQL {
  return and(eq(tenantColumn, tenantId), ...conditions)!;
}

export function requireTenantId(tenantId: string | null | undefined): string {
  if (!tenantId) {
    throw new Error("Tenant context is required for this operation");
  }
  return tenantId;
}

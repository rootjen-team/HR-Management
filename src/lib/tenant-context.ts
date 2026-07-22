import type { JWTPayload } from "@/lib/jwt";
import { isSuperAdmin } from "@/lib/api-utils";
import { getTenantBySlug, getTenantById, type TenantRecord } from "@/lib/tenant";

export class TenantAccessError extends Error {
  status: number;
  constructor(message: string, status = 403) {
    super(message);
    this.status = status;
  }
}

/**
 * Resolve the tenant for an API request from the authenticated user.
 * Tenant users are locked to their JWT tenant; Super Admin may pass ?tenantId= or use a slug.
 */
export async function resolveRequestTenant(
  user: JWTPayload,
  options?: { tenantSlug?: string | null; tenantId?: string | null }
): Promise<TenantRecord> {
  if (!isSuperAdmin(user)) {
    if (!user.tenantId) {
      throw new TenantAccessError("No tenant associated with this account", 403);
    }
    if (options?.tenantSlug && user.tenantSlug && options.tenantSlug !== user.tenantSlug) {
      throw new TenantAccessError("Cross-tenant access denied", 403);
    }
    if (options?.tenantId && options.tenantId !== user.tenantId) {
      throw new TenantAccessError("Cross-tenant access denied", 403);
    }
    const tenant = await getTenantById(user.tenantId);
    if (!tenant) throw new TenantAccessError("Tenant not found", 404);
    if (tenant.status === "suspended") {
      throw new TenantAccessError("Tenant is suspended", 403);
    }
    return tenant;
  }

  // Super Admin: explicit tenant required for tenant-scoped APIs
  if (options?.tenantSlug) {
    const tenant = await getTenantBySlug(options.tenantSlug);
    if (!tenant) throw new TenantAccessError("Tenant not found", 404);
    return tenant;
  }
  if (options?.tenantId) {
    const tenant = await getTenantById(options.tenantId);
    if (!tenant) throw new TenantAccessError("Tenant not found", 404);
    return tenant;
  }
  if (user.tenantId) {
    const tenant = await getTenantById(user.tenantId);
    if (tenant) return tenant;
  }

  throw new TenantAccessError("tenantId or tenantSlug is required", 400);
}

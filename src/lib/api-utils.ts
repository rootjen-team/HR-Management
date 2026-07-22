import { NextRequest } from "next/server";
import { verifyToken } from "./jwt";
import type { JWTPayload } from "./jwt";
import { hasPermission, ROLES } from "./permissions";
import { getPermissionsByRoleId } from "./permission-service";

export async function getAuthFromRequest(
  request: NextRequest
): Promise<JWTPayload | null> {
  const token = request.cookies.get("auth_token")?.value;
  if (!token) return null;
  return verifyToken(token);
}

export function requireAuth(user: JWTPayload | null): user is JWTPayload {
  return user !== null;
}

export function isSuperAdmin(user: JWTPayload): boolean {
  return user.role === ROLES.SUPER_ADMIN;
}

/**
 * Resolve live permissions from DB by roleId (immediate updates).
 * Falls back to JWT snapshot / empty.
 */
export async function resolveLivePermissions(user: JWTPayload): Promise<string[]> {
  if (isSuperAdmin(user)) {
    const { ALL_PERMISSION_KEYS } = await import("./permissions");
    return [...ALL_PERMISSION_KEYS];
  }
  if (user.roleId) {
    try {
      return await getPermissionsByRoleId(user.roleId, user.role);
    } catch {
      return user.permissions ?? [];
    }
  }
  return user.permissions ?? [];
}

export function requirePermissionSync(
  user: JWTPayload,
  permission: string,
  livePermissions?: string[]
): boolean {
  return hasPermission(permission, livePermissions ?? user.permissions, isSuperAdmin(user));
}

export async function requirePermission(
  user: JWTPayload,
  permission: string
): Promise<boolean> {
  const perms = await resolveLivePermissions(user);
  return hasPermission(permission, perms, isSuperAdmin(user));
}

export async function requireAnyPermission(
  user: JWTPayload,
  permissions: string[]
): Promise<boolean> {
  const perms = await resolveLivePermissions(user);
  return permissions.some((p) => hasPermission(p, perms, isSuperAdmin(user)));
}

/** Ensure the authenticated user may access the given tenant. */
export function requireTenantAccess(
  user: JWTPayload,
  tenantId: string
): boolean {
  if (isSuperAdmin(user)) return true;
  return user.tenantId === tenantId;
}

export async function resolveUserIdForDb(
  userId: string | null | undefined,
  email?: string | null
): Promise<string | undefined> {
  if (!userId && !email) return undefined;

  try {
    const { resolveDbUser } = await import("@/lib/auth");
    const user = await resolveDbUser(userId ?? undefined, email ?? undefined);
    return user?.id;
  } catch {
    return undefined;
  }
}

export async function createAuditLog(
  userId: string | null,
  action: string,
  entity?: string,
  entityId?: string,
  details?: string,
  ipAddress?: string,
  options?: {
    tenantId?: string | null;
    before?: unknown;
    after?: unknown;
  }
) {
  const { db } = await import("@/db");
  const { auditLogs } = await import("@/db/schema");

  const entry = {
    action,
    entity,
    entityId,
    details,
    ipAddress,
    tenantId: options?.tenantId ?? undefined,
    beforeJson: options?.before != null ? JSON.stringify(options.before) : undefined,
    afterJson: options?.after != null ? JSON.stringify(options.after) : undefined,
  };

  try {
    await db.insert(auditLogs).values({
      ...entry,
      userId: userId ?? undefined,
    });
  } catch (error) {
    const err = error as { code?: string };
    if (err.code === "ER_NO_REFERENCED_ROW_2" && userId) {
      try {
        await db.insert(auditLogs).values(entry);
        console.warn("Audit log stored without user_id (stale session):", userId);
        return;
      } catch (retryError) {
        console.error("Audit log retry failed:", retryError);
        return;
      }
    }
    console.error("Audit log failed:", error);
  }
}

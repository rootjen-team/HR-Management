import { NextRequest } from "next/server";
import { verifyToken } from "./jwt";
import type { JWTPayload } from "./jwt";
import { hasPermission, DEFAULT_ROLE_PERMISSIONS, type RoleName } from "./permissions";

function getEffectivePermissions(user: JWTPayload): string[] | undefined {
  return user.permissions?.length
    ? user.permissions
    : DEFAULT_ROLE_PERMISSIONS[user.role as RoleName];
}

export async function getAuthFromRequest(
  request: NextRequest
): Promise<JWTPayload | null> {
  const token = request.cookies.get("auth_token")?.value;
  if (!token) return null;
  return verifyToken(token);
}

export function requireAuth(
  user: JWTPayload | null
): user is JWTPayload {
  return user !== null;
}

export function requirePermission(
  user: JWTPayload,
  permission: string
): boolean {
  return hasPermission(user.role as RoleName, permission, getEffectivePermissions(user));
}

export function requireAnyPermission(
  user: JWTPayload,
  permissions: string[]
): boolean {
  const effective = getEffectivePermissions(user);
  return permissions.some((p) => hasPermission(user.role as RoleName, p, effective));
}

export async function resolveUserIdForDb(
  userId: string | null | undefined
): Promise<string | undefined> {
  if (!userId) return undefined;

  try {
    const { db } = await import("@/db");
    const { users } = await import("@/db/schema");
    const { eq } = await import("drizzle-orm");

    const result = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    return result[0]?.id;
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
  ipAddress?: string
) {
  const { db } = await import("@/db");
  const { auditLogs } = await import("@/db/schema");

  const entry = { action, entity, entityId, details, ipAddress };

  try {
    await db.insert(auditLogs).values({
      ...entry,
      userId: userId ?? undefined,
    });
  } catch (error) {
    const err = error as { code?: string };
    // Stale auth cookie after DB reset/reseed — don't fail the main request.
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

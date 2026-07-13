import { NextRequest } from "next/server";
import { verifyToken } from "./jwt";
import type { JWTPayload } from "./jwt";
import { hasPermission, type RoleName } from "./permissions";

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
  return hasPermission(user.role as RoleName, permission);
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

  await db.insert(auditLogs).values({
    userId: userId ?? undefined,
    action,
    entity,
    entityId,
    details,
    ipAddress,
  });
}

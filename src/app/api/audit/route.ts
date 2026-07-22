import { NextRequest, NextResponse } from "next/server";
import { eq, desc, and } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, users } from "@/db/schema";
import {
  getAuthFromRequest,
  requireAuth,
  requirePermission,
  isSuperAdmin,
} from "@/lib/api-utils";
import { withTenant } from "@/lib/with-tenant";
import { loadTenantForRequest } from "@/lib/api-tenant";

export async function GET(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !(await requirePermission(user, "audit:view"))) {
    // Super Admin platform audit uses separate endpoint; tenant admins need audit:view
    if (!requireAuth(user) || !isSuperAdmin(user)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const { searchParams } = new URL(request.url);
  const limit = parseInt(searchParams.get("limit") || "50");
  const filterTenantId = searchParams.get("tenantId");

  // Super Admin cross-tenant view
  if (isSuperAdmin(user!) && (searchParams.get("scope") === "platform" || filterTenantId)) {
    const conditions = [];
    if (filterTenantId) conditions.push(eq(auditLogs.tenantId, filterTenantId));

    const logs = await db
      .select({
        id: auditLogs.id,
        tenantId: auditLogs.tenantId,
        userId: auditLogs.userId,
        userName: users.fullName,
        action: auditLogs.action,
        entity: auditLogs.entity,
        entityId: auditLogs.entityId,
        details: auditLogs.details,
        beforeJson: auditLogs.beforeJson,
        afterJson: auditLogs.afterJson,
        ipAddress: auditLogs.ipAddress,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.userId, users.id))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit);

    return NextResponse.json(logs);
  }

  const tenantResult = await loadTenantForRequest(request, user!);
  if ("error" in tenantResult) return tenantResult.error;
  const { tenant } = tenantResult;

  if (!(await requirePermission(user!, "audit:view")) && !isSuperAdmin(user!)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const logs = await db
    .select({
      id: auditLogs.id,
      tenantId: auditLogs.tenantId,
      userId: auditLogs.userId,
      userName: users.fullName,
      action: auditLogs.action,
      entity: auditLogs.entity,
      entityId: auditLogs.entityId,
      details: auditLogs.details,
      beforeJson: auditLogs.beforeJson,
      afterJson: auditLogs.afterJson,
      ipAddress: auditLogs.ipAddress,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.userId, users.id))
    .where(withTenant(tenant.id, auditLogs.tenantId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);

  return NextResponse.json(logs);
}

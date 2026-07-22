import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { shifts } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requireAnyPermission } from "@/lib/api-utils";
import { withTenant } from "@/lib/with-tenant";
import { loadTenantForRequest } from "@/lib/api-tenant";

export async function GET(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (
    !requireAuth(user) ||
    !(await requireAnyPermission(user, ["staff:view", "staff:create", "staff:edit"]))
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenantResult = await loadTenantForRequest(request, user);
  if ("error" in tenantResult) return tenantResult.error;
  const { tenant } = tenantResult;

  const shiftsList = await db
    .select()
    .from(shifts)
    .where(withTenant(tenant.id, shifts.tenantId))
    .orderBy(shifts.name);
  return NextResponse.json(shiftsList);
}

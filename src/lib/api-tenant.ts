import { NextRequest, NextResponse } from "next/server";
import type { JWTPayload } from "@/lib/jwt";
import { resolveRequestTenant, TenantAccessError } from "@/lib/tenant-context";
import type { TenantRecord } from "@/lib/tenant";

export async function loadTenantForRequest(
  request: NextRequest,
  user: JWTPayload
): Promise<{ tenant: TenantRecord } | { error: NextResponse }> {
  try {
    const url = new URL(request.url);
    const tenant = await resolveRequestTenant(user, {
      tenantId: url.searchParams.get("tenantId"),
      tenantSlug: url.searchParams.get("tenantSlug"),
    });
    return { tenant };
  } catch (e) {
    if (e instanceof TenantAccessError) {
      return { error: NextResponse.json({ error: e.message }, { status: e.status }) };
    }
    throw e;
  }
}

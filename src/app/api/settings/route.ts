import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import {
  getAuthFromRequest,
  requireAuth,
  isSuperAdmin,
  createAuditLog,
} from "@/lib/api-utils";
import { settingsSchema } from "@/lib/validations";
import {
  clearSettingsCache,
  getSetting,
  OPERATIONAL_SETTING_KEYS,
  OPERATIONAL_SETTING_FALLBACKS,
} from "@/lib/settings";
import { clearTimezoneCache } from "@/lib/app-timezone";
import { loadTenantForRequest } from "@/lib/api-tenant";
import { withTenant } from "@/lib/with-tenant";

export async function GET(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenantResult = await loadTenantForRequest(request, user);
  if ("error" in tenantResult) return tenantResult.error;
  const { tenant } = tenantResult;

  const settingsMap: Record<string, string> = {};
  for (const key of OPERATIONAL_SETTING_KEYS) {
    settingsMap[key] = await getSetting(key, OPERATIONAL_SETTING_FALLBACKS[key], tenant.id);
  }

  return NextResponse.json(settingsMap);
}

export async function PUT(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenantResult = await loadTenantForRequest(request, user);
  if ("error" in tenantResult) return tenantResult.error;
  const { tenant } = tenantResult;

  const body = await request.json();
  const parsed = settingsSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  for (const [key, value] of Object.entries(parsed.data)) {
    const existing = await db
      .select()
      .from(systemSettings)
      .where(withTenant(tenant.id, systemSettings.tenantId, eq(systemSettings.key, key)))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(systemSettings)
        .set({ value: String(value) })
        .where(withTenant(tenant.id, systemSettings.tenantId, eq(systemSettings.key, key)));
    } else {
      await db.insert(systemSettings).values({
        tenantId: tenant.id,
        key,
        value: String(value),
        updatedAt: new Date(),
      });
    }
  }

  clearSettingsCache(tenant.id);
  clearTimezoneCache(tenant.id);

  await createAuditLog(
    user.userId,
    "update_settings",
    "system_settings",
    undefined,
    JSON.stringify(parsed.data),
    undefined,
    { tenantId: tenant.id, after: parsed.data }
  );

  return NextResponse.json({ success: true });
}

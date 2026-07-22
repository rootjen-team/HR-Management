import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  tenants,
  roles,
  staff,
  attendance,
  systemSettings,
  systemSettingsDefaults,
} from "@/db/schema";
import {
  getAuthFromRequest,
  requireAuth,
  isSuperAdmin,
  createAuditLog,
} from "@/lib/api-utils";
import { isValidSlug, normalizeSlug, invalidateTenantCache } from "@/lib/tenant";
import { DEFAULT_ROLE_PERMISSIONS, ROLES } from "@/lib/permissions";
import {
  ensurePermissionCatalog,
  updateRolePermissionsById,
} from "@/lib/permission-service";
import { getTodayDate, parseDateString } from "@/lib/utils";
import {
  OPERATIONAL_SETTING_KEYS,
  OPERATIONAL_SETTING_FALLBACKS,
} from "@/lib/settings";

const tenantSchema = z.object({
  name: z.string().min(1),
  brandName: z.string().min(1),
  slug: z.string().min(2).max(50),
  mobile: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  themePrimary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  themeSecondary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  status: z.enum(["active", "suspended", "trial"]).default("active"),
  employeeNoPrefix: z.string().min(2).max(20).default("EMP"),
});

export async function GET(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const today = getTodayDate();

  const rows = await db
    .select({
      id: tenants.id,
      name: tenants.name,
      brandName: tenants.brandName,
      slug: tenants.slug,
      mobile: tenants.mobile,
      address: tenants.address,
      themePrimary: tenants.themePrimary,
      themeSecondary: tenants.themeSecondary,
      status: tenants.status,
      employeeNoPrefix: tenants.employeeNoPrefix,
      createdAt: tenants.createdAt,
      staffCount: sql<number>`(
        SELECT COUNT(*) FROM staff s
        WHERE s.tenant_id = ${tenants.id} AND s.status = 'active'
      )`,
      checkInsToday: sql<number>`(
        SELECT COUNT(*) FROM attendance a
        WHERE a.tenant_id = ${tenants.id}
          AND a.date = ${parseDateString(today)}
          AND a.check_in IS NOT NULL
      )`,
      lastActivity: sql<string | null>`(
        SELECT MAX(al.created_at) FROM attendance_logs al
        WHERE al.tenant_id = ${tenants.id}
      )`,
    })
    .from(tenants)
    .orderBy(desc(tenants.createdAt));

  return NextResponse.json(rows);
}

export async function POST(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = tenantSchema.safeParse({
    ...body,
    slug: normalizeSlug(body.slug || body.brandName || body.name || ""),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (!isValidSlug(parsed.data.slug)) {
    return NextResponse.json(
      { error: "Slug must be lowercase, URL-safe, and 2–50 characters" },
      { status: 400 }
    );
  }

  const existing = await db
    .select()
    .from(tenants)
    .where(eq(tenants.slug, parsed.data.slug))
    .limit(1);
  if (existing.length > 0) {
    return NextResponse.json({ error: "Slug already in use" }, { status: 409 });
  }

  const tenantId = uuidv4();
  await db.insert(tenants).values({
    id: tenantId,
    ...parsed.data,
  });

  await ensurePermissionCatalog();

  // Seed Admin + Manager system roles for the tenant
  for (const roleName of [ROLES.ADMIN, ROLES.MANAGER] as const) {
    const result = await db.insert(roles).values({
      tenantId,
      name: roleName,
      description:
        roleName === ROLES.ADMIN
          ? "Administrator with staff and attendance management"
          : "Manager with QR scan and today's attendance view",
      isSystemRole: true,
      jwtExpiryDays: roleName === ROLES.ADMIN ? 30 : 7,
      createdBy: user.userId,
    });
    const roleId = Number(result[0].insertId);
    await updateRolePermissionsById(roleId, DEFAULT_ROLE_PERMISSIONS[roleName]);
  }

  // Snapshot operational platform defaults into tenant settings so every
  // tenant starts with a complete, independently editable copy.
  const defaults = await db.select().from(systemSettingsDefaults);
  const defaultsMap = new Map(defaults.map((d) => [d.key, d.value]));
  await db.insert(systemSettings).values(
    OPERATIONAL_SETTING_KEYS.map((key) => ({
      tenantId,
      key,
      value: defaultsMap.get(key) || OPERATIONAL_SETTING_FALLBACKS[key],
      updatedAt: new Date(),
    }))
  );

  invalidateTenantCache();

  await createAuditLog(
    user.userId,
    "create_tenant",
    "tenant",
    tenantId,
    `Created tenant ${parsed.data.brandName} (${parsed.data.slug})`,
    undefined,
    { tenantId, after: parsed.data }
  );

  return NextResponse.json({ id: tenantId, slug: parsed.data.slug }, { status: 201 });
}

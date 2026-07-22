import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, and, isNull } from "drizzle-orm";
import { db } from "@/db";
import { roles } from "@/db/schema";
import {
  getAuthFromRequest,
  requireAuth,
  isSuperAdmin,
  createAuditLog,
} from "@/lib/api-utils";
import {
  getPermissionsByRoleId,
  updateRolePermissionsById,
  cloneRole,
  ensurePermissionCatalog,
} from "@/lib/permission-service";
import { ALL_PERMISSION_KEYS, ROLES } from "@/lib/permissions";

const createSchema = z.object({
  name: z.string().min(1).max(50),
  description: z.string().optional(),
  tenantId: z.string().uuid().nullable().optional(),
  permissions: z.array(z.string()).default([]),
  jwtExpiryDays: z.coerce.number().int().min(1).max(365).default(30),
});

export async function GET(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensurePermissionCatalog();

  const url = new URL(request.url);
  const tenantId = url.searchParams.get("tenantId");

  const rows = tenantId
    ? await db.select().from(roles).where(eq(roles.tenantId, tenantId))
    : await db.select().from(roles);

  const result = [];
  for (const role of rows) {
    result.push({
      ...role,
      permissions: await getPermissionsByRoleId(role.id, role.name),
    });
  }

  return NextResponse.json(result);
}

export async function POST(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (parsed.data.name === ROLES.SUPER_ADMIN) {
    return NextResponse.json({ error: "Cannot create another Super Admin role" }, { status: 400 });
  }

  const tenantId = parsed.data.tenantId ?? null;
  const existing = tenantId
    ? await db
        .select()
        .from(roles)
        .where(and(eq(roles.tenantId, tenantId), eq(roles.name, parsed.data.name)))
        .limit(1)
    : await db
        .select()
        .from(roles)
        .where(and(isNull(roles.tenantId), eq(roles.name, parsed.data.name)))
        .limit(1);

  if (existing.length > 0) {
    return NextResponse.json({ error: "Role name already exists for this scope" }, { status: 409 });
  }

  const insertResult = await db.insert(roles).values({
    tenantId,
    name: parsed.data.name,
    description: parsed.data.description,
    isSystemRole: false,
    jwtExpiryDays: parsed.data.jwtExpiryDays,
    createdBy: user.userId,
  });

  const roleId = Number(insertResult[0].insertId);
  const valid = parsed.data.permissions.filter((p) => ALL_PERMISSION_KEYS.includes(p));
  await updateRolePermissionsById(roleId, valid);

  await createAuditLog(
    user.userId,
    "create_role",
    "role",
    String(roleId),
    `Created role ${parsed.data.name}`,
    undefined,
    { tenantId, after: { ...parsed.data, permissions: valid } }
  );

  return NextResponse.json({ id: roleId }, { status: 201 });
}

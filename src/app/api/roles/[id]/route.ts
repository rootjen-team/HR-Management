import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, count, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { roles, users } from "@/db/schema";
import {
  getAuthFromRequest,
  requireAuth,
  isSuperAdmin,
  createAuditLog,
} from "@/lib/api-utils";
import {
  updateRolePermissionsById,
  cloneRole,
  getRoleById,
  getPermissionsByRoleId,
} from "@/lib/permission-service";
import { ALL_PERMISSION_KEYS, ROLES } from "@/lib/permissions";

const updateSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  description: z.string().optional().nullable(),
  permissions: z.array(z.string()).optional(),
  jwtExpiryDays: z.coerce.number().int().min(1).max(365).optional(),
});

const cloneSchema = z.object({
  action: z.literal("clone"),
  name: z.string().min(1).max(50),
  tenantId: z.string().uuid().nullable().optional(),
});

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthFromRequest(_request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const role = await getRoleById(parseInt(id, 10));
  if (!role) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const permissions = await getPermissionsByRoleId(role.id, role.name);
  return NextResponse.json({ ...role, permissions });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const roleId = parseInt(id, 10);
  const role = await getRoleById(roleId);
  if (!role) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (role.name === ROLES.SUPER_ADMIN || (role.isSystemRole && role.name === ROLES.SUPER_ADMIN)) {
    return NextResponse.json({ error: "Cannot modify Super Admin role" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (
    parsed.data.name ||
    parsed.data.description !== undefined ||
    parsed.data.jwtExpiryDays !== undefined
  ) {
    const nextName = parsed.data.name?.trim();
    if (parsed.data.name !== undefined && !nextName) {
      return NextResponse.json({ error: "Role name cannot be empty" }, { status: 400 });
    }

    if (nextName && nextName !== role.name) {
      const duplicate = role.tenantId
        ? await db
            .select({ id: roles.id })
            .from(roles)
            .where(and(eq(roles.tenantId, role.tenantId), eq(roles.name, nextName)))
            .limit(1)
        : await db
            .select({ id: roles.id })
            .from(roles)
            .where(and(isNull(roles.tenantId), eq(roles.name, nextName)))
            .limit(1);

      if (duplicate.length > 0 && duplicate[0].id !== roleId) {
        return NextResponse.json(
          { error: "Role name already exists for this scope" },
          { status: 409 }
        );
      }
    }

    await db
      .update(roles)
      .set({
        ...(nextName ? { name: nextName } : {}),
        ...(parsed.data.description !== undefined
          ? { description: parsed.data.description }
          : {}),
        ...(parsed.data.jwtExpiryDays !== undefined
          ? { jwtExpiryDays: parsed.data.jwtExpiryDays }
          : {}),
      })
      .where(eq(roles.id, roleId));
  }

  if (parsed.data.permissions) {
    const valid = parsed.data.permissions.filter((p) => ALL_PERMISSION_KEYS.includes(p));
    await updateRolePermissionsById(roleId, valid);
  }

  await createAuditLog(
    user.userId,
    "update_role",
    "role",
    String(roleId),
    `Updated role ${role.name}`,
    undefined,
    { tenantId: role.tenantId, after: parsed.data }
  );

  return NextResponse.json({ success: true });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const roleId = parseInt(id, 10);
  const role = await getRoleById(roleId);
  if (!role) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (role.isSystemRole || role.name === ROLES.SUPER_ADMIN) {
    return NextResponse.json(
      { error: "System roles cannot be deleted" },
      { status: 403 }
    );
  }

  const [assignment] = await db
    .select({ total: count() })
    .from(users)
    .where(eq(users.roleId, roleId));

  if (assignment.total > 0) {
    return NextResponse.json(
      {
        error: `This role is assigned to ${assignment.total} user${assignment.total === 1 ? "" : "s"}. Reassign those users before deleting it.`,
      },
      { status: 409 }
    );
  }

  await db.delete(roles).where(eq(roles.id, roleId));
  await createAuditLog(
    user.userId,
    "delete_role",
    "role",
    String(roleId),
    `Deleted role ${role.name}`,
    undefined,
    { tenantId: role.tenantId, before: role }
  );

  return NextResponse.json({ success: true });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  const parsed = cloneSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const source = await getRoleById(parseInt(id, 10));
  if (!source) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const newId = await cloneRole(
    source.id,
    parsed.data.name,
    parsed.data.tenantId !== undefined ? parsed.data.tenantId : source.tenantId,
    user.userId
  );

  await createAuditLog(
    user.userId,
    "clone_role",
    "role",
    String(newId),
    `Cloned role ${source.name} → ${parsed.data.name}`,
    undefined,
    { tenantId: source.tenantId }
  );

  return NextResponse.json({ id: newId }, { status: 201 });
}

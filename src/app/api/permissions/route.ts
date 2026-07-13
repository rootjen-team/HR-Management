import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthFromRequest, requireAuth, createAuditLog } from "@/lib/api-utils";
import { getSession } from "@/lib/auth";
import {
  getAllRolePermissions,
  updateRolePermissions,
  ensurePermissionKeysExist,
} from "@/lib/permission-service";
import {
  ALL_PERMISSION_KEYS,
  MANAGEABLE_ROLES,
  PERMISSION_GROUPS,
  ROLES,
  type RoleName,
} from "@/lib/permissions";

const updateSchema = z.object({
  role: z.enum(["admin", "manager"]),
  permissions: z.array(z.string()),
});

export async function GET() {
  const user = await getSession();

  if (!user || user.role !== ROLES.SUPER_ADMIN) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensurePermissionKeysExist();

  const rolePermissions = await getAllRolePermissions();

  return NextResponse.json({
    groups: PERMISSION_GROUPS,
    manageableRoles: MANAGEABLE_ROLES,
    allPermissionKeys: ALL_PERMISSION_KEYS,
    rolePermissions,
  });
}

export async function PUT(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || user.role !== ROLES.SUPER_ADMIN) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = updateSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { role, permissions } = parsed.data;
  const validPermissions = permissions.filter((p) => ALL_PERMISSION_KEYS.includes(p));

  await updateRolePermissions(role as RoleName, validPermissions);

  await createAuditLog(
    user.userId,
    "update_permissions",
    "role",
    role,
    `Updated permissions for ${role}: ${validPermissions.join(", ")}`
  );

  return NextResponse.json({
    success: true,
    role,
    permissions: validPermissions,
    message: "Permissions updated. Users with this role must log in again for changes to take effect.",
  });
}

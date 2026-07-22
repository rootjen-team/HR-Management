import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getAuthFromRequest,
  requireAuth,
  createAuditLog,
  isSuperAdmin,
} from "@/lib/api-utils";
import { getSession } from "@/lib/auth";
import {
  getAllManageableRolePermissions,
  updateRolePermissionsById,
  ensurePermissionKeysExist,
} from "@/lib/permission-service";
import {
  ALL_PERMISSION_KEYS,
  PERMISSION_GROUPS,
  ROLES,
} from "@/lib/permissions";
import { loadTenantForRequest } from "@/lib/api-tenant";

const updateSchema = z.object({
  roleId: z.number().int().positive().optional(),
  role: z.string().optional(),
  permissions: z.array(z.string()),
});

export async function GET(request: NextRequest) {
  const user = await getSession();

  if (!user || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensurePermissionKeysExist();

  const url = new URL(request.url);
  const tenantIdParam = url.searchParams.get("tenantId");

  let tenantId: string | null | undefined = tenantIdParam;
  if (!tenantIdParam) {
    try {
      const tenantResult = await loadTenantForRequest(request, user);
      if (!("error" in tenantResult)) {
        tenantId = tenantResult.tenant.id;
      }
    } catch {
      tenantId = undefined;
    }
  }

  const rolePermissions = await getAllManageableRolePermissions(tenantId ?? undefined);

  return NextResponse.json({
    groups: PERMISSION_GROUPS,
    allPermissionKeys: ALL_PERMISSION_KEYS,
    rolePermissions,
  });
}

export async function PUT(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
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

  const { permissions } = parsed.data;
  const validPermissions = permissions.filter((p) => ALL_PERMISSION_KEYS.includes(p));

  let roleId = parsed.data.roleId;
  if (!roleId && parsed.data.role) {
    const map = await getAllManageableRolePermissions();
    roleId = map[parsed.data.role]?.id;
  }

  if (!roleId) {
    return NextResponse.json({ error: "roleId is required" }, { status: 400 });
  }

  await updateRolePermissionsById(roleId, validPermissions);

  await createAuditLog(
    user.userId,
    "update_permissions",
    "role",
    String(roleId),
    `Updated permissions for role ${roleId}: ${validPermissions.join(", ")}`,
    undefined,
    { after: { permissions: validPermissions } }
  );

  return NextResponse.json({
    success: true,
    roleId,
    permissions: validPermissions,
    message: "Permissions updated and apply immediately.",
  });
}

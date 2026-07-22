import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { users, roles, passwordHistory } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requirePermission, createAuditLog } from "@/lib/api-utils";
import { createTenantUserSchema } from "@/lib/validations";
import { hashPassword } from "@/lib/auth";
import { withTenant } from "@/lib/with-tenant";
import { loadTenantForRequest } from "@/lib/api-tenant";

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthFromRequest(request);
    if (!requireAuth(user) || !(await requirePermission(user, "users:view"))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const tenantResult = await loadTenantForRequest(request, user);
    if ("error" in tenantResult) return tenantResult.error;
    const { tenant } = tenantResult;

    const result = await db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        roleName: roles.name,
        roleId: users.roleId,
        mustChangePassword: users.mustChangePassword,
        isActive: users.isActive,
        createdAt: users.createdAt,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(withTenant(tenant.id, users.tenantId))
      .orderBy(users.fullName);

    return NextResponse.json(result);
  } catch (error) {
    console.error("Users GET error:", error);
    return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !(await requirePermission(user, "users:create"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenantResult = await loadTenantForRequest(request, user);
  if ("error" in tenantResult) return tenantResult.error;
  const { tenant } = tenantResult;

  const body = await request.json();
  const parsed = createTenantUserSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const existing = await db.select().from(users).where(eq(users.email, parsed.data.email)).limit(1);
  if (existing.length > 0) {
    return NextResponse.json({ error: "Email already exists" }, { status: 400 });
  }

  const role = parsed.data.roleId
    ? await db
        .select()
        .from(roles)
        .where(and(eq(roles.id, parsed.data.roleId), eq(roles.tenantId, tenant.id)))
        .limit(1)
    : await db
        .select()
        .from(roles)
        .where(and(eq(roles.name, parsed.data.role!), eq(roles.tenantId, tenant.id)))
        .limit(1);

  if (role.length === 0) {
    return NextResponse.json({ error: "Invalid role for this tenant" }, { status: 400 });
  }
  if (role[0].name === "super_admin") {
    return NextResponse.json({ error: "Cannot create super admin via this endpoint" }, { status: 400 });
  }

  const userId = uuidv4();
  const passwordHash = await hashPassword(parsed.data.password);

  await db.insert(users).values({
    id: userId,
    tenantId: tenant.id,
    email: parsed.data.email,
    passwordHash,
    fullName: parsed.data.fullName,
    roleId: role[0].id,
    mustChangePassword: true,
    isActive: true,
  });

  await db.insert(passwordHistory).values({
    userId,
    tenantId: tenant.id,
    passwordHash,
  });

  await createAuditLog(
    user.userId,
    "create_user",
    "user",
    userId,
    `Created ${role[0].name}: ${parsed.data.email}`,
    undefined,
    { tenantId: tenant.id }
  );

  return NextResponse.json({ id: userId }, { status: 201 });
}

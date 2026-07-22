import { NextRequest, NextResponse } from "next/server";
import { authenticateUser, createSessionToken, setAuthCookie } from "@/lib/auth";
import { getPermissionsByRoleId } from "@/lib/permission-service";
import { loginSchema } from "@/lib/validations";
import { createAuditLog } from "@/lib/api-utils";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const user = await authenticateUser(parsed.data.email, parsed.data.password);

    if (!user) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    const permissions = await getPermissionsByRoleId(user.roleId, user.role);

    const { token, expiryDays } = await createSessionToken({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      roleId: user.roleId,
      tenantId: user.tenantId,
      tenantSlug: user.tenantSlug,
      mustChangePassword: user.mustChangePassword,
    });

    await setAuthCookie(token, expiryDays);

    await createAuditLog(
      user.id,
      "login",
      "user",
      user.id,
      `User ${user.email} logged in`,
      request.headers.get("x-forwarded-for") || undefined,
      { tenantId: user.tenantId }
    );

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        roleId: user.roleId,
        tenantId: user.tenantId,
        tenantSlug: user.tenantSlug,
        mustChangePassword: user.mustChangePassword,
        permissions,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { authenticateUser, createSessionToken, setAuthCookie } from "@/lib/auth";
import { getRolePermissions } from "@/lib/permission-service";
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

    const permissions = await getRolePermissions(user.role);

    const token = await createSessionToken({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
    });

    await setAuthCookie(token);

    await createAuditLog(
      user.id,
      "login",
      "user",
      user.id,
      `User ${user.email} logged in`,
      request.headers.get("x-forwarded-for") || undefined
    );

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
        permissions,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

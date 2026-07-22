import { NextRequest, NextResponse } from "next/server";
import {
  changePassword,
  clearAuthCookie,
  createSessionToken,
  getSession,
  setAuthCookie,
} from "@/lib/auth";
import { changePasswordSchema } from "@/lib/validations";
import { createAuditLog } from "@/lib/api-utils";

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await changePassword(
      session.userId,
      parsed.data.currentPassword,
      parsed.data.newPassword,
      session.email
    );

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    const userId = result.resolvedUserId ?? session.userId;

    const { token, expiryDays } = await createSessionToken({
      id: userId,
      email: session.email,
      fullName: session.fullName || session.email,
      role: session.role,
      roleId: session.roleId,
      tenantId: session.tenantId,
      tenantSlug: session.tenantSlug,
      mustChangePassword: false,
    });
    await setAuthCookie(token, expiryDays);

    await createAuditLog(
      userId,
      "password_change",
      "user",
      userId,
      "Password changed successfully",
      undefined,
      { tenantId: session.tenantId }
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Change password error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE() {
  await clearAuthCookie();
  return NextResponse.json({ success: true });
}

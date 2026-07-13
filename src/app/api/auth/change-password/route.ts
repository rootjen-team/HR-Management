import { NextRequest, NextResponse } from "next/server";
import { changePassword, clearAuthCookie, getSession } from "@/lib/auth";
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
      parsed.data.newPassword
    );

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    await createAuditLog(
      session.userId,
      "password_change",
      "user",
      session.userId,
      "Password changed successfully"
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

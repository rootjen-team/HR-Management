import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthFromRequest, requireAuth } from "@/lib/api-utils";
import { resolveDbUser } from "@/lib/auth";
import { verifyPassword } from "@/lib/jwt";
import { clearAuditLogs } from "@/db/maintenance";
import { ROLES } from "@/lib/permissions";

const CLEAR_LOGS_CONFIRMATION = "CLEAR LOGS";

const maintenanceSchema = z.object({
  password: z.string().min(1, "Password is required"),
  confirmation: z.string().min(1, "Confirmation is required"),
});

export async function POST(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || user.role !== ROLES.SUPER_ADMIN) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = maintenanceSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { password, confirmation } = parsed.data;

  if (confirmation !== CLEAR_LOGS_CONFIRMATION) {
    return NextResponse.json({ error: "Confirmation text does not match" }, { status: 400 });
  }

  const dbUser = await resolveDbUser(user.userId, user.email);
  if (!dbUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const valid = await verifyPassword(password, dbUser.passwordHash);
  if (!valid) {
    return NextResponse.json({ error: "Incorrect password" }, { status: 401 });
  }

  try {
    const result = await clearAuditLogs();
    return NextResponse.json({
      success: true,
      message: `Cleared ${result.cleared} audit log record(s).`,
      cleared: result.cleared,
    });
  } catch (error) {
    console.error("Clear audit logs error:", error);
    return NextResponse.json({ error: "Failed to clear audit logs" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthFromRequest, requireAuth, createAuditLog } from "@/lib/api-utils";
import { verifyPassword } from "@/lib/jwt";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { clearAllData, resetDatabase } from "@/db/maintenance";
import { ROLES } from "@/lib/permissions";

const maintenanceSchema = z.object({
  action: z.enum(["clear-data", "reset"]),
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

  const { action, password, confirmation } = parsed.data;

  const expectedConfirmation = action === "clear-data" ? "CLEAR DATA" : "RESET DATABASE";
  if (confirmation !== expectedConfirmation) {
    return NextResponse.json({ error: "Confirmation text does not match" }, { status: 400 });
  }

  const dbUser = await db.select().from(users).where(eq(users.id, user.userId)).limit(1);
  if (dbUser.length === 0) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const valid = await verifyPassword(password, dbUser[0].passwordHash);
  if (!valid) {
    return NextResponse.json({ error: "Incorrect password" }, { status: 401 });
  }

  try {
    if (action === "clear-data") {
      const result = await clearAllData();
      return NextResponse.json({
        success: true,
        message: "All data cleared. Run db:seed to restore defaults.",
        cleared: result.cleared,
      });
    }

    const result = await resetDatabase();
    return NextResponse.json({
      success: true,
      message: "Database reset. Run db:migrate then db:seed.",
      dropped: result.dropped,
    });
  } catch (error) {
    console.error("Database maintenance error:", error);
    return NextResponse.json({ error: "Maintenance operation failed" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getRolePermissions } from "@/lib/permission-service";
import type { RoleName } from "@/lib/permissions";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userData = await db
    .select({ fullName: users.fullName })
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  const permissions =
    session.permissions?.length
      ? session.permissions
      : await getRolePermissions(session.role as RoleName);

  return NextResponse.json({
    id: session.userId,
    email: session.email,
    role: session.role,
    fullName: userData[0]?.fullName || session.email,
    permissions,
  });
}

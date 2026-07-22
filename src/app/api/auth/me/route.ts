import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getPermissionsByRoleId } from "@/lib/permission-service";
import { ROLES } from "@/lib/permissions";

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

  const permissions = await getPermissionsByRoleId(session.roleId, session.role);

  return NextResponse.json({
    id: session.userId,
    email: session.email,
    role: session.role,
    roleId: session.roleId,
    tenantId: session.tenantId,
    tenantSlug: session.tenantSlug,
    isSuperAdmin: session.role === ROLES.SUPER_ADMIN,
    fullName: userData[0]?.fullName || session.email,
    permissions,
  });
}

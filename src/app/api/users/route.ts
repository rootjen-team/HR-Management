import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, roles, passwordHistory } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requirePermission, createAuditLog } from "@/lib/api-utils";
import { createUserSchema } from "@/lib/validations";
import { hashPassword } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthFromRequest(request);
    if (!requireAuth(user) || !requirePermission(user, "users:create_admin")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const result = await db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        roleName: roles.name,
        mustChangePassword: users.mustChangePassword,
        isActive: users.isActive,
        createdAt: users.createdAt,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .orderBy(users.fullName);

    return NextResponse.json(result);
  } catch (error) {
    console.error("Users GET error:", error);
    return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !requirePermission(user, "users:create_admin")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createUserSchema.safeParse(body);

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

  const role = await db.select().from(roles).where(eq(roles.name, parsed.data.role)).limit(1);
  if (role.length === 0) {
    return NextResponse.json({ error: "Invalid role" }, { status: 400 });
  }

  const userId = uuidv4();
  const passwordHash = await hashPassword(parsed.data.password);

  await db.insert(users).values({
    id: userId,
    email: parsed.data.email,
    passwordHash,
    fullName: parsed.data.fullName,
    roleId: role[0].id,
    mustChangePassword: true,
    isActive: true,
  });

  await db.insert(passwordHistory).values({
    userId,
    passwordHash,
  });

  await createAuditLog(user.userId, "create_user", "user", userId, `Created ${parsed.data.role}: ${parsed.data.email}`);

  return NextResponse.json({ id: userId }, { status: 201 });
}

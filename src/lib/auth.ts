import { cookies } from "next/headers";
import { db } from "@/db";
import { users, roles, passwordHistory } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import type { RoleName } from "./permissions";
import { getRolePermissions } from "./permission-service";
import {
  createToken,
  verifyToken,
  hashPassword,
  verifyPassword,
  type JWTPayload,
} from "./jwt";

export type { JWTPayload } from "./jwt";
export { createToken, verifyToken, hashPassword, verifyPassword };

export async function getSession(): Promise<JWTPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;
  if (!token) return null;
  return verifyToken(token);
}

export async function setAuthCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set("auth_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 8,
    path: "/",
  });
}

export async function createSessionToken(user: {
  id: string;
  email: string;
  fullName: string;
  role: RoleName;
  mustChangePassword: boolean;
}): Promise<string> {
  const permissions = await getRolePermissions(user.role);
  return createToken({
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
    permissions,
  });
}

export async function clearAuthCookie() {
  const cookieStore = await cookies();
  cookieStore.delete("auth_token");
}

export async function authenticateUser(email: string, password: string) {
  const result = await db
    .select({
      id: users.id,
      email: users.email,
      passwordHash: users.passwordHash,
      fullName: users.fullName,
      roleId: users.roleId,
      mustChangePassword: users.mustChangePassword,
      isActive: users.isActive,
      roleName: roles.name,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.email, email))
    .limit(1);

  if (result.length === 0) return null;

  const user = result[0];
  if (!user.isActive) return null;

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) return null;

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.roleName as RoleName,
    mustChangePassword: user.mustChangePassword,
  };
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (user.length === 0) return { success: false, error: "User not found" };

  const valid = await verifyPassword(currentPassword, user[0].passwordHash);
  if (!valid) return { success: false, error: "Current password is incorrect" };

  if (await verifyPassword(newPassword, user[0].passwordHash)) {
    return {
      success: false,
      error: "Cannot reuse your default or current password. Please choose a new password.",
    };
  }

  const history = await db
    .select()
    .from(passwordHistory)
    .where(eq(passwordHistory.userId, userId))
    .orderBy(desc(passwordHistory.createdAt))
    .limit(5);

  for (const entry of history) {
    if (await verifyPassword(newPassword, entry.passwordHash)) {
      return { success: false, error: "Cannot reuse a recent password" };
    }
  }

  const newHash = await hashPassword(newPassword);

  await db.insert(passwordHistory).values({
    userId,
    passwordHash: user[0].passwordHash,
  });

  await db
    .update(users)
    .set({ passwordHash: newHash, mustChangePassword: false })
    .where(eq(users.id, userId));

  return { success: true };
}

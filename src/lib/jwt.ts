import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_SECRET must be set in production");
    }
    return new TextEncoder().encode("fallback-secret-change-me");
  }
  return new TextEncoder().encode(secret);
}

export interface JWTPayload {
  userId: string;
  email: string;
  fullName?: string;
  /** Role name for display / Super Admin identity checks */
  role: string;
  roleId: number;
  /** Null for Super Admin */
  tenantId: string | null;
  /** Null for Super Admin */
  tenantSlug: string | null;
  mustChangePassword: boolean;
  /**
   * Snapshot at login. Prefer live DB resolution via roleId for authorization;
   * kept for middleware edge compatibility and backward compatibility.
   */
  permissions: string[];
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createToken(
  payload: JWTPayload,
  expiryDays: number = 30
): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${expiryDays}d`)
    .sign(getJwtSecret());
}

export async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    const data = payload as unknown as JWTPayload;
    return {
      userId: data.userId,
      email: data.email,
      fullName: data.fullName,
      role: data.role,
      roleId: data.roleId ?? 0,
      tenantId: data.tenantId ?? null,
      tenantSlug: data.tenantSlug ?? null,
      mustChangePassword: data.mustChangePassword,
      permissions: data.permissions ?? [],
    };
  } catch {
    return null;
  }
}

import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { roles, rolePermissions } from "@/db/schema";
import {
  ALL_PERMISSION_KEYS,
  DEFAULT_ROLE_PERMISSIONS,
  MANAGEABLE_ROLES,
  ROLES,
  type RoleName,
} from "./permissions";

type PermissionCache = Map<RoleName, string[]>;

let cache: PermissionCache | null = null;
let cacheLoadedAt = 0;
const CACHE_TTL_MS = 30_000;

function isCacheValid(): boolean {
  return cache !== null && Date.now() - cacheLoadedAt < CACHE_TTL_MS;
}

export function invalidatePermissionCache() {
  cache = null;
  cacheLoadedAt = 0;
}

export async function getRolePermissions(role: RoleName): Promise<string[]> {
  if (role === ROLES.SUPER_ADMIN) return [...ALL_PERMISSION_KEYS];

  if (isCacheValid() && cache?.has(role)) {
    return cache.get(role)!;
  }

  const roleRow = await db.select().from(roles).where(eq(roles.name, role)).limit(1);
  if (roleRow.length === 0) return DEFAULT_ROLE_PERMISSIONS[role] ?? [];

  const rows = await db
    .select({ permissionKey: rolePermissions.permissionKey })
    .from(rolePermissions)
    .where(eq(rolePermissions.roleId, roleRow[0].id));

  const permissions =
    rows.length > 0
      ? rows.map((r) => r.permissionKey)
      : DEFAULT_ROLE_PERMISSIONS[role] ?? [];

  if (!cache) cache = new Map();
  cache.set(role, permissions);
  cacheLoadedAt = Date.now();

  return permissions;
}

export async function getAllRolePermissions(): Promise<Record<RoleName, string[]>> {
  const result: Record<string, string[]> = {
    [ROLES.SUPER_ADMIN]: [...ALL_PERMISSION_KEYS],
    [ROLES.ADMIN]: [],
    [ROLES.MANAGER]: [],
  };

  for (const roleName of MANAGEABLE_ROLES) {
    result[roleName] = await getRolePermissions(roleName);
  }

  return result as Record<RoleName, string[]>;
}

export async function updateRolePermissions(
  roleName: RoleName,
  permissions: string[]
): Promise<void> {
  if (roleName === ROLES.SUPER_ADMIN) {
    throw new Error("Cannot modify super_admin permissions");
  }

  const valid = permissions.filter((p) => ALL_PERMISSION_KEYS.includes(p));
  const roleRow = await db.select().from(roles).where(eq(roles.name, roleName)).limit(1);
  if (roleRow.length === 0) throw new Error("Role not found");

  const roleId = roleRow[0].id;

  await db.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));

  if (valid.length > 0) {
    await db.insert(rolePermissions).values(
      valid.map((permissionKey) => ({ roleId, permissionKey }))
    );
  }

  invalidatePermissionCache();
}

export async function seedDefaultPermissions(): Promise<void> {
  const allRoles = await db.select().from(roles);

  for (const role of allRoles) {
    if (role.name === ROLES.SUPER_ADMIN) continue;

    const roleName = role.name as RoleName;
    const defaults = DEFAULT_ROLE_PERMISSIONS[roleName];
    if (!defaults?.length) continue;

    const existing = await db
      .select()
      .from(rolePermissions)
      .where(eq(rolePermissions.roleId, role.id))
      .limit(1);

    if (existing.length > 0) continue;

    await db.insert(rolePermissions).values(
      defaults.map((permissionKey) => ({
        roleId: role.id,
        permissionKey,
      }))
    );

    console.log(`Seeded ${defaults.length} permissions for role: ${role.name}`);
  }

  invalidatePermissionCache();
}

export async function ensurePermissionKeysExist(): Promise<void> {
  const allRoles = await db
    .select()
    .from(roles)
    .where(inArray(roles.name, [...MANAGEABLE_ROLES]));

  for (const role of allRoles) {
    const existing = await db
      .select({ permissionKey: rolePermissions.permissionKey })
      .from(rolePermissions)
      .where(eq(rolePermissions.roleId, role.id));

    const existingKeys = new Set(existing.map((r) => r.permissionKey));
    const roleName = role.name as RoleName;
    const defaults = DEFAULT_ROLE_PERMISSIONS[roleName] ?? [];
    const missing = defaults.filter((k) => !existingKeys.has(k));

    if (missing.length > 0) {
      await db.insert(rolePermissions).values(
        missing.map((permissionKey) => ({ roleId: role.id, permissionKey }))
      );
    }
  }

  invalidatePermissionCache();
}

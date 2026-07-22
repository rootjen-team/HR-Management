import { eq, and, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { roles, rolePermissions, permissions } from "@/db/schema";
import {
  ALL_PERMISSION_KEYS,
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_CATALOG,
  ROLES,
  type RoleName,
} from "./permissions";

type PermissionCache = Map<number, { keys: string[]; loadedAt: number }>;

let cache: PermissionCache | null = null;
const CACHE_TTL_MS = 15_000;

function isFresh(loadedAt: number) {
  return Date.now() - loadedAt < CACHE_TTL_MS;
}

export function invalidatePermissionCache(roleId?: number) {
  if (!cache) return;
  if (roleId != null) {
    cache.delete(roleId);
  } else {
    cache = null;
  }
}

export async function ensurePermissionCatalog(): Promise<void> {
  const existing = await db.select({ key: permissions.key }).from(permissions);
  const existingKeys = new Set(existing.map((r) => r.key));
  const missing = PERMISSION_CATALOG.filter((p) => !existingKeys.has(p.key));
  if (missing.length === 0) return;

  await db.insert(permissions).values(
    missing.map((p) => ({
      key: p.key,
      label: p.label,
      category: p.category,
    }))
  );
}

export async function getPermissionsByRoleId(
  roleId: number,
  roleName?: string
): Promise<string[]> {
  if (roleName === ROLES.SUPER_ADMIN) return [...ALL_PERMISSION_KEYS];

  if (cache?.has(roleId)) {
    const entry = cache.get(roleId)!;
    if (isFresh(entry.loadedAt)) return entry.keys;
  }

  const rows = await db
    .select({ permissionKey: rolePermissions.permissionKey })
    .from(rolePermissions)
    .where(eq(rolePermissions.roleId, roleId));

  let keys = rows.map((r) => r.permissionKey);

  if (keys.length === 0 && roleName && roleName in DEFAULT_ROLE_PERMISSIONS) {
    keys = DEFAULT_ROLE_PERMISSIONS[roleName as RoleName] ?? [];
  }

  if (!cache) cache = new Map();
  cache.set(roleId, { keys, loadedAt: Date.now() });
  return keys;
}

/** @deprecated Prefer getPermissionsByRoleId */
export async function getRolePermissions(role: RoleName): Promise<string[]> {
  if (role === ROLES.SUPER_ADMIN) return [...ALL_PERMISSION_KEYS];

  const roleRow = await db.select().from(roles).where(eq(roles.name, role)).limit(1);
  if (roleRow.length === 0) return DEFAULT_ROLE_PERMISSIONS[role] ?? [];
  return getPermissionsByRoleId(roleRow[0].id, role);
}

export async function getRoleById(roleId: number) {
  const rows = await db.select().from(roles).where(eq(roles.id, roleId)).limit(1);
  return rows[0] ?? null;
}

export async function listRoles(tenantId?: string | null) {
  if (tenantId === undefined) {
    return db.select().from(roles);
  }
  if (tenantId === null) {
    return db.select().from(roles).where(isNull(roles.tenantId));
  }
  return db.select().from(roles).where(eq(roles.tenantId, tenantId));
}

export async function updateRolePermissionsById(
  roleId: number,
  permissionKeys: string[]
): Promise<void> {
  const role = await getRoleById(roleId);
  if (!role) throw new Error("Role not found");
  if (role.name === ROLES.SUPER_ADMIN || role.isSystemRole && role.name === ROLES.SUPER_ADMIN) {
    throw new Error("Cannot modify super_admin permissions");
  }

  await ensurePermissionCatalog();

  const valid = permissionKeys.filter((p) => ALL_PERMISSION_KEYS.includes(p));
  const catalog = await db
    .select()
    .from(permissions)
    .where(inArray(permissions.key, valid.length ? valid : ["__none__"]));

  const keyToId = new Map(catalog.map((p) => [p.key, p.id]));

  await db.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));

  if (valid.length > 0) {
    await db.insert(rolePermissions).values(
      valid
        .filter((key) => keyToId.has(key))
        .map((permissionKey) => ({
          roleId,
          permissionId: keyToId.get(permissionKey)!,
          permissionKey,
        }))
    );
  }

  invalidatePermissionCache(roleId);
}

/** @deprecated Prefer updateRolePermissionsById */
export async function updateRolePermissions(
  roleName: RoleName,
  permissionKeys: string[]
): Promise<void> {
  if (roleName === ROLES.SUPER_ADMIN) {
    throw new Error("Cannot modify super_admin permissions");
  }
  const roleRow = await db.select().from(roles).where(eq(roles.name, roleName)).limit(1);
  if (roleRow.length === 0) throw new Error("Role not found");
  await updateRolePermissionsById(roleRow[0].id, permissionKeys);
}

export async function seedDefaultPermissions(): Promise<void> {
  await ensurePermissionCatalog();

  const allRoles = await db.select().from(roles);
  const catalog = await db.select().from(permissions);
  const keyToId = new Map(catalog.map((p) => [p.key, p.id]));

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
      defaults
        .filter((key) => keyToId.has(key))
        .map((permissionKey) => ({
          roleId: role.id,
          permissionId: keyToId.get(permissionKey)!,
          permissionKey,
        }))
    );

    console.log(`Seeded ${defaults.length} permissions for role: ${role.name}`);
  }

  invalidatePermissionCache();
}

export async function ensurePermissionKeysExist(): Promise<void> {
  await ensurePermissionCatalog();

  const manageable = await db
    .select()
    .from(roles)
    .where(inArray(roles.name, [ROLES.ADMIN, ROLES.MANAGER]));

  const catalog = await db.select().from(permissions);
  const keyToId = new Map(catalog.map((p) => [p.key, p.id]));

  for (const role of manageable) {
    const existing = await db
      .select({ permissionKey: rolePermissions.permissionKey })
      .from(rolePermissions)
      .where(eq(rolePermissions.roleId, role.id));

    const existingKeys = new Set(existing.map((r) => r.permissionKey));
    const roleName = role.name as RoleName;
    const defaults = DEFAULT_ROLE_PERMISSIONS[roleName] ?? [];
    const missing = defaults.filter((k) => !existingKeys.has(k) && keyToId.has(k));

    if (missing.length > 0) {
      await db.insert(rolePermissions).values(
        missing.map((permissionKey) => ({
          roleId: role.id,
          permissionId: keyToId.get(permissionKey)!,
          permissionKey,
        }))
      );
      invalidatePermissionCache(role.id);
    }
  }
}

export async function getAllManageableRolePermissions(tenantId?: string | null) {
  await ensurePermissionKeysExist();

  const conditions =
    tenantId === undefined
      ? inArray(roles.name, [ROLES.ADMIN, ROLES.MANAGER])
      : and(
          inArray(roles.name, [ROLES.ADMIN, ROLES.MANAGER]),
          tenantId === null ? isNull(roles.tenantId) : eq(roles.tenantId, tenantId)
        );

  const manageable = await db.select().from(roles).where(conditions!);

  const result: Record<string, { id: number; name: string; permissions: string[] }> = {};
  for (const role of manageable) {
    result[role.name] = {
      id: role.id,
      name: role.name,
      permissions: await getPermissionsByRoleId(role.id, role.name),
    };
  }
  return result;
}

export async function cloneRole(
  sourceRoleId: number,
  newName: string,
  tenantId: string | null,
  createdBy?: string
) {
  const source = await getRoleById(sourceRoleId);
  if (!source) throw new Error("Source role not found");

  const perms = await getPermissionsByRoleId(sourceRoleId, source.name);
  const [inserted] = await db.insert(roles).values({
    tenantId,
    name: newName,
    description: source.description ? `Clone of ${source.name}: ${source.description}` : `Clone of ${source.name}`,
    isSystemRole: false,
    jwtExpiryDays: source.jwtExpiryDays,
    createdBy,
  });

  // MySQL insertId
  const newRoleId = Number((inserted as unknown as { insertId: number }).insertId);
  await updateRolePermissionsById(newRoleId, perms);
  return newRoleId;
}

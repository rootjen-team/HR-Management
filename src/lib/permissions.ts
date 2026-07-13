export const ROLES = {
  SUPER_ADMIN: "super_admin",
  ADMIN: "admin",
  MANAGER: "manager",
} as const;

export type RoleName = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_PERMISSIONS: Record<RoleName, string[]> = {
  super_admin: [
    "users:create_admin",
    "users:create_manager",
    "users:reset_password",
    "settings:manage",
    "sections:manage",
    "audit:view",
    "reports:view_all",
    "staff:crud",
    "attendance:manual",
    "attendance:reports",
    "attendance:export",
    "attendance:scan",
    "attendance:view_today",
  ],
  admin: [
    "staff:crud",
    "attendance:manual",
    "attendance:reports",
    "attendance:export",
    "attendance:scan",
    "attendance:view_today",
  ],
  manager: ["attendance:scan", "attendance:view_today"],
};

export function hasPermission(role: RoleName, permission: string): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function canAccessRoute(role: RoleName, pathname: string): boolean {
  const routePermissions: Record<string, RoleName[]> = {
    "/dashboard": [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.MANAGER],
    "/users": [ROLES.SUPER_ADMIN],
    "/staff": [ROLES.SUPER_ADMIN, ROLES.ADMIN],
    "/attendance": [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.MANAGER],
    "/attendance/manual": [ROLES.SUPER_ADMIN, ROLES.ADMIN],
    "/attendance/reports": [ROLES.SUPER_ADMIN, ROLES.ADMIN],
    "/settings": [ROLES.SUPER_ADMIN],
    "/profile": [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.MANAGER],
    "/audit": [ROLES.SUPER_ADMIN],
  };

  for (const [route, allowedRoles] of Object.entries(routePermissions)) {
    if (pathname === route || pathname.startsWith(route + "/")) {
      return allowedRoles.includes(role);
    }
  }

  return true;
}

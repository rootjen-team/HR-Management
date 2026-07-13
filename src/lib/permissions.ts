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
    "attendance:mark_leave",
  ],
  admin: [
    "staff:crud",
    "attendance:manual",
    "attendance:reports",
    "attendance:export",
    "attendance:scan",
    "attendance:view_today",
    "attendance:mark_leave",
  ],
  manager: ["attendance:scan", "attendance:view_today"],
};

/** Longest routes first so /attendance/manual does not match /attendance */
const ROUTE_PERMISSIONS: Array<[string, RoleName[]]> = [
  ["/attendance/manual", [ROLES.SUPER_ADMIN, ROLES.ADMIN]],
  ["/attendance/reports", [ROLES.SUPER_ADMIN, ROLES.ADMIN]],
  ["/users", [ROLES.SUPER_ADMIN]],
  ["/staff", [ROLES.SUPER_ADMIN, ROLES.ADMIN]],
  ["/settings", [ROLES.SUPER_ADMIN]],
  ["/audit", [ROLES.SUPER_ADMIN]],
  ["/dashboard", [ROLES.SUPER_ADMIN, ROLES.ADMIN]],
  ["/attendance", [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.MANAGER]],
  ["/profile", [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.MANAGER]],
];

export function hasPermission(role: RoleName, permission: string): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function canAccessRoute(role: RoleName, pathname: string): boolean {
  for (const [route, allowedRoles] of ROUTE_PERMISSIONS) {
    if (pathname === route || pathname.startsWith(route + "/")) {
      return allowedRoles.includes(role);
    }
  }
  return true;
}

export function getDefaultRoute(role: RoleName): string {
  return role === ROLES.MANAGER ? "/attendance" : "/dashboard";
}

export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/attendance") return pathname === "/attendance";
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(href + "/");
}

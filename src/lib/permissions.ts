export const ROLES = {
  SUPER_ADMIN: "super_admin",
  ADMIN: "admin",
  MANAGER: "manager",
} as const;

/** @deprecated Prefer roleId + permission keys. Kept for seed defaults and migration. */
export type RoleName = (typeof ROLES)[keyof typeof ROLES];

export const MANAGEABLE_ROLES: RoleName[] = [ROLES.ADMIN, ROLES.MANAGER];

export type PermissionAction = "view" | "create" | "edit" | "delete" | "export" | "mark_leave";

export interface PermissionFeature {
  key: string;
  label: string;
  actions: PermissionAction[];
}

export interface PermissionGroup {
  key: string;
  label: string;
  features: PermissionFeature[];
}

/** All permission groups and features — used for UI matrix and route mapping */
export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    features: [{ key: "dashboard", label: "Dashboard", actions: ["view"] }],
  },
  {
    key: "users",
    label: "User Management",
    features: [{ key: "users", label: "Users", actions: ["view", "create"] }],
  },
  {
    key: "staff",
    label: "Staff Management",
    features: [
      { key: "staff", label: "Staff Records", actions: ["view", "create", "edit", "delete"] },
      { key: "sections", label: "Staff Sections", actions: ["view", "create", "edit"] },
    ],
  },
  {
    key: "attendance",
    label: "Attendance",
    features: [
      { key: "attendance_scan", label: "QR Scan", actions: ["view"] },
      { key: "attendance_manual", label: "Manual Entry", actions: ["view", "create"] },
      {
        key: "attendance_reports_today",
        label: "Today's Report",
        actions: ["view"],
      },
      {
        key: "attendance_reports",
        label: "Reports",
        actions: ["view", "export", "mark_leave"],
      },
    ],
  },
  {
    key: "audit",
    label: "Audit",
    features: [{ key: "audit", label: "Audit Logs", actions: ["view"] }],
  },
];

export const ALL_PERMISSION_KEYS = PERMISSION_GROUPS.flatMap((group) =>
  group.features.flatMap((feature) =>
    feature.actions.map((action) => `${feature.key}:${action}`)
  )
);

export const PERMISSION_CATALOG = ALL_PERMISSION_KEYS.map((key) => {
  const [featureKey, action] = key.split(":");
  const group = PERMISSION_GROUPS.find((g) => g.features.some((f) => f.key === featureKey));
  const feature = group?.features.find((f) => f.key === featureKey);
  return {
    key,
    label: `${feature?.label ?? featureKey} — ${action}`,
    category: group?.label ?? "General",
  };
});

/** View today's attendance summary (dashboard section or /attendance/reports/today) */
export const TODAY_REPORT_VIEW_PERMISSIONS = [
  "attendance_reports:view",
  "attendance_reports_today:view",
] as const;

/** Default permissions seeded for admin/manager — mirrors previous static behavior */
export const DEFAULT_ROLE_PERMISSIONS: Record<RoleName, string[]> = {
  super_admin: [...ALL_PERMISSION_KEYS],
  admin: [
    "dashboard:view",
    "staff:view",
    "staff:create",
    "staff:edit",
    "staff:delete",
    "attendance_scan:view",
    "attendance_manual:view",
    "attendance_manual:create",
    "attendance_reports:view",
    "attendance_reports:export",
    "attendance_reports:mark_leave",
    "sections:view",
    "sections:create",
    "sections:edit",
  ],
  manager: ["attendance_scan:view", "attendance_reports_today:view"],
};

export const ACTION_LABELS: Record<PermissionAction, string> = {
  view: "View",
  create: "Create",
  edit: "Edit",
  delete: "Delete",
  export: "Export",
  mark_leave: "Mark Leave",
};

/** Relative tenant paths (without /{tenantSlug} prefix). Longest first. */
const TENANT_ROUTE_PERMISSION_MAP: Array<[string, string]> = [
  ["/permissions", "__super_admin_only__"],
  ["/staff/new", "staff:create"],
  ["/attendance/manual", "attendance_manual:view"],
  ["/attendance/activity", "dashboard:view"],
  ["/attendance/reports/today", "attendance_reports_today:view"],
  ["/attendance/reports/all", "attendance_reports:view"],
  ["/attendance/reports/individual", "attendance_reports:view"],
  ["/attendance/reports", "attendance_reports:view"],
  ["/users", "users:view"],
  ["/audit", "audit:view"],
  ["/dashboard", "dashboard:view"],
  ["/attendance", "attendance_scan:view"],
  ["/staff", "staff:view"],
];

const PROTECTED_TENANT_PREFIXES = [
  "/dashboard",
  "/staff",
  "/users",
  "/attendance",
  "/audit",
  "/permissions",
];

const SUPER_ADMIN_ROUTE_PREFIXES = [
  "/super-admin",
  "/platform",
];

function stripTenantSlug(pathname: string): { tenantSlug: string | null; relativePath: string } {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return { tenantSlug: null, relativePath: "/" };

  const reserved = new Set([
    "login",
    "change-password",
    "super-admin",
    "platform",
    "api",
    "_next",
    "serwist",
    "~offline",
  ]);

  if (reserved.has(parts[0])) {
    return { tenantSlug: null, relativePath: pathname };
  }

  const tenantSlug = parts[0];
  const rest = "/" + parts.slice(1).join("/");
  return { tenantSlug, relativePath: rest === "/" ? "/dashboard" : rest };
}

function matchStaffEditRoute(relativePath: string): string | null {
  if (/^\/staff\/[^/]+\/edit$/.test(relativePath)) return "staff:edit";
  return null;
}

export function buildPermissionKey(feature: string, action: PermissionAction): string {
  return `${feature}:${action}`;
}

export function hasPermission(
  permission: string,
  userPermissions?: string[],
  isSuperAdmin?: boolean
): boolean {
  if (isSuperAdmin) return true;
  const perms = userPermissions ?? [];
  return perms.includes(permission);
}

/** @deprecated Prefer hasPermission(permission, perms, isSuperAdmin) */
export function hasPermissionLegacy(
  role: RoleName,
  permission: string,
  userPermissions?: string[]
): boolean {
  if (role === ROLES.SUPER_ADMIN) return true;
  const perms = userPermissions ?? DEFAULT_ROLE_PERMISSIONS[role] ?? [];
  return perms.includes(permission);
}

export function hasAnyPermission(
  permissions: string[],
  userPermissions?: string[],
  isSuperAdmin?: boolean
): boolean {
  return permissions.some((p) => hasPermission(p, userPermissions, isSuperAdmin));
}

export function canAccessRoute(
  pathname: string,
  userPermissions?: string[],
  options?: {
    isSuperAdmin?: boolean;
    roleName?: string;
  }
): boolean {
  const isSuperAdmin = options?.isSuperAdmin ?? options?.roleName === ROLES.SUPER_ADMIN;

  if (pathname === "/profile" || pathname.startsWith("/change-password") || pathname === "/login") {
    return true;
  }

  if (SUPER_ADMIN_ROUTE_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return !!isSuperAdmin;
  }

  const { relativePath } = stripTenantSlug(pathname);

  if (relativePath === "/profile" || relativePath.startsWith("/change-password")) return true;

  if (relativePath === "/permissions" || relativePath.startsWith("/permissions/")) {
    // Tenant permission matrix is Super Admin only (platform + tenant role mgmt)
    return !!isSuperAdmin;
  }

  // Tenant settings are managed in the Super Admin tenant console only.
  if (relativePath === "/settings" || relativePath.startsWith("/settings/")) return false;

  const staffEdit = matchStaffEditRoute(relativePath);
  if (staffEdit) {
    return hasPermission(staffEdit, userPermissions, isSuperAdmin);
  }

  for (const [route, permission] of TENANT_ROUTE_PERMISSION_MAP) {
    if (permission === "__super_admin_only__") continue;
    if (relativePath === route || relativePath.startsWith(route + "/")) {
      if (route === "/attendance/reports/today") {
        return hasAnyPermission([...TODAY_REPORT_VIEW_PERMISSIONS], userPermissions, isSuperAdmin);
      }
      return hasPermission(permission, userPermissions, isSuperAdmin);
    }
  }

  if (
    PROTECTED_TENANT_PREFIXES.some(
      (prefix) => relativePath === prefix || relativePath.startsWith(prefix + "/")
    )
  ) {
    return false;
  }

  return true;
}

/** @deprecated Use canAccessRoute(pathname, perms, { roleName }) */
export function canAccessRouteLegacy(
  role: RoleName,
  pathname: string,
  userPermissions?: string[]
): boolean {
  return canAccessRoute(pathname, userPermissions, { roleName: role });
}

export function getDefaultRoute(
  userPermissions?: string[],
  options?: {
    isSuperAdmin?: boolean;
    tenantSlug?: string | null;
    roleName?: string;
  }
): string {
  const isSuperAdmin =
    options?.isSuperAdmin ?? options?.roleName === ROLES.SUPER_ADMIN;

  if (isSuperAdmin) return "/super-admin/dashboard";

  const slug = options?.tenantSlug;
  const prefix = slug ? `/${slug}` : "";

  if (hasPermission("dashboard:view", userPermissions, false)) return `${prefix}/dashboard`;
  if (hasPermission("attendance_scan:view", userPermissions, false)) return `${prefix}/attendance`;
  return `${prefix}/profile`;
}

/** @deprecated */
export function getDefaultRouteLegacy(role: RoleName, userPermissions?: string[]): string {
  return getDefaultRoute(userPermissions, { roleName: role });
}

export function getNavItems(tenantSlug?: string | null): Array<{
  href: string;
  label: string;
  permission: string;
}> {
  const prefix = tenantSlug ? `/${tenantSlug}` : "";
  return [
    { href: `${prefix}/dashboard`, label: "Dashboard", permission: "dashboard:view" },
    { href: `${prefix}/users`, label: "Users", permission: "users:view" },
    { href: `${prefix}/staff`, label: "Staff", permission: "staff:view" },
    { href: `${prefix}/attendance`, label: "QR Scan", permission: "attendance_scan:view" },
    { href: `${prefix}/attendance/manual`, label: "Manual Entry", permission: "attendance_manual:view" },
    { href: `${prefix}/attendance/activity`, label: "Attendance Activity", permission: "dashboard:view" },
    {
      href: `${prefix}/attendance/reports/today`,
      label: "Today's Report",
      permission: "attendance_reports_today:view",
    },
    { href: `${prefix}/attendance/reports/all`, label: "All Reports", permission: "attendance_reports:view" },
    {
      href: `${prefix}/attendance/reports/individual`,
      label: "Individual Summary",
      permission: "attendance_reports:view",
    },
    { href: `${prefix}/audit`, label: "Audit Logs", permission: "audit:view" },
  ];
}

export function getSuperAdminNavItems(): Array<{ href: string; label: string }> {
  return [
    { href: "/super-admin/dashboard", label: "Dashboard" },
    { href: "/super-admin/tenants", label: "Tenants" },
    { href: "/super-admin/roles", label: "Roles" },
    { href: "/super-admin/settings", label: "Defaults" },
    { href: "/super-admin/audit-logs", label: "Audit Logs" },
  ];
}

export function isNavActive(pathname: string, href: string): boolean {
  if (href.endsWith("/attendance")) return pathname === href;
  if (href.endsWith("/dashboard")) return pathname === href;
  return pathname === href || pathname.startsWith(href + "/");
}

export function extractTenantSlugFromPath(pathname: string): string | null {
  return stripTenantSlug(pathname).tenantSlug;
}

export function toRelativeTenantPath(pathname: string): string {
  return stripTenantSlug(pathname).relativePath;
}

export const ROLES = {
  SUPER_ADMIN: "super_admin",
  ADMIN: "admin",
  MANAGER: "manager",
} as const;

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
    features: [{ key: "staff", label: "Staff Records", actions: ["view", "create", "edit", "delete"] }],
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
    key: "settings",
    label: "Settings",
    features: [
      { key: "settings", label: "System Settings", actions: ["view", "edit"] },
      { key: "sections", label: "Sections", actions: ["view", "create", "edit"] },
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

/** Longest routes first so /attendance/manual does not match /attendance */
const ROUTE_PERMISSION_MAP: Array<[string, string]> = [
  ["/permissions", "__super_admin_only__"],
  ["/staff/new", "staff:create"],
  ["/attendance/manual", "attendance_manual:view"],
  ["/attendance/activity", "dashboard:view"],
  ["/attendance/reports/today", "attendance_reports_today:view"],
  ["/attendance/reports/all", "attendance_reports:view"],
  ["/attendance/reports/individual", "attendance_reports:view"],
  ["/attendance/reports", "attendance_reports:view"],
  ["/users", "users:view"],
  ["/settings", "settings:view"],
  ["/audit", "audit:view"],
  ["/dashboard", "dashboard:view"],
  ["/attendance", "attendance_scan:view"],
  ["/staff", "staff:view"],
];

/** App areas that must match ROUTE_PERMISSION_MAP — unknown subpaths are denied */
const PROTECTED_APP_PREFIXES = [
  "/dashboard",
  "/staff",
  "/users",
  "/attendance",
  "/settings",
  "/audit",
  "/permissions",
];

function matchStaffEditRoute(pathname: string): string | null {
  if (/^\/staff\/[^/]+\/edit$/.test(pathname)) return "staff:edit";
  return null;
}

export function buildPermissionKey(feature: string, action: PermissionAction): string {
  return `${feature}:${action}`;
}

export function hasPermission(
  role: RoleName,
  permission: string,
  userPermissions?: string[]
): boolean {
  if (role === ROLES.SUPER_ADMIN) return true;
  const perms = userPermissions ?? DEFAULT_ROLE_PERMISSIONS[role] ?? [];
  return perms.includes(permission);
}

export function hasAnyPermission(
  role: RoleName,
  permissions: string[],
  userPermissions?: string[]
): boolean {
  return permissions.some((p) => hasPermission(role, p, userPermissions));
}

export function canAccessRoute(
  role: RoleName,
  pathname: string,
  userPermissions?: string[]
): boolean {
  if (pathname === "/profile" || pathname.startsWith("/change-password")) return true;

  if (pathname === "/permissions" || pathname.startsWith("/permissions/")) {
    return role === ROLES.SUPER_ADMIN;
  }

  const staffEdit = matchStaffEditRoute(pathname);
  if (staffEdit) {
    return hasPermission(role, staffEdit, userPermissions);
  }

  for (const [route, permission] of ROUTE_PERMISSION_MAP) {
    if (permission === "__super_admin_only__") continue;
    if (pathname === route || pathname.startsWith(route + "/")) {
      if (route === "/attendance/reports/today") {
        return hasAnyPermission(role, [...TODAY_REPORT_VIEW_PERMISSIONS], userPermissions);
      }
      return hasPermission(role, permission, userPermissions);
    }
  }

  if (
    PROTECTED_APP_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(prefix + "/")
    )
  ) {
    return false;
  }

  return true;
}

export function getDefaultRoute(role: RoleName, userPermissions?: string[]): string {
  if (hasPermission(role, "dashboard:view", userPermissions)) return "/dashboard";
  if (hasPermission(role, "attendance_scan:view", userPermissions)) return "/attendance";
  return "/profile";
}

export function getNavItems(): Array<{ href: string; label: string; permission: string }> {
  return [
    { href: "/dashboard", label: "Dashboard", permission: "dashboard:view" },
    { href: "/users", label: "Users", permission: "users:view" },
    { href: "/staff", label: "Staff", permission: "staff:view" },
    { href: "/attendance", label: "QR Scan", permission: "attendance_scan:view" },
    { href: "/attendance/manual", label: "Manual Entry", permission: "attendance_manual:view" },
    { href: "/attendance/activity", label: "Attendance Activity", permission: "dashboard:view" },
    {
      href: "/attendance/reports/today",
      label: "Today's Report",
      permission: "attendance_reports_today:view",
    },
    { href: "/attendance/reports/all", label: "All Reports", permission: "attendance_reports:view" },
    {
      href: "/attendance/reports/individual",
      label: "Individual Summary",
      permission: "attendance_reports:view",
    },
    { href: "/settings", label: "Settings", permission: "settings:view" },
    { href: "/audit", label: "Audit Logs", permission: "audit:view" },
    { href: "/permissions", label: "Permissions", permission: "__super_admin_only__" },
  ];
}

export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/attendance") return pathname === "/attendance";
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(href + "/");
}

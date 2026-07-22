import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/jwt";
import {
  canAccessRoute,
  getDefaultRoute,
  DEFAULT_ROLE_PERMISSIONS,
  ROLES,
  extractTenantSlugFromPath,
  type RoleName,
} from "@/lib/permissions";

const PUBLIC_PATHS = [
  "/api/auth/login",
  "/api/public/",
  "/~offline",
  "/manifest.webmanifest",
];

function rolePermissions(payload: {
  role: string;
  permissions?: string[];
}) {
  const role = payload.role as RoleName;
  const permissions =
    payload.permissions?.length
      ? payload.permissions
      : DEFAULT_ROLE_PERMISSIONS[role] ?? [];
  return { role, permissions };
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (/\.(png|jpe?g|svg|gif|webp|ico|webmanifest)$/i.test(pathname)) {
    return NextResponse.next();
  }

  if (
    PUBLIC_PATHS.some((p) => pathname.startsWith(p)) ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/serwist/") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/icons/") ||
    pathname.endsWith(".ico")
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get("auth_token")?.value;

  if (pathname.startsWith("/login")) {
    if (token) {
      const payload = await verifyToken(token);
      if (payload) {
        if (payload.mustChangePassword) {
          return NextResponse.redirect(new URL("/change-password", request.url));
        }
        const { role, permissions } = rolePermissions(payload);
        return NextResponse.redirect(
          new URL(
            getDefaultRoute(permissions, {
              roleName: role,
              tenantSlug: payload.tenantSlug,
              isSuperAdmin: role === ROLES.SUPER_ADMIN,
            }),
            request.url
          )
        );
      }
    }
    return NextResponse.next();
  }

  if (!token) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const payload = await verifyToken(token);
  if (!payload) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 });
    }
    const response = NextResponse.redirect(new URL("/login", request.url));
    response.cookies.delete("auth_token");
    return response;
  }

  const { role, permissions } = rolePermissions(payload);
  const isSuperAdmin = role === ROLES.SUPER_ADMIN;

  if (
    payload.mustChangePassword &&
    !pathname.startsWith("/change-password") &&
    !pathname.startsWith("/api/auth/change-password")
  ) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Password change required" }, { status: 403 });
    }
    return NextResponse.redirect(new URL("/change-password", request.url));
  }

  // Tenant slug isolation for page routes
  const pathSlug = extractTenantSlugFromPath(pathname);
  if (pathSlug && !isSuperAdmin) {
    if (!payload.tenantSlug || payload.tenantSlug !== pathSlug) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      return NextResponse.redirect(
        new URL(
          getDefaultRoute(permissions, {
            roleName: role,
            tenantSlug: payload.tenantSlug,
            isSuperAdmin,
          }),
          request.url
        )
      );
    }
  }

  // Super Admin should use /super-admin/* — redirect away from tenant ops URLs
  // unless they explicitly navigate (allowed for support). Still enforce canAccessRoute.

  // Legacy flat routes (pre-multi-tenant bookmarks): rewrite to tenant slug
  const legacyPrefixes = [
    "/dashboard",
    "/staff",
    "/users",
    "/attendance",
    "/settings",
    "/audit",
    "/permissions",
    "/profile",
  ];
  if (
    !isSuperAdmin &&
    payload.tenantSlug &&
    legacyPrefixes.some((p) => pathname === p || pathname.startsWith(p + "/"))
  ) {
    return NextResponse.redirect(
      new URL(`/${payload.tenantSlug}${pathname}`, request.url)
    );
  }

  if (!canAccessRoute(pathname, permissions, { isSuperAdmin, roleName: role })) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.redirect(
      new URL(
        getDefaultRoute(permissions, {
          roleName: role,
          tenantSlug: payload.tenantSlug,
          isSuperAdmin,
        }),
        request.url
      )
    );
  }

  const response = NextResponse.next();
  response.headers.set("x-user-id", payload.userId);
  response.headers.set("x-user-role", payload.role);
  if (payload.tenantId) response.headers.set("x-tenant-id", payload.tenantId);
  if (payload.tenantSlug) response.headers.set("x-tenant-slug", payload.tenantSlug);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

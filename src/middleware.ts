import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/jwt";
import { canAccessRoute, getDefaultRoute, DEFAULT_ROLE_PERMISSIONS } from "@/lib/permissions";
import type { RoleName } from "@/lib/permissions";

const PUBLIC_PATHS = ["/login", "/api/auth/login", "/~offline", "/manifest.webmanifest"];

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

  const role = payload.role as RoleName;
  const permissions =
    payload.permissions?.length
      ? payload.permissions
      : DEFAULT_ROLE_PERMISSIONS[role] ?? [];

  if (payload.mustChangePassword && !pathname.startsWith("/change-password") && !pathname.startsWith("/api/auth/change-password")) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Password change required" }, { status: 403 });
    }
    return NextResponse.redirect(new URL("/change-password", request.url));
  }

  if (!canAccessRoute(role, pathname, permissions)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.redirect(new URL(getDefaultRoute(role, permissions), request.url));
  }

  const response = NextResponse.next();
  response.headers.set("x-user-id", payload.userId);
  response.headers.set("x-user-role", payload.role);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

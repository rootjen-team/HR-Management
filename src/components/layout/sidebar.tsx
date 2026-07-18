"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  UserCog,
  QrCode,
  ClipboardList,
  FileBarChart2,
  User,
  BarChart3,
  Settings,
  Shield,
  LogOut,
  Moon,
  Sun,
  Menu,
  X,
  KeyRound,
} from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { RoleName } from "@/lib/permissions";
import { canAccessRoute, getNavItems, hasPermission, isNavActive, ROLES, DEFAULT_ROLE_PERMISSIONS } from "@/lib/permissions";
import { Logo } from "@/components/brand/logo";

interface SidebarProps {
  user: {
    fullName: string;
    email: string;
    role: RoleName;
    permissions?: string[];
  };
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
}

const navIcons: Record<string, typeof QrCode> = {
  "/dashboard": LayoutDashboard,
  "/users": UserCog,
  "/staff": Users,
  "/attendance": QrCode,
  "/attendance/manual": ClipboardList,
  "/attendance/activity": BarChart3,
  "/attendance/reports/today": FileBarChart2,
  "/attendance/reports/all": FileBarChart2,
  "/attendance/reports/individual": User,
  "/settings": Settings,
  "/audit": Shield,
  "/permissions": KeyRound,
};

const managerNavOrder = ["/attendance", "/attendance/reports/today", "/profile"];
const adminNavOrder = [
  "/dashboard",
  "/users",
  "/staff",
  "/attendance",
  "/attendance/manual",
  "/attendance/activity",
  "/attendance/reports/all",
  "/attendance/reports/individual",
  "/settings",
  "/audit",
  "/permissions",
  "/profile",
];

export function Sidebar({ user, mobileOpen, onMobileOpenChange }: SidebarProps) {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const permissions =
    user.permissions?.length
      ? user.permissions
      : DEFAULT_ROLE_PERMISSIONS[user.role] ?? [];

  const filteredNav = useMemo(() => {
    const items = getNavItems()
      .filter((item) => {
        if (item.permission === "__super_admin_only__") {
          return user.role === ROLES.SUPER_ADMIN;
        }
        if (item.href === "/attendance/reports/today") {
          return hasPermission(user.role, "attendance_reports_today:view", permissions);
        }
        return canAccessRoute(user.role, item.href, permissions);
      })
      .map((item) => ({
        ...item,
        icon: navIcons[item.href] || QrCode,
      }));

    const order = user.role === ROLES.MANAGER ? managerNavOrder : adminNavOrder;

    return [...items].sort((a, b) => {
      const ai = order.indexOf(a.href);
      const bi = order.indexOf(b.href);
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    });
  }, [user.role, permissions]);

  const homeHref =
    user.role === ROLES.MANAGER && !permissions.includes("dashboard:view")
      ? "/attendance"
      : canAccessRoute(user.role, "/dashboard", permissions)
        ? "/dashboard"
        : "/attendance";
  const isManager = user.role === ROLES.MANAGER;

  const handleLogout = async () => {
    await fetch("/api/auth/change-password", { method: "DELETE" });
    window.location.href = "/login";
  };

  const NavContent = () => (
    <>
      <div className="flex h-16 items-center border-b px-4">
        <Link
          href={homeHref}
          prefetch={false}
          className="flex items-center min-w-0 py-1"
          onClick={(event) => {
            event.preventDefault();
            if (pathname !== homeHref) window.location.assign(homeHref);
          }}
        >
          <Logo variant="text" size="sm" priority />
        </Link>
      </div>

      <nav className="flex-1 space-y-1 p-4">
        {filteredNav.map((item) => {
          const active = isNavActive(pathname, item.href);
          const emphasizeScan = isManager && item.href === "/attendance";

          return (
            <Link
              key={item.href}
              href={item.href}
              // Full document navigation avoids App Router soft-nav failures
              // caused by stale service-worker chunk/RSC caches in the installed PWA.
              prefetch={false}
              onClick={(event) => {
                event.preventDefault();
                onMobileOpenChange(false);
                if (pathname !== item.href) {
                  window.location.assign(item.href);
                }
              }}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                emphasizeScan && "text-base py-3"
              )}
            >
              <item.icon className={cn("h-4 w-4", emphasizeScan && "h-5 w-5")} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t p-4 space-y-2">
        <Link
          href="/profile"
          prefetch={false}
          className="block rounded-lg px-3 py-2 hover:bg-accent"
          onClick={(event) => {
            event.preventDefault();
            onMobileOpenChange(false);
            if (pathname !== "/profile") {
              window.location.assign("/profile");
            }
          }}
        >
          <p className="text-sm font-medium truncate">{user.fullName}</p>
          <p className="text-xs text-muted-foreground capitalize truncate">{user.role.replace("_", " ")}</p>
        </Link>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          >
            <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          </Button>
          <Button variant="outline" size="sm" className="flex-1" onClick={handleLogout}>
            <LogOut className="h-4 w-4 mr-2" />
            Logout
          </Button>
        </div>
      </div>
    </>
  );

  return (
    <>
      <header className="sticky top-0 z-50 flex h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 lg:hidden">
        <Button
          variant="outline"
          size="icon"
          className="shrink-0"
          onClick={() => onMobileOpenChange(!mobileOpen)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </Button>
        <Link
          href={homeHref}
          prefetch={false}
          className="min-w-0 flex-1 py-1"
          onClick={(event) => {
            event.preventDefault();
            onMobileOpenChange(false);
            if (pathname !== homeHref) window.location.assign(homeHref);
          }}
        >
          <Logo variant="text" size="sm" priority />
        </Link>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => onMobileOpenChange(false)} />
      )}

      <aside
        className={cn(
          "fixed top-14 bottom-0 left-0 z-40 flex w-64 flex-col border-r bg-card transition-transform lg:top-0 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <NavContent />
      </aside>
    </>
  );
}

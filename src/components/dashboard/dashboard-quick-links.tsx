"use client";

import Link from "next/link";
import {
  QrCode,
  UserPlus,
  FileBarChart2,
  ClipboardList,
  User,
  BarChart3,
  Users,
  UserCog,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePermissions } from "@/hooks/use-permissions";
import { useTenantPath } from "@/hooks/use-tenant-path";

const QUICK_LINKS = [
  {
    href: "/attendance",
    label: "Scan QR",
    icon: QrCode,
    permissions: ["attendance_scan:view"],
  },
  {
    href: "/staff/new",
    label: "Add Staff",
    icon: UserPlus,
    permissions: ["staff:create"],
  },
  {
    href: "/staff",
    label: "View Staff",
    icon: Users,
    permissions: ["staff:view"],
  },
  {
    href: "/users",
    label: "Manage Users",
    icon: UserCog,
    permissions: ["users:view"],
  },
  {
    href: "/attendance/reports/today",
    label: "Today's Report",
    icon: FileBarChart2,
    permissions: ["attendance_reports_today:view"],
  },
  {
    href: "/attendance/reports/all",
    label: "All Reports",
    icon: FileBarChart2,
    permissions: ["attendance_reports:view"],
  },
  {
    href: "/attendance/reports/individual",
    label: "Individual Summary",
    icon: User,
    permissions: ["attendance_reports:view"],
  },
  {
    href: "/attendance/manual",
    label: "Manual Entry",
    icon: ClipboardList,
    permissions: ["attendance_manual:view"],
  },
  {
    href: "/attendance/activity",
    label: "Activity Graphs",
    icon: BarChart3,
    permissions: ["dashboard:view"],
  },
] as const;

export function DashboardQuickLinks() {
  const { canAny } = usePermissions();
  const { tenantPath } = useTenantPath();

  const links = QUICK_LINKS.filter((link) => canAny([...link.permissions]));

  if (links.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Quick Links</CardTitle>
        <p className="text-sm text-muted-foreground">Jump to common actions</p>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2">
          {links.map((link) => (
            <Button key={link.href} variant="outline" size="sm" asChild className="h-9">
              <Link href={tenantPath(link.href)}>
                <link.icon className="h-4 w-4 mr-2" />
                {link.label}
              </Link>
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

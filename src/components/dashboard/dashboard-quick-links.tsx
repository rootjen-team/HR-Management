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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePermissions } from "@/hooks/use-permissions";

const QUICK_LINKS = [
  {
    href: "/attendance",
    label: "Scan QR",
    icon: QrCode,
    permission: "attendance_scan:view",
  },
  {
    href: "/staff/new",
    label: "Add Staff",
    icon: UserPlus,
    permission: "staff:create",
  },
  {
    href: "/staff",
    label: "View Staff",
    icon: Users,
    permission: "staff:view",
  },
  {
    href: "/attendance/reports/all",
    label: "All Reports",
    icon: FileBarChart2,
    permission: "attendance_reports:view",
  },
  {
    href: "/attendance/reports/individual",
    label: "Individual Summary",
    icon: User,
    permission: "attendance_reports:view",
  },
  {
    href: "/attendance/manual",
    label: "Manual Entry",
    icon: ClipboardList,
    permission: "attendance_manual:view",
  },
  {
    href: "/attendance/activity",
    label: "Activity Graphs",
    icon: BarChart3,
    permission: "dashboard:view",
  },
] as const;

export function DashboardQuickLinks() {
  const { can } = usePermissions();

  const links = QUICK_LINKS.filter((link) => can(link.permission));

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
              <Link href={link.href}>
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

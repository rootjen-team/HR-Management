"use client";

import useSWR from "swr";
import Link from "next/link";
import { Building2, Users, Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { fetcher } from "@/lib/fetcher";
import { BrandMark } from "@/components/brand/brand-mark";
import { PageHeader } from "@/components/layout/page-header";

interface TenantRow {
  id: string;
  name: string;
  brandName: string;
  slug: string;
  status: string;
  themePrimary: string;
  staffCount: number;
  checkInsToday: number;
  lastActivity: string | null;
  createdAt: string;
}

export default function SuperAdminDashboardPage() {
  const { data: tenants, isLoading } = useSWR<TenantRow[]>("/api/tenants", fetcher);

  const totalTenants = tenants?.length ?? 0;
  const activeTenants = tenants?.filter((t) => t.status === "active").length ?? 0;
  const totalStaff = tenants?.reduce((sum, t) => sum + Number(t.staffCount || 0), 0) ?? 0;
  const checkInsToday =
    tenants?.reduce((sum, t) => sum + Number(t.checkInsToday || 0), 0) ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Dashboard"
        description="Cross-tenant oversight and analytics"
      >
        <Button asChild>
          <Link href="/super-admin/tenants/new">New Tenant</Link>
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Building2 className="h-4 w-4" /> Tenants
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{totalTenants}</p>
            <p className="text-xs text-muted-foreground">{activeTenants} active</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Users className="h-4 w-4" /> Active Staff
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{totalStaff}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Activity className="h-4 w-4" /> Check-ins Today
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{checkInsToday}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tenants</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {!isLoading && (!tenants || tenants.length === 0) && (
            <p className="text-sm text-muted-foreground">No tenants yet.</p>
          )}
          <div className="space-y-3">
            {tenants?.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BrandMark
                    name={t.brandName}
                    color={t.themePrimary}
                    size="sm"
                    avatarOnly
                  />
                  <div className="min-w-0">
                    <p className="font-medium truncate">{t.brandName}</p>
                    <p className="text-xs text-muted-foreground">/{t.slug}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <Badge variant={t.status === "active" ? "default" : "secondary"}>
                    {t.status}
                  </Badge>
                  <span className="text-muted-foreground">{t.staffCount} staff</span>
                  <span className="text-muted-foreground">{t.checkInsToday} today</span>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/super-admin/tenants/${t.id}`}>Manage</Link>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

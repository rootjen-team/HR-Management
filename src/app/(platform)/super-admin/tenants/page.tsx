"use client";

import useSWR from "swr";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/layout/page-header";
import { fetcher } from "@/lib/fetcher";
import { BrandMark } from "@/components/brand/brand-mark";

interface TenantRow {
  id: string;
  brandName: string;
  slug: string;
  status: string;
  themePrimary: string;
  staffCount: number;
  checkInsToday: number;
  lastActivity: string | null;
}

export default function TenantsListPage() {
  const { data: tenants, isLoading } = useSWR<TenantRow[]>("/api/tenants", fetcher);

  return (
    <div className="space-y-6">
      <PageHeader title="Tenants" description="Manage organizations on the platform">
        <Button asChild>
          <Link href="/super-admin/tenants/new">New Tenant</Link>
        </Button>
      </PageHeader>

      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}

      <div className="rounded-lg border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left p-3">Organization</th>
              <th className="text-left p-3">Slug</th>
              <th className="text-left p-3">Status</th>
              <th className="text-left p-3">Staff</th>
              <th className="text-left p-3">Today</th>
              <th className="text-left p-3">Last activity</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {tenants?.map((t) => (
              <tr key={t.id} className="border-t">
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    <BrandMark name={t.brandName} color={t.themePrimary} size="sm" avatarOnly />
                    {t.brandName}
                  </div>
                </td>
                <td className="p-3 font-mono text-xs">/{t.slug}</td>
                <td className="p-3">
                  <Badge variant={t.status === "active" ? "default" : "secondary"}>
                    {t.status}
                  </Badge>
                </td>
                <td className="p-3">{t.staffCount}</td>
                <td className="p-3">{t.checkInsToday}</td>
                <td className="p-3 text-muted-foreground">
                  {t.lastActivity ? new Date(t.lastActivity).toLocaleString() : "—"}
                </td>
                <td className="p-3 text-right">
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/super-admin/tenants/${t.id}`}>Edit</Link>
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

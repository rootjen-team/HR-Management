"use client";

import useSWR from "swr";
import { PageHeader } from "@/components/layout/page-header";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fetcher } from "@/lib/fetcher";
import { useState } from "react";

interface AuditRow {
  id: number;
  tenantId: string | null;
  userName: string | null;
  action: string;
  entity: string | null;
  entityId: string | null;
  details: string | null;
  createdAt: string;
}

export default function PlatformAuditPage() {
  const [tenantId, setTenantId] = useState("");
  const key = `/api/audit?scope=platform&limit=100${tenantId ? `&tenantId=${tenantId}` : ""}`;
  const { data: logs, isLoading } = useSWR<AuditRow[]>(key, fetcher);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Audit Logs"
        description="Cross-tenant filterable audit trail"
      />
      <div className="max-w-sm space-y-2">
        <Label>Filter by tenant ID (optional)</Label>
        <Input
          value={tenantId}
          onChange={(e) => setTenantId(e.target.value)}
          placeholder="uuid"
        />
      </div>
      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      <div className="rounded-lg border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left p-3">When</th>
              <th className="text-left p-3">Tenant</th>
              <th className="text-left p-3">User</th>
              <th className="text-left p-3">Action</th>
              <th className="text-left p-3">Details</th>
            </tr>
          </thead>
          <tbody>
            {logs?.map((log) => (
              <tr key={log.id} className="border-t">
                <td className="p-3 whitespace-nowrap">
                  {new Date(log.createdAt).toLocaleString()}
                </td>
                <td className="p-3 font-mono text-xs">{log.tenantId?.slice(0, 8) || "—"}</td>
                <td className="p-3">{log.userName || "—"}</td>
                <td className="p-3">{log.action}</td>
                <td className="p-3 max-w-md truncate">{log.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

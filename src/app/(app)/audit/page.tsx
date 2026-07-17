"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";

interface AuditEntry {
  id: number;
  userName?: string;
  action: string;
  entity?: string;
  entityId?: string;
  details?: string;
  ipAddress?: string;
  createdAt: string;
}

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/audit")
      .then((res) => res.json())
      .then(setLogs)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        title="Audit Logs"
        description="System activity and change history"
      />

      <Card>
        <CardHeader>
          <CardTitle>Recent Activity ({logs.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p>Loading...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2">Time</th>
                    <th className="text-left p-2">User</th>
                    <th className="text-left p-2">Action</th>
                    <th className="text-left p-2">Entity</th>
                    <th className="text-left p-2">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id} className="border-b">
                      <td className="p-2 whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                      <td className="p-2">{log.userName || "System"}</td>
                      <td className="p-2">
                        <span className="font-mono text-xs bg-muted px-2 py-1 rounded">
                          {log.action}
                        </span>
                      </td>
                      <td className="p-2">
                        {log.entity && (
                          <span className="text-muted-foreground">
                            {log.entity}
                            {log.entityId && ` #${log.entityId.slice(0, 8)}`}
                          </span>
                        )}
                      </td>
                      <td className="p-2 max-w-xs truncate">{log.details || "-"}</td>
                    </tr>
                  ))}
                  {logs.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-4 text-center text-muted-foreground">
                        No audit logs found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

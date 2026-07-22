"use client";

import { useEffect, useState } from "react";
import { Save, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import {
  ACTION_LABELS,
  DEFAULT_ROLE_PERMISSIONS,
  buildPermissionKey,
  type PermissionAction,
  type PermissionGroup,
  type RoleName,
} from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";

interface RolePermEntry {
  id: number;
  name: string;
  permissions: string[];
}

interface PermissionsData {
  groups: PermissionGroup[];
  rolePermissions: Record<string, RolePermEntry>;
}

export default function PermissionsPage() {
  const [data, setData] = useState<PermissionsData | null>(null);
  const [draft, setDraft] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchPermissions = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/permissions");
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load permissions");
        return;
      }
      setData(json);
      const initial: Record<string, string[]> = {};
      for (const [name, entry] of Object.entries(json.rolePermissions as Record<string, RolePermEntry>)) {
        initial[name] = [...(entry.permissions ?? [])];
      }
      setDraft(initial);
    } catch {
      setError("Failed to load permissions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchPermissions();
  }, []);

  const togglePermission = (role: string, key: string, checked: boolean) => {
    setDraft((prev) => {
      const current = prev[role] ?? [];
      return {
        ...prev,
        [role]: checked ? [...new Set([...current, key])] : current.filter((k) => k !== key),
      };
    });
  };

  const saveRole = async (role: string) => {
    const entry = data?.rolePermissions[role];
    if (!entry) return;
    setSaving(role);
    try {
      const res = await fetch("/api/permissions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roleId: entry.id, permissions: draft[role] ?? [] }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Error", description: json.error, variant: "destructive" });
        return;
      }
      toast({ title: "Saved", description: json.message || "Permissions updated" });
      await fetchPermissions();
    } finally {
      setSaving(null);
    }
  };

  const resetRole = (role: string) => {
    const defaults = DEFAULT_ROLE_PERMISSIONS[role as RoleName] ?? [];
    setDraft((prev) => ({ ...prev, [role]: [...defaults] }));
  };

  const isChecked = (role: string, key: string) => (draft[role] ?? []).includes(key);

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <LoadingSpinner useLogo label="Loading permissions..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <PageHeader title="Permissions" description="Manage role access" />
        <p className="text-destructive">{error || "Unavailable"}</p>
        <p className="text-sm text-muted-foreground">
          Prefer the Super Admin Roles console at /super-admin/roles for full role CRUD.
        </p>
      </div>
    );
  }

  const roleNames = Object.keys(data.rolePermissions);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Permissions"
        description="Edit Admin/Manager permission matrices for this tenant"
      />
      <div className="grid gap-6 lg:grid-cols-2">
        {roleNames.map((role) => (
          <Card key={role}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="capitalize">{role.replace("_", " ")}</CardTitle>
                <Badge variant="secondary" className="mt-1">
                  {draft[role]?.length ?? 0} permissions
                </Badge>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => resetRole(role)}>
                  <RotateCcw className="h-4 w-4 mr-1" />
                  Reset
                </Button>
                <Button size="sm" onClick={() => saveRole(role)} disabled={saving === role}>
                  <Save className="h-4 w-4 mr-1" />
                  {saving === role ? "Saving…" : "Save"}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {data.groups.map((group) => (
                <div key={group.key}>
                  <h3 className="text-sm font-medium mb-2">{group.label}</h3>
                  {group.features.map((feature) => (
                    <div key={feature.key} className="mb-3 rounded border p-3">
                      <p className="text-sm mb-2">{feature.label}</p>
                      <div className="flex flex-wrap gap-3">
                        {feature.actions.map((action) => {
                          const key = buildPermissionKey(feature.key, action as PermissionAction);
                          return (
                            <label key={key} className="flex items-center gap-2 text-sm">
                              <Checkbox
                                checked={isChecked(role, key)}
                                onCheckedChange={(c) => togglePermission(role, key, !!c)}
                              />
                              {ACTION_LABELS[action as PermissionAction]}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

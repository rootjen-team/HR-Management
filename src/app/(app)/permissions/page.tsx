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
  MANAGEABLE_ROLES,
  type PermissionAction,
  type PermissionGroup,
  type RoleName,
} from "@/lib/permissions";

interface PermissionsData {
  groups: PermissionGroup[];
  manageableRoles: RoleName[];
  rolePermissions: Record<RoleName, string[]>;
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
      for (const role of json.manageableRoles as RoleName[]) {
        initial[role] = [...(json.rolePermissions[role] ?? [])];
      }
      setDraft(initial);
    } catch {
      setError("Failed to load permissions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPermissions();
  }, []);

  const togglePermission = (role: RoleName, key: string, checked: boolean) => {
    setDraft((prev) => {
      const current = prev[role] ?? [];
      const next = checked
        ? [...new Set([...current, key])]
        : current.filter((p) => p !== key);
      return { ...prev, [role]: next };
    });
  };

  const saveRole = async (role: RoleName) => {
    setSaving(role);
    try {
      const res = await fetch("/api/permissions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, permissions: draft[role] ?? [] }),
      });
      const result = await res.json();
      if (!res.ok) {
        toast({ title: "Failed", description: result.error, variant: "destructive" });
        return;
      }
      toast({
        title: "Saved",
        description: result.message || `Permissions updated for ${role}`,
      });
      fetchPermissions();
    } catch {
      toast({ title: "Error", description: "Failed to save permissions", variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  const resetRole = (role: RoleName) => {
    setDraft((prev) => ({
      ...prev,
      [role]: [...(DEFAULT_ROLE_PERMISSIONS[role] ?? [])],
    }));
  };

  const isChecked = (role: RoleName, key: string) => (draft[role] ?? []).includes(key);

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <LoadingSpinner useLogo label="Loading permissions..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="text-center py-12">
        <p className="text-destructive mb-4">{error || "Unable to load permissions"}</p>
        <Button variant="outline" onClick={fetchPermissions}>Retry</Button>
      </div>
    );
  }

  const roleLabels: Record<string, string> = {
    admin: "Admin",
    manager: "Manager",
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Role Permissions</h1>
        <p className="text-muted-foreground">
          Control what Admin and Manager roles can view, create, edit, and delete.
          Changes apply after users log in again.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Permission Matrix</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[720px]">
            <thead>
              <tr className="border-b bg-muted/40">
                <th className="text-left p-3 font-semibold w-40">Group</th>
                <th className="text-left p-3 font-semibold w-44">Feature</th>
                <th className="text-left p-3 font-semibold w-24">Action</th>
                {data.manageableRoles.map((role) => (
                  <th key={role} className="text-center p-3 font-semibold min-w-[100px]">
                    <div className="flex flex-col items-center gap-1">
                      <Badge variant="secondary" className="capitalize">
                        {roleLabels[role] || role}
                      </Badge>
                      <div className="flex gap-1 mt-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => resetRole(role)}
                        >
                          <RotateCcw className="h-3 w-3 mr-1" />
                          Reset
                        </Button>
                        <Button
                          size="sm"
                          className="h-7 text-xs"
                          disabled={saving === role}
                          onClick={() => saveRole(role)}
                        >
                          <Save className="h-3 w-3 mr-1" />
                          {saving === role ? "Saving..." : "Save"}
                        </Button>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.groups.map((group) =>
                group.features.map((feature, featureIdx) =>
                  feature.actions.map((action, actionIdx) => {
                    const permKey = `${feature.key}:${action}`;
                    const isFirstInGroup = featureIdx === 0 && actionIdx === 0;
                    const isFirstInFeature = actionIdx === 0;
                    const rowSpan = feature.actions.length;

                    return (
                      <tr key={permKey} className="border-b hover:bg-muted/20">
                        {isFirstInGroup && (
                          <td
                            className="p-3 align-top font-medium text-muted-foreground bg-muted/10"
                            rowSpan={group.features.reduce((sum, f) => sum + f.actions.length, 0)}
                          >
                            {group.label}
                          </td>
                        )}
                        {isFirstInFeature && (
                          <td className="p-3 align-top font-medium" rowSpan={rowSpan}>
                            {feature.label}
                          </td>
                        )}
                        <td className="p-3 text-muted-foreground">
                          {ACTION_LABELS[action as PermissionAction]}
                        </td>
                        {data.manageableRoles.map((role) => (
                          <td key={`${role}-${permKey}`} className="p-3 text-center">
                            <div className="flex justify-center">
                              <Checkbox
                                checked={isChecked(role, permKey)}
                                onCheckedChange={(checked) =>
                                  togglePermission(role, permKey, checked === true)
                                }
                                aria-label={`${roleLabels[role]} ${feature.label} ${action}`}
                              />
                            </div>
                          </td>
                        ))}
                      </tr>
                    );
                  })
                )
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground">
            <strong>Super Admin</strong> always has full access and cannot be restricted.
            Sidebar menus, page routes, buttons, and API endpoints all respect these permissions.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

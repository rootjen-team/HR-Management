"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { Copy, Pencil, Plus, Search, ShieldCheck, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { fetcher } from "@/lib/fetcher";
import { toast } from "@/hooks/use-toast";
import { usePlatformCache } from "@/hooks/use-platform-cache";
import {
  PERMISSION_GROUPS,
  buildPermissionKey,
  ACTION_LABELS,
  type PermissionAction,
} from "@/lib/permissions";

interface RoleRow {
  id: number;
  name: string;
  description: string | null;
  tenantId: string | null;
  isSystemRole: boolean;
  jwtExpiryDays: number;
  permissions: string[];
}

interface TenantRow {
  id: string;
  brandName: string;
  slug: string;
}

const PLATFORM_SCOPE = "__platform__";
const EMPTY_ROLE = { name: "", description: "", tenantId: PLATFORM_SCOPE, jwtExpiryDays: "30" };

export default function RolesPage() {
  const { data: roles } = useSWR<RoleRow[]>("/api/roles", fetcher);
  const { data: tenants } = useSWR<TenantRow[]>("/api/tenants", fetcher);
  const { refreshAudit, refreshRoles, refreshUsers } = usePlatformCache();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [draft, setDraft] = useState<string[]>([]);
  const [draftExpiry, setDraftExpiry] = useState("30");
  const [scopeFilter, setScopeFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [newRole, setNewRole] = useState(EMPTY_ROLE);
  const [renameValue, setRenameValue] = useState("");
  const [deleteValue, setDeleteValue] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const selected = roles?.find((role) => role.id === selectedId) ?? null;

  useEffect(() => {
    if (selected) {
      setDraft([...selected.permissions]);
      setDraftExpiry(String(selected.jwtExpiryDays ?? 30));
    }
  }, [selected]);

  const tenantName = (tenantId: string | null) =>
    tenantId ? tenants?.find((tenant) => tenant.id === tenantId)?.brandName ?? "Unknown tenant" : "Platform";

  const visibleRoles = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (roles ?? [])
      .filter((role) => {
        if (scopeFilter === PLATFORM_SCOPE && role.tenantId !== null) return false;
        if (scopeFilter !== "all" && scopeFilter !== PLATFORM_SCOPE && role.tenantId !== scopeFilter) return false;
        return !query || role.name.toLowerCase().includes(query) || tenantName(role.tenantId).toLowerCase().includes(query);
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  // tenant names are intentionally part of the searchable directory.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roles, scopeFilter, search, tenants]);

  const toggle = (key: string, checked: boolean) => {
    setDraft((previous) => checked ? [...new Set([...previous, key])] : previous.filter((item) => item !== key));
  };

  const save = async () => {
    if (!selected) return;
    const expiry = parseInt(draftExpiry, 10);
    if (Number.isNaN(expiry) || expiry < 1 || expiry > 365) {
      toast({ title: "Invalid session expiry", description: "Enter a value between 1 and 365 days.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`/api/roles/${selected.id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ permissions: draft, jwtExpiryDays: expiry }),
      });
      const json = await response.json();
      if (!response.ok) {
        toast({ title: "Could not save role", description: json.error, variant: "destructive" });
        return;
      }
      toast({ title: "Permissions saved" });
      await Promise.all([refreshRoles(), refreshAudit()]);
    } finally { setSaving(false); }
  };

  const createRole = async () => {
    if (!newRole.name.trim()) {
      toast({ title: "Role name required", description: "Give the new role a name.", variant: "destructive" });
      return;
    }
    const expiry = parseInt(newRole.jwtExpiryDays, 10);
    if (Number.isNaN(expiry) || expiry < 1 || expiry > 365) {
      toast({ title: "Invalid session expiry", description: "Enter a value between 1 and 365 days.", variant: "destructive" });
      return;
    }
    setCreating(true);
    try {
      const response = await fetch("/api/roles", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newRole.name.trim(), description: newRole.description.trim() || undefined, permissions: [], tenantId: newRole.tenantId === PLATFORM_SCOPE ? null : newRole.tenantId, jwtExpiryDays: expiry }),
      });
      const json = await response.json();
      if (!response.ok) {
        toast({ title: "Could not create role", description: json.error, variant: "destructive" });
        return;
      }
      setNewRole(EMPTY_ROLE); setCreateOpen(false); await Promise.all([refreshRoles(), refreshAudit()]); setSelectedId(json.id);
      toast({ title: "Role created", description: "You can now configure its permissions." });
    } finally { setCreating(false); }
  };

  const renameRole = async () => {
    if (!selected || !renameValue.trim()) return;
    setRenaming(true);
    try {
      const response = await fetch(`/api/roles/${selected.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: renameValue.trim() }) });
      const json = await response.json();
      if (!response.ok) {
        toast({ title: "Could not rename role", description: json.error, variant: "destructive" });
        return;
      }
      setRenameOpen(false); await Promise.all([refreshRoles(), refreshUsers(), refreshAudit()]); toast({ title: "Role renamed" });
    } finally { setRenaming(false); }
  };

  const deleteRole = async () => {
    if (!selected) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/roles/${selected.id}`, { method: "DELETE" });
      const json = await response.json();
      if (!response.ok) {
        toast({ title: "Could not delete role", description: json.error, variant: "destructive" });
        return;
      }
      setDeleteOpen(false); setDeleteValue(""); setSelectedId(null); await Promise.all([refreshRoles(), refreshAudit()]); toast({ title: "Role deleted" });
    } finally { setDeleting(false); }
  };

  const cloneSelected = async () => {
    if (!selected) return;
    const response = await fetch(`/api/roles/${selected.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "clone", name: `${selected.name}_copy`, tenantId: selected.tenantId }) });
    const json = await response.json();
    if (!response.ok) { toast({ title: "Could not duplicate role", description: json.error, variant: "destructive" }); return; }
    await Promise.all([refreshRoles(), refreshAudit()]); setSelectedId(json.id); toast({ title: "Role duplicated" });
  };

  const canManageSelected = !!selected && selected.name !== "super_admin";
  const canDeleteSelected = !!selected && !selected.isSystemRole && selected.name !== "super_admin";

  return (
    <div className="space-y-6">
      <PageHeader title="Roles & Permissions" description="Manage access roles across your platform and tenants." />

      <div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Card className="flex min-h-[650px] flex-col overflow-hidden">
          <CardHeader className="space-y-4 border-b pb-4">
            <div className="flex items-center justify-between gap-3"><div><CardTitle className="text-base">Role directory</CardTitle><p className="mt-1 text-xs text-muted-foreground">{visibleRoles.length} of {(roles ?? []).length} roles</p></div><Button size="sm" onClick={() => setCreateOpen(true)}><Plus /> New role</Button></div>
            <div className="relative"><Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search roles or tenants" /></div>
            <Select value={scopeFilter} onValueChange={setScopeFilter}><SelectTrigger><SelectValue placeholder="Filter by scope" /></SelectTrigger><SelectContent><SelectItem value="all">All scopes</SelectItem><SelectItem value={PLATFORM_SCOPE}>Platform</SelectItem>{(tenants ?? []).map((tenant) => <SelectItem key={tenant.id} value={tenant.id}>{tenant.brandName}</SelectItem>)}</SelectContent></Select>
          </CardHeader>
          <CardContent className="min-h-0 flex-1 p-2">
            <div className="max-h-[570px] space-y-1 overflow-y-auto pr-1">
              {visibleRoles.map((role) => <button key={role.id} type="button" onClick={() => setSelectedId(role.id)} className={`w-full rounded-lg border px-3 py-3 text-left transition-colors ${selectedId === role.id ? "border-primary bg-primary/10" : "border-transparent hover:border-border hover:bg-accent/60"}`}><div className="flex items-center justify-between gap-3"><span className="truncate font-medium">{role.name}</span>{role.isSystemRole && <ShieldCheck className="h-4 w-4 shrink-0 text-muted-foreground" aria-label="System role" />}</div><div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"><span className="truncate">{tenantName(role.tenantId)}</span><span>·</span><span>{role.jwtExpiryDays}d session</span></div></button>)}
              {visibleRoles.length === 0 && <div className="px-4 py-12 text-center text-sm text-muted-foreground">No roles match this search.</div>}
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          {!selected ? <CardContent className="flex min-h-[650px] flex-col items-center justify-center text-center"><div className="mb-4 rounded-full bg-primary/10 p-4 text-primary"><ShieldCheck className="h-7 w-7" /></div><h2 className="font-semibold">Select a role to manage access</h2><p className="mt-2 max-w-sm text-sm text-muted-foreground">Choose a role from the directory to review its permissions, session policy, and scope.</p><Button className="mt-5" onClick={() => setCreateOpen(true)}><Plus /> Create role</Button></CardContent> : <><CardHeader className="gap-4 border-b sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><div className="flex items-center gap-2"><CardTitle className="truncate text-lg">{selected.name}</CardTitle>{selected.isSystemRole && <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">System role</span>}</div><p className="mt-1 text-sm text-muted-foreground">{tenantName(selected.tenantId)} scope · {selected.permissions.length} permissions enabled</p></div><div className="flex shrink-0 flex-wrap gap-2"><Button variant="outline" size="sm" onClick={cloneSelected}><Copy /> Duplicate</Button>{canManageSelected && <Button variant="outline" size="sm" onClick={() => { setRenameValue(selected.name); setRenameOpen(true); }}><Pencil /> Rename</Button>}{canDeleteSelected && <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => { setDeleteValue(""); setDeleteOpen(true); }}><Trash2 /> Delete</Button>}<Button size="sm" onClick={save} disabled={saving || !canManageSelected}>Save changes</Button></div></CardHeader>
          <CardContent className="space-y-6 pt-6">{!canManageSelected && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">Super Admin is system-protected and cannot be changed.</p>}{canManageSelected && <><section className="rounded-lg border bg-muted/20 p-4"><div className="max-w-sm space-y-2"><Label htmlFor="role-session-expiry">Session expiry (days)</Label><Input id="role-session-expiry" type="number" min={1} max={365} value={draftExpiry} onChange={(event) => setDraftExpiry(event.target.value)} /><p className="text-xs text-muted-foreground">Users with this role will need to sign in again after this period.</p></div></section><section><div className="mb-4"><h2 className="font-semibold">Permissions</h2><p className="text-sm text-muted-foreground">Choose the actions this role can perform.</p></div><div className="space-y-6">{PERMISSION_GROUPS.map((group) => <div key={group.key}><h3 className="mb-2 text-sm font-semibold">{group.label}</h3><div className="grid gap-3 lg:grid-cols-2">{group.features.map((feature) => <div key={feature.key} className="rounded-lg border p-4"><p className="mb-3 text-sm font-medium">{feature.label}</p><div className="flex flex-wrap gap-x-4 gap-y-3">{feature.actions.map((action) => { const key = buildPermissionKey(feature.key, action as PermissionAction); return <label key={key} className="flex items-center gap-2 text-sm"><Checkbox checked={draft.includes(key)} onCheckedChange={(checked) => toggle(key, !!checked)} />{ACTION_LABELS[action as PermissionAction]}</label>; })}</div></div>)}</div></div>)}</div></section></>}</CardContent></>}
        </Card>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}><DialogContent><DialogHeader><DialogTitle>Create a new role</DialogTitle><DialogDescription>Create the role first, then configure its permissions in the editor.</DialogDescription></DialogHeader><div className="space-y-4"><div className="space-y-2"><Label htmlFor="new-role-name">Role name</Label><Input id="new-role-name" value={newRole.name} onChange={(event) => setNewRole((role) => ({ ...role, name: event.target.value }))} placeholder="e.g. Regional manager" autoFocus /></div><div className="space-y-2"><Label htmlFor="new-role-description">Description <span className="text-muted-foreground">(optional)</span></Label><Input id="new-role-description" value={newRole.description} onChange={(event) => setNewRole((role) => ({ ...role, description: event.target.value }))} placeholder="What is this role for?" /></div><div className="space-y-2"><Label>Scope</Label><Select value={newRole.tenantId} onValueChange={(value) => setNewRole((role) => ({ ...role, tenantId: value }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value={PLATFORM_SCOPE}>Platform</SelectItem>{(tenants ?? []).map((tenant) => <SelectItem key={tenant.id} value={tenant.id}>{tenant.brandName}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label htmlFor="new-role-expiry">Session expiry (days)</Label><Input id="new-role-expiry" type="number" min={1} max={365} value={newRole.jwtExpiryDays} onChange={(event) => setNewRole((role) => ({ ...role, jwtExpiryDays: event.target.value }))} /></div></div><DialogFooter><Button variant="outline" onClick={() => setCreateOpen(false)} disabled={creating}>Cancel</Button><Button onClick={createRole} disabled={creating}>{creating ? "Creating..." : "Create role"}</Button></DialogFooter></DialogContent></Dialog>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}><DialogContent><DialogHeader><DialogTitle>Rename role</DialogTitle><DialogDescription>Choose a clear, unique name within the {selected ? tenantName(selected.tenantId) : ""} scope.</DialogDescription></DialogHeader><div className="space-y-2"><Label htmlFor="rename-role">Role name</Label><Input id="rename-role" value={renameValue} onChange={(event) => setRenameValue(event.target.value)} autoFocus /></div><DialogFooter><Button variant="outline" onClick={() => setRenameOpen(false)} disabled={renaming}>Cancel</Button><Button onClick={renameRole} disabled={renaming || !renameValue.trim() || renameValue.trim() === selected?.name}>{renaming ? "Renaming..." : "Rename role"}</Button></DialogFooter></DialogContent></Dialog>

      <ConfirmDialog open={deleteOpen} onOpenChange={setDeleteOpen} title="Delete this role?" description={`This permanently deletes ${selected?.name ?? "this role"} and its permissions. Type the role name to confirm.`} confirmLabel="Delete role" variant="destructive" loading={deleting} confirmDisabled={deleteValue !== selected?.name} onConfirm={deleteRole}><div className="space-y-2"><Label htmlFor="delete-role-confirmation">Type <span className="font-semibold text-foreground">{selected?.name}</span> to confirm</Label><Input id="delete-role-confirmation" value={deleteValue} onChange={(event) => setDeleteValue(event.target.value)} autoComplete="off" /></div></ConfirmDialog>
    </div>
  );
}

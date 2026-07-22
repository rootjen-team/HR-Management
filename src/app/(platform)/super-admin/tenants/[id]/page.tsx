"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import useSWR from "swr";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { fetcher } from "@/lib/fetcher";
import { toast } from "@/hooks/use-toast";
import { BrandMark } from "@/components/brand/brand-mark";
import { OperationalSettingsForm } from "@/components/settings/operational-settings-form";
import { formatDate } from "@/lib/utils";
import { usePlatformCache } from "@/hooks/use-platform-cache";

interface TenantDetail {
  id: string;
  name: string;
  brandName: string;
  slug: string;
  mobile: string | null;
  address: string | null;
  themePrimary: string;
  themeSecondary: string;
  status: "active" | "suspended" | "trial";
  logoUrl: string | null;
  staffCount?: number;
  checkInsToday?: number;
  volumeTrend?: Array<{ date: string; checkIns: number }>;
}

interface TenantRole {
  id: number;
  name: string;
  description: string | null;
}

interface TenantUser {
  id: string;
  email: string;
  fullName: string;
  roleName: string;
  mustChangePassword: boolean;
  isActive: boolean;
  createdAt: string;
}

interface TenantSection {
  id: number;
  name: string;
  description: string | null;
  isActive: boolean;
}

export default function TenantDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const { data } = useSWR<TenantDetail>(`/api/tenants/${id}`, fetcher);
  const { data: analytics } = useSWR(`/api/tenants/${id}/analytics`, fetcher);
  const {
    data: tenantUsers,
    error: usersError,
  } = useSWR<TenantUser[]>(`/api/users?tenantId=${encodeURIComponent(id)}`, fetcher);
  const { data: tenantRoles } = useSWR<TenantRole[]>(
    `/api/roles?tenantId=${encodeURIComponent(id)}`,
    fetcher
  );
  const { data: tenantSections, mutate: mutateSections } = useSWR<TenantSection[]>(
    `/api/sections?tenantId=${encodeURIComponent(id)}`,
    fetcher
  );
  const [form, setForm] = useState<Partial<TenantDetail>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showUserForm, setShowUserForm] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [sectionName, setSectionName] = useState("");
  const [sectionDescription, setSectionDescription] = useState("");
  const [creatingSection, setCreatingSection] = useState(false);
  const [editingSection, setEditingSection] = useState<TenantSection | null>(null);
  const [savingSection, setSavingSection] = useState(false);
  const [userForm, setUserForm] = useState({
    fullName: "",
    email: "",
    password: "",
    roleId: "",
  });
  const { refreshAudit, refreshTenants, refreshUsers } = usePlatformCache();

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/tenants/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          brandName: form.brandName,
          mobile: form.mobile,
          address: form.address,
          themePrimary: form.themePrimary,
          themeSecondary: form.themeSecondary,
          status: form.status,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Error", description: json.error, variant: "destructive" });
        return;
      }
      toast({ title: "Saved" });
      await Promise.all([refreshTenants(), refreshAudit()]);
    } finally {
      setSaving(false);
    }
  };

  const uploadLogo = async (file: File) => {
    setUploading(true);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("assetType", "logo");
      const res = await fetch(`/api/tenants/${id}/assets`, { method: "POST", body });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Upload failed", description: json.error, variant: "destructive" });
        return;
      }
      toast({ title: "Logo updated" });
      await Promise.all([refreshTenants(), refreshAudit()]);
    } finally {
      setUploading(false);
    }
  };

  const createUser = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!userForm.roleId) {
      toast({ title: "Role required", description: "Select a role for this user.", variant: "destructive" });
      return;
    }

    setCreatingUser(true);
    try {
      const res = await fetch(`/api/users?tenantId=${encodeURIComponent(id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: userForm.fullName,
          email: userForm.email,
          password: userForm.password,
          roleId: Number(userForm.roleId),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: "Could not create user",
          description: json.error || "Please check the details and try again.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "User created",
        description: "The user must change their temporary password after signing in.",
      });
      setUserForm({ fullName: "", email: "", password: "", roleId: "" });
      setShowUserForm(false);
      await Promise.all([refreshUsers(), refreshTenants(), refreshAudit()]);
    } catch {
      toast({
        title: "Could not create user",
        description: "Please check your connection and try again.",
        variant: "destructive",
      });
    } finally {
      setCreatingUser(false);
    }
  };

  const createSection = async () => {
    if (!sectionName.trim()) {
      toast({ title: "Section name required", variant: "destructive" });
      return;
    }

    setCreatingSection(true);
    try {
      const response = await fetch(`/api/sections?tenantId=${encodeURIComponent(id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: sectionName.trim(),
          description: sectionDescription.trim() || undefined,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        toast({ title: "Could not create section", description: result.error, variant: "destructive" });
        return;
      }

      setSectionName("");
      setSectionDescription("");
      await Promise.all([mutateSections(), refreshAudit()]);
      toast({ title: "Section created", description: "It is now available when adding staff for this tenant." });
    } finally {
      setCreatingSection(false);
    }
  };

  const updateSection = async () => {
    if (!editingSection || !editingSection.name.trim()) {
      toast({ title: "Section name required", variant: "destructive" });
      return;
    }

    setSavingSection(true);
    try {
      const response = await fetch(`/api/sections?tenantId=${encodeURIComponent(id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingSection.id,
          name: editingSection.name.trim(),
          description: editingSection.description || undefined,
          isActive: editingSection.isActive,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        toast({ title: "Could not update section", description: result.error, variant: "destructive" });
        return;
      }

      setEditingSection(null);
      await Promise.all([mutateSections(), refreshAudit()]);
      toast({ title: "Section updated" });
    } finally {
      setSavingSection(false);
    }
  };

  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader title={data.brandName} description={`/${data.slug}`} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Staff</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold">
            {(analytics as { staffCount?: number })?.staffCount ?? "—"}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Check-ins today</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold">
            {(analytics as { checkInsToday?: number })?.checkInsToday ?? "—"}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Status</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold capitalize">{data.status}</CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Users ({tenantUsers?.length ?? 0})</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              Create login accounts for this tenant and assign their roles.
            </p>
          </div>
          <Button
            type="button"
            variant={showUserForm ? "outline" : "default"}
            onClick={() => setShowUserForm((current) => !current)}
          >
            {showUserForm ? "Cancel" : "Create user"}
          </Button>
        </CardHeader>
        <CardContent className="space-y-5">
          {showUserForm && (
            <form onSubmit={createUser} className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="user-full-name">Full name</Label>
                <Input
                  id="user-full-name"
                  required
                  value={userForm.fullName}
                  onChange={(event) =>
                    setUserForm((current) => ({ ...current, fullName: event.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="user-email">Email (login username)</Label>
                <Input
                  id="user-email"
                  type="email"
                  required
                  autoComplete="off"
                  value={userForm.email}
                  onChange={(event) =>
                    setUserForm((current) => ({ ...current, email: event.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Role</Label>
                <Select
                  value={userForm.roleId}
                  onValueChange={(roleId) =>
                    setUserForm((current) => ({ ...current, roleId }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a role" />
                  </SelectTrigger>
                  <SelectContent>
                    {(tenantRoles ?? []).map((role) => (
                      <SelectItem key={role.id} value={String(role.id)}>
                        {role.name.replaceAll("_", " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="user-password">Temporary password</Label>
                <Input
                  id="user-password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={userForm.password}
                  onChange={(event) =>
                    setUserForm((current) => ({ ...current, password: event.target.value }))
                  }
                />
                <p className="text-xs text-muted-foreground">At least 8 characters.</p>
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={creatingUser || !tenantRoles?.length}>
                  {creatingUser ? "Creating…" : "Create user"}
                </Button>
              </div>
            </form>
          )}

          {usersError ? (
            <p className="text-sm text-destructive">Could not load this tenant&apos;s users.</p>
          ) : !tenantUsers ? (
            <p className="text-sm text-muted-foreground">Loading users…</p>
          ) : tenantUsers.length === 0 ? (
            <p className="text-sm text-muted-foreground">No users have been created for this tenant.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="p-2 text-left">Name</th>
                    <th className="p-2 text-left">Email</th>
                    <th className="p-2 text-left">Role</th>
                    <th className="p-2 text-left">Status</th>
                    <th className="p-2 text-left">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {tenantUsers.map((tenantUser) => (
                    <tr key={tenantUser.id} className="border-b last:border-0">
                      <td className="p-2">{tenantUser.fullName}</td>
                      <td className="p-2">{tenantUser.email}</td>
                      <td className="p-2">
                        <Badge variant="secondary" className="capitalize">
                          {tenantUser.roleName.replaceAll("_", " ")}
                        </Badge>
                      </td>
                      <td className="p-2">
                        <Badge variant={tenantUser.isActive ? "success" : "destructive"}>
                          {tenantUser.isActive ? "Active" : "Inactive"}
                        </Badge>
                        {tenantUser.mustChangePassword && (
                          <Badge variant="warning" className="ml-1">
                            Password change required
                          </Badge>
                        )}
                      </td>
                      <td className="p-2">{formatDate(tenantUser.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Staff Sections</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Add sections for this tenant. They will be available when its admins add staff.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 rounded-lg border p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <div className="space-y-2">
              <Label htmlFor="tenant-section-name">Section name</Label>
              <Input id="tenant-section-name" value={sectionName} onChange={(event) => setSectionName(event.target.value)} placeholder="e.g. Front of house" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tenant-section-description">Description <span className="text-muted-foreground">(optional)</span></Label>
              <Input id="tenant-section-description" value={sectionDescription} onChange={(event) => setSectionDescription(event.target.value)} placeholder="What does this section cover?" />
            </div>
            <Button type="button" className="self-end" onClick={createSection} disabled={creatingSection}>
              {creatingSection ? "Adding…" : "Add section"}
            </Button>
          </div>
          {!tenantSections ? (
            <p className="text-sm text-muted-foreground">Loading sections…</p>
          ) : tenantSections.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sections have been added for this tenant.</p>
          ) : (
            <div className="space-y-2">
              {tenantSections.map((section) => (
                <div key={section.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2"><p className="font-medium">{section.name}</p><span className={`h-2.5 w-2.5 rounded-full ${section.isActive ? "bg-green-500" : "bg-orange-500"}`} title={section.isActive ? "Active" : "Inactive"} aria-label={section.isActive ? "Active" : "Inactive"} /></div>
                    {section.description && <p className="text-xs text-muted-foreground">{section.description}</p>}
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={() => setEditingSection({ ...section })}>Edit</Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!editingSection} onOpenChange={(open) => !open && setEditingSection(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit section</DialogTitle>
            <DialogDescription>Update this tenant&apos;s section name, description, or availability.</DialogDescription>
          </DialogHeader>
          {editingSection && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-section-name">Section name</Label>
                <Input id="edit-section-name" value={editingSection.name} onChange={(event) => setEditingSection((section) => section ? { ...section, name: event.target.value } : section)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-section-description">Description <span className="text-muted-foreground">(optional)</span></Label>
                <Textarea id="edit-section-description" value={editingSection.description ?? ""} onChange={(event) => setEditingSection((section) => section ? { ...section, description: event.target.value } : section)} rows={3} />
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={editingSection.isActive ? "active" : "inactive"} onValueChange={(value) => setEditingSection((section) => section ? { ...section, isActive: value === "active" } : section)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="inactive">Inactive</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditingSection(null)} disabled={savingSection}>Cancel</Button>
            <Button type="button" onClick={updateSection} disabled={savingSection}>{savingSection ? "Saving…" : "Save section"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader>
          <CardTitle>Operational Settings</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Timezone, checkout duration, and grace period for this tenant only.
          </p>
        </CardHeader>
        <CardContent>
          <OperationalSettingsForm tenantId={id} canEdit />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Branding</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <BrandMark
            name={form.brandName || data.brandName}
            logoUrl={data.logoUrl}
            color={form.themePrimary || data.themePrimary}
            size="md"
          />
          <div>
            <Label>Logo (1:1, PNG/JPG/WebP, max 2MB)</Label>
            <Input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={uploading}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void uploadLogo(f);
              }}
            />
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Organization name</Label>
            <Input
              value={form.name || ""}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label>Brand name</Label>
            <Input
              value={form.brandName || ""}
              onChange={(e) => setForm((f) => ({ ...f, brandName: e.target.value }))}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label>Mobile</Label>
          <Input
            value={form.mobile || ""}
            onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))}
          />
        </div>
        <div className="space-y-2">
          <Label>Address</Label>
          <Textarea
            value={form.address || ""}
            onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label>Primary</Label>
            <Input
              type="color"
              value={form.themePrimary || "#16a34a"}
              onChange={(e) => setForm((f) => ({ ...f, themePrimary: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label>Secondary</Label>
            <Input
              type="color"
              value={form.themeSecondary || "#14532d"}
              onChange={(e) => setForm((f) => ({ ...f, themeSecondary: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label>Status</Label>
            <Select
              value={form.status || "active"}
              onValueChange={(v) =>
                setForm((f) => ({ ...f, status: v as TenantDetail["status"] }))
              }
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="trial">Trial</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
      </div>
    </div>
  );
}

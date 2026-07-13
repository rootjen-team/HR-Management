"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, QrCode, Pencil, Trash2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/hooks/use-permissions";

interface StaffMember {
  id: string;
  employeeNo: string;
  firstName?: string;
  lastName?: string;
  fullName: string;
  mobile?: string;
  nic?: string;
  sectionName?: string;
  shiftLabel?: string;
  status: string;
}

type StaffAction = "deactivate" | "restore";

interface PendingAction {
  id: string;
  name: string;
  action: StaffAction;
}

export default function StaffPage() {
  const { can, loading: permLoading } = usePermissions();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchStaff = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (statusFilter !== "all") params.set("status", statusFilter);

      const res = await fetch(`/api/staff?${params}`);
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to fetch staff");
        setStaff([]);
        return;
      }

      setStaff(Array.isArray(data) ? data : []);
    } catch {
      setError("Failed to fetch staff - please check your connection");
      setStaff([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStaff();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter]);

  const openConfirm = (id: string, name: string, action: StaffAction) => {
    setPendingAction({ id, name, action });
  };

  const handleConfirmAction = async () => {
    if (!pendingAction) return;

    setActionLoading(true);
    try {
      const res =
        pendingAction.action === "deactivate"
          ? await fetch(`/api/staff/${pendingAction.id}`, { method: "DELETE" })
          : await fetch(`/api/staff/${pendingAction.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "restore" }),
            });

      const result = await res.json().catch(() => ({}));

      if (!res.ok) {
        toast({
          title: "Failed",
          description: result.error || `Could not ${pendingAction.action} staff`,
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description:
          pendingAction.action === "deactivate"
            ? `${pendingAction.name} deactivated`
            : `${pendingAction.name} restored`,
      });
      setPendingAction(null);
      fetchStaff();
    } catch {
      toast({ title: "Error", description: "Something went wrong", variant: "destructive" });
    } finally {
      setActionLoading(false);
    }
  };

  const displayName = (member: StaffMember) =>
    member.firstName && member.lastName
      ? `${member.firstName} ${member.lastName}`
      : member.fullName;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Staff Management</h1>
          <p className="text-muted-foreground">Manage employee records and QR codes</p>
        </div>
        {can("staff:create") && (
          <Link href="/staff/new">
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Staff
            </Button>
          </Link>
        )}
      </div>

      <div className="flex gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, employee no..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Staff List ({staff.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading || permLoading ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner useLogo label="Loading staff..." />
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <p className="text-destructive mb-4">{error}</p>
              <Button variant="outline" onClick={fetchStaff}>Retry</Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2">Emp No</th>
                    <th className="text-left p-2">First Name</th>
                    <th className="text-left p-2">Last Name</th>
                    <th className="text-left p-2">Mobile</th>
                    <th className="text-left p-2">NIC</th>
                    <th className="text-left p-2">Section</th>
                    <th className="text-left p-2">Shift</th>
                    <th className="text-left p-2">Status</th>
                    <th className="text-left p-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {staff.map((s) => {
                    const isInactive = s.status === "inactive";
                    return (
                      <tr
                        key={s.id}
                        className={cn(
                          "border-b transition-colors",
                          isInactive && "bg-muted/30 opacity-60"
                        )}
                      >
                        <td className="p-2">{s.employeeNo}</td>
                        <td className="p-2">{s.firstName || s.fullName?.split(" ")[0] || "-"}</td>
                        <td className="p-2">{s.lastName || s.fullName?.split(" ").slice(1).join(" ") || "-"}</td>
                        <td className="p-2">{s.mobile || "-"}</td>
                        <td className="p-2">{s.nic || "-"}</td>
                        <td className="p-2">{s.sectionName || "-"}</td>
                        <td className="p-2">{s.shiftLabel || "-"}</td>
                        <td className="p-2">
                          <Badge variant={s.status === "active" ? "success" : "secondary"}>
                            {s.status}
                          </Badge>
                        </td>
                        <td className="p-2">
                          <div className="flex gap-1">
                            {can("staff:view") && (
                              <Link href={`/staff/${s.id}`}>
                                <Button variant="ghost" size="icon">
                                  <QrCode className="h-4 w-4" />
                                </Button>
                              </Link>
                            )}
                            {can("staff:edit") && (
                              <Link href={`/staff/${s.id}/edit`}>
                                <Button variant="ghost" size="icon">
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              </Link>
                            )}
                            {can("staff:delete") && (
                              s.status === "active" ? (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => openConfirm(s.id, displayName(s), "deactivate")}
                                >
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              ) : (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => openConfirm(s.id, displayName(s), "restore")}
                                  title="Restore staff"
                                >
                                  <RotateCcw className="h-4 w-4 text-green-600" />
                                </Button>
                              )
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {staff.length === 0 && (
                    <tr>
                      <td colSpan={9} className="p-4 text-center text-muted-foreground">
                        No staff found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!pendingAction}
        onOpenChange={(open) => !open && setPendingAction(null)}
        title={pendingAction?.action === "restore" ? "Restore Staff Member" : "Deactivate Staff Member"}
        description={
          pendingAction?.action === "restore"
            ? `Restore ${pendingAction?.name} to active status? They will be able to use QR attendance again.`
            : `Deactivate ${pendingAction?.name}? They will no longer appear in active staff lists or QR scanning.`
        }
        confirmLabel={pendingAction?.action === "restore" ? "Restore" : "Deactivate"}
        variant={pendingAction?.action === "restore" ? "success" : "destructive"}
        loading={actionLoading}
        onConfirm={handleConfirmAction}
      />
    </div>
  );
}

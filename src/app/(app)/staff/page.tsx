"use client";

import { useEffect, useState, type ReactNode } from "react";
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
import { PageHeader } from "@/components/layout/page-header";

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

  const firstName = (member: StaffMember) =>
    member.firstName || member.fullName?.split(" ")[0] || "-";

  const lastName = (member: StaffMember) =>
    member.lastName || member.fullName?.split(" ").slice(1).join(" ") || "-";

  const staffViewHref = (id: string) => `/staff/${id}`;

  const StaffViewLink = ({
    id,
    children,
    className,
  }: {
    id: string;
    children: ReactNode;
    className?: string;
  }) => {
    if (!can("staff:view")) {
      return <span className={className}>{children}</span>;
    }

    return (
      <Link
        href={staffViewHref(id)}
        className={cn(
          "cursor-pointer font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-sm",
          className
        )}
      >
        {children}
      </Link>
    );
  };

  const StaffRowActions = ({ member }: { member: StaffMember }) => (
    <div className="flex shrink-0 gap-1">
      {can("staff:view") && (
        <Link href={staffViewHref(member.id)} title="View QR">
          <Button variant="outline" size="icon" className="h-8 w-8 border-primary/40">
            <QrCode className="h-4 w-4" />
          </Button>
        </Link>
      )}
      {can("staff:edit") && (
        <Link href={`/staff/${member.id}/edit`} title="Edit staff">
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <Pencil className="h-4 w-4" />
          </Button>
        </Link>
      )}
      {can("staff:delete") &&
        (member.status === "active" ? (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            title="Deactivate staff"
            onClick={() => openConfirm(member.id, displayName(member), "deactivate")}
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            title="Restore staff"
            onClick={() => openConfirm(member.id, displayName(member), "restore")}
          >
            <RotateCcw className="h-4 w-4 text-green-600" />
          </Button>
        ))}
    </div>
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        title="Staff Management"
        description="Manage employee records and QR codes"
      >
        {can("staff:create") && (
          <Link href="/staff/new" className="w-full sm:w-auto">
            <Button className="w-full sm:w-auto">
              <Plus className="h-4 w-4 mr-2" />
              Add Staff
            </Button>
          </Link>
        )}
      </PageHeader>

      <div className="flex flex-col gap-3 sm:flex-row sm:gap-4">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, employee no..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-40">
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
            <>
              <div className="space-y-3 md:hidden">
                {staff.map((s) => {
                  const isInactive = s.status === "inactive";
                  return (
                    <div
                      key={s.id}
                      className={cn(
                        "rounded-lg border p-3 space-y-3",
                        isInactive && "bg-muted/30 opacity-60"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <StaffViewLink id={s.id} className="block truncate text-base">
                            {displayName(s)}
                          </StaffViewLink>
                          <StaffViewLink id={s.id} className="text-sm text-muted-foreground hover:text-primary">
                            {s.employeeNo}
                          </StaffViewLink>
                        </div>
                        <Badge variant={s.status === "active" ? "success" : "secondary"}>
                          {s.status}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                        <div>
                          <span className="text-muted-foreground">Section</span>
                          <p className="truncate">{s.sectionName || "-"}</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Shift</span>
                          <p className="truncate">{s.shiftLabel || "-"}</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Mobile</span>
                          <p className="truncate">{s.mobile || "-"}</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground">NIC</span>
                          <p className="truncate">{s.nic || "-"}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-end border-t pt-3">
                        <StaffRowActions member={s} />
                      </div>
                    </div>
                  );
                })}
                {staff.length === 0 && (
                  <p className="py-8 text-center text-muted-foreground">No staff found</p>
                )}
              </div>

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[900px] text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="text-left p-2">Emp No</th>
                      <th className="text-left p-2">First Name</th>
                      <th className="text-left p-2">Last Name</th>
                      <th className="text-left p-2">Mobile</th>
                      <th className="text-left p-2">NIC</th>
                      <th className="text-left p-2">Section</th>
                      <th className="text-left p-2">Shift</th>
                      <th className="text-left p-2">Status</th>
                      <th className="table-actions-header text-left">Actions</th>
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
                          <td className="p-2">
                            <StaffViewLink id={s.id}>{s.employeeNo}</StaffViewLink>
                          </td>
                          <td className="p-2">
                            <StaffViewLink id={s.id}>{firstName(s)}</StaffViewLink>
                          </td>
                          <td className="p-2">
                            <StaffViewLink id={s.id}>{lastName(s)}</StaffViewLink>
                          </td>
                          <td className="p-2">{s.mobile || "-"}</td>
                          <td className="p-2">{s.nic || "-"}</td>
                          <td className="p-2">{s.sectionName || "-"}</td>
                          <td className="p-2">{s.shiftLabel || "-"}</td>
                          <td className="p-2">
                            <Badge variant={s.status === "active" ? "success" : "secondary"}>
                              {s.status}
                            </Badge>
                          </td>
                          <td className={cn("table-actions-cell", isInactive && "bg-muted/30")}>
                            <StaffRowActions member={s} />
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
            </>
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

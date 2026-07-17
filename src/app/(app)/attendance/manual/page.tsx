"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { manualAttendanceSchema, type ManualAttendanceInput } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { getTodayDate } from "@/lib/utils";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { PageHeader } from "@/components/layout/page-header";
import { usePermissions } from "@/hooks/use-permissions";

interface StaffOption {
  id: string;
  employeeNo: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
}

export default function ManualAttendancePage() {
  const { can, loading: permLoading } = usePermissions();
  const canCreate = can("attendance_manual:create");
  const canView = can("attendance_manual:view");
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchingStaff, setFetchingStaff] = useState(true);
  const [staffError, setStaffError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<ManualAttendanceInput>({
    resolver: zodResolver(manualAttendanceSchema),
    defaultValues: {
      date: getTodayDate(),
      type: "check_in",
    },
  });

  useEffect(() => {
    if (!canView) return;
    setFetchingStaff(true);
    fetch("/api/staff?status=active")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setStaffList(data);
          setStaffError(null);
        } else {
          setStaffList([]);
          setStaffError(data.error || "Failed to load staff list");
        }
      })
      .catch(() => {
        setStaffList([]);
        setStaffError("Failed to load staff list");
      })
      .finally(() => setFetchingStaff(false));
  }, [canView]);

  const onSubmit = async (data: ManualAttendanceInput) => {
    if (!canCreate) {
      toast({
        title: "Forbidden",
        description: "You cannot create manual entries",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/attendance/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const result = await res.json();

      if (!res.ok) {
        toast({ title: "Failed", description: result.error, variant: "destructive" });
        return;
      }

      toast({ title: "Success", description: result.message });
      reset({ date: getTodayDate(), type: "check_in", staffId: "", time: "", reason: "" });
    } catch {
      toast({ title: "Error", description: "Something went wrong", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (permLoading) {
    return (
      <div className="flex justify-center py-24">
        <LoadingSpinner useLogo label="Loading..." />
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="space-y-4 sm:space-y-6 max-w-xl">
        <PageHeader title="Manual Attendance" description="Record manual check-in/check-out entries" />
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            You do not have permission to access manual attendance entry.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 max-w-xl">
      <PageHeader
        title="Manual Attendance"
        description="Record manual check-in/check-out entries"
      />

      <Card>
        <CardHeader>
          <CardTitle>Manual Entry</CardTitle>
          {!canCreate && (
            <p className="text-sm text-muted-foreground">View only — you cannot submit entries</p>
          )}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label>Staff Member</Label>
              {fetchingStaff ? (
                <div className="flex items-center gap-2 py-2">
                  <LoadingSpinner size="sm" />
                  <span className="text-sm text-muted-foreground">Loading staff...</span>
                </div>
              ) : staffError ? (
                <p className="text-sm text-destructive">{staffError}</p>
              ) : (
                <Select
                  onValueChange={(v) => setValue("staffId", v)}
                  value={watch("staffId")}
                  disabled={!canCreate}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select staff" />
                  </SelectTrigger>
                  <SelectContent>
                    {staffList.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.employeeNo} -{" "}
                        {s.firstName && s.lastName ? `${s.firstName} ${s.lastName}` : s.fullName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {errors.staffId && <p className="text-sm text-destructive">{errors.staffId.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="date">Date</Label>
                <Input id="date" type="date" {...register("date")} disabled={!canCreate} />
                {errors.date && <p className="text-sm text-destructive">{errors.date.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="time">Time</Label>
                <Input id="time" type="time" {...register("time")} disabled={!canCreate} />
                {errors.time && <p className="text-sm text-destructive">{errors.time.message}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Type</Label>
              <Select
                onValueChange={(v) => setValue("type", v as "check_in" | "check_out")}
                value={watch("type")}
                disabled={!canCreate}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="check_in">Check In</SelectItem>
                  <SelectItem value="check_out">Check Out</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="reason">Reason</Label>
              <Textarea
                id="reason"
                {...register("reason")}
                placeholder="Reason for manual entry"
                disabled={!canCreate}
              />
              {errors.reason && <p className="text-sm text-destructive">{errors.reason.message}</p>}
            </div>

            {canCreate && (
              <Button type="submit" disabled={loading}>
                {loading ? "Saving..." : "Save Entry"}
              </Button>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { staffSchema, type StaffInput } from "@/lib/validations";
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
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { formatShiftInterval } from "@/lib/time-utils";

interface Section {
  id: number;
  name: string;
}

interface Shift {
  id: number;
  name: string;
  startTime: string;
  endTime: string;
}

export function StaffForm({ staffId }: { staffId?: string }) {
  const router = useRouter();
  const [sections, setSections] = useState<Section[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(!!staffId);
  const [employeeNo, setEmployeeNo] = useState("");

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<StaffInput>({
    resolver: zodResolver(staffSchema),
    defaultValues: { status: "active" },
  });

  const gender = watch("gender");

  useEffect(() => {
    setFetching(true);
    Promise.all([
      fetch("/api/sections").then((r) => r.json()),
      fetch("/api/shifts").then((r) => r.json()),
      staffId
        ? fetch(`/api/staff/${staffId}`).then((r) => r.json())
        : fetch("/api/staff?nextEmployeeNo=true").then((r) => r.json()),
    ])
      .then(([secs, shfts, staffData]) => {
        if (Array.isArray(secs)) setSections(secs);
        if (Array.isArray(shfts)) setShifts(shfts);

        if (staffId && staffData?.id) {
          setEmployeeNo(staffData.employeeNo);
          setValue("firstName", staffData.firstName || staffData.fullName?.split(" ")[0] || "");
          setValue("lastName", staffData.lastName || staffData.fullName?.split(" ").slice(1).join(" ") || "");
          setValue("mobile", staffData.mobile || "");
          setValue("nic", staffData.nic || "");
          setValue("gender", staffData.gender);
          setValue("sectionId", staffData.sectionId);
          setValue("designation", staffData.designation || "");
          setValue("defaultShiftId", staffData.defaultShiftId);
          setValue("status", staffData.status);
          setValue("notes", staffData.notes || "");
        } else if (staffData?.employeeNo) {
          setEmployeeNo(staffData.employeeNo);
        }
      })
      .catch(() => toast({ title: "Error", description: "Failed to load form data", variant: "destructive" }))
      .finally(() => setFetching(false));
  }, [staffId, setValue]);

  const onSubmit = async (data: StaffInput) => {
    setLoading(true);
    try {
      const url = staffId ? `/api/staff/${staffId}` : "/api/staff";
      const method = staffId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const result = await res.json();

      if (!res.ok) {
        toast({ title: "Failed", description: result.error || "Could not save staff", variant: "destructive" });
        return;
      }

      toast({ title: "Success", description: staffId ? "Staff updated" : `Staff created (${result.employeeNo})` });
      router.push(staffId ? `/staff/${staffId}` : "/staff");
    } catch {
      toast({ title: "Error", description: "Something went wrong", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <Card>
        <CardContent className="py-12 flex justify-center">
          <LoadingSpinner size="lg" label="Loading form..." />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{staffId ? "Edit Staff" : "New Staff"}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Employee No</Label>
              <Input value={employeeNo || "Generating..."} readOnly disabled className="bg-muted" />
              <p className="text-xs text-muted-foreground">Auto-generated (e.g. DNME001)</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="firstName">First Name *</Label>
              <Input id="firstName" {...register("firstName")} />
              {errors.firstName && <p className="text-sm text-destructive">{errors.firstName.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Last Name *</Label>
              <Input id="lastName" {...register("lastName")} />
              {errors.lastName && <p className="text-sm text-destructive">{errors.lastName.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="mobile">Mobile *</Label>
              <Input id="mobile" {...register("mobile")} />
              {errors.mobile && <p className="text-sm text-destructive">{errors.mobile.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="nic">NIC *</Label>
              <Input id="nic" {...register("nic")} />
              {errors.nic && <p className="text-sm text-destructive">{errors.nic.message}</p>}
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Gender *</Label>
              <div className="flex flex-wrap gap-4">
                {(["male", "female", "other"] as const).map((value) => (
                  <label key={value} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="gender"
                      value={value}
                      checked={gender === value}
                      onChange={() => setValue("gender", value, { shouldValidate: true })}
                      className="h-4 w-4 accent-primary"
                    />
                    <span className="text-sm capitalize">{value}</span>
                  </label>
                ))}
              </div>
              {errors.gender && <p className="text-sm text-destructive">{errors.gender.message}</p>}
            </div>
            <div className="space-y-2">
              <Label>Section</Label>
              <Select onValueChange={(v) => setValue("sectionId", parseInt(v))} value={watch("sectionId")?.toString() || ""}>
                <SelectTrigger>
                  <SelectValue placeholder="Select section" />
                </SelectTrigger>
                <SelectContent>
                  {sections.map((s) => (
                    <SelectItem key={s.id} value={s.id.toString()}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="designation">Designation</Label>
              <Input id="designation" {...register("designation")} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Default Shift (Time Interval) *</Label>
              <Select
                onValueChange={(v) => setValue("defaultShiftId", parseInt(v), { shouldValidate: true })}
                value={watch("defaultShiftId")?.toString() || ""}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select shift time interval" />
                </SelectTrigger>
                <SelectContent>
                  {shifts.map((s) => (
                    <SelectItem key={s.id} value={s.id.toString()}>
                      {formatShiftInterval(s.startTime, s.endTime)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.defaultShiftId && (
                <p className="text-sm text-destructive">{errors.defaultShiftId.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select onValueChange={(v) => setValue("status", v as "active" | "inactive")} value={watch("status")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" {...register("notes")} />
          </div>
          <div className="flex gap-4">
            <Button type="submit" disabled={loading}>
              {loading ? (
                <span className="flex items-center gap-2">
                  <LoadingSpinner size="sm" />
                  Saving...
                </span>
              ) : staffId ? "Update Staff" : "Create Staff"}
            </Button>
            <Button type="button" variant="outline" onClick={() => router.back()}>
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

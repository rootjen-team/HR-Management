"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { staffSchema, type StaffInput } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TimeInput } from "@/components/ui/time-input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { formatShiftInterval, normalizeTimeForInput } from "@/lib/time-utils";
import { Clock, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTenantPath } from "@/hooks/use-tenant-path";

interface Section {
  id: number;
  name: string;
}

interface StaffFormProps {
  staffId?: string;
}

function applyServerFieldErrors(
  setError: (name: keyof StaffInput, error: { type: string; message: string }) => void,
  result: {
    fieldErrors?: Partial<Record<keyof StaffInput, string>>;
    details?: { fieldErrors?: Partial<Record<keyof StaffInput, string[]>> };
  }
): boolean {
  let applied = false;

  if (result.fieldErrors) {
    for (const [field, message] of Object.entries(result.fieldErrors)) {
      if (message) {
        setError(field as keyof StaffInput, { type: "server", message });
        applied = true;
      }
    }
  }

  if (result.details?.fieldErrors) {
    for (const [field, messages] of Object.entries(result.details.fieldErrors)) {
      if (messages?.[0]) {
        setError(field as keyof StaffInput, { type: "server", message: messages[0] });
        applied = true;
      }
    }
  }

  return applied;
}

export function StaffForm({ staffId }: StaffFormProps) {
  const router = useRouter();
  const { tenantPath } = useTenantPath();
  const [sections, setSections] = useState<Section[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(!!staffId);
  const [employeeNo, setEmployeeNo] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    watch,
    formState: { errors },
  } = useForm<StaffInput>({
    resolver: zodResolver(staffSchema),
    defaultValues: {
      status: "active",
      shiftStartTime: "08:30",
      shiftEndTime: "22:00",
    },
  });

  const gender = watch("gender");
  const status = watch("status");
  const shiftStartTime = watch("shiftStartTime");
  const shiftEndTime = watch("shiftEndTime");

  useEffect(() => {
    if (!staffId) {
      fetch("/api/sections")
        .then((r) => r.json())
        .then((secs) => {
          if (Array.isArray(secs)) setSections(secs);
        })
        .catch(() =>
          toast({ title: "Error", description: "Failed to load sections", variant: "destructive" })
        );
      return;
    }

    setFetching(true);
    Promise.all([
      fetch("/api/sections").then((r) => r.json()),
      fetch(`/api/staff/${staffId}`).then((r) => r.json()),
    ])
      .then(([secs, staffData]) => {
        if (Array.isArray(secs)) setSections(secs);

        if (staffData?.id) {
          setEmployeeNo(staffData.employeeNo);
          setValue("firstName", staffData.firstName || staffData.fullName?.split(" ")[0] || "");
          setValue("lastName", staffData.lastName || staffData.fullName?.split(" ").slice(1).join(" ") || "");
          setValue("mobile", staffData.mobile || "");
          setValue("nic", staffData.nic || "");
          setValue("gender", staffData.gender === "female" ? "female" : "male");
          setValue("sectionId", staffData.sectionId);
          setValue("shiftStartTime", normalizeTimeForInput(staffData.shiftStartTime) || "08:30");
          setValue("shiftEndTime", normalizeTimeForInput(staffData.shiftEndTime) || "22:00");
          setValue("status", staffData.status);
          setValue("notes", staffData.notes || "");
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
        if (applyServerFieldErrors(setError, result)) return;
        toast({ title: "Failed", description: result.error || "Could not save staff", variant: "destructive" });
        return;
      }

      if (staffId) {
        toast({ title: "Success", description: "Staff updated successfully" });
        router.push(tenantPath(`/staff/${staffId}`));
      } else {
        toast({
          title: "Staff Created",
          description: `Employee No: ${result.employeeNo} has been assigned successfully.`,
        });
        router.push(tenantPath(`/staff/${result.id}`));
      }
    } catch {
      toast({ title: "Error", description: "Something went wrong", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-16 flex justify-center">
          <LoadingSpinner size="lg" label="Loading form..." />
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {staffId && employeeNo && (
        <div className="rounded-lg border bg-muted/40 px-4 py-3">
          <p className="text-sm text-muted-foreground">Employee Number</p>
          <p className="text-lg font-semibold tracking-wide">{employeeNo}</p>
        </div>
      )}

      <Card>
        <CardHeader className="pb-3 pt-4 px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-lg">Personal Information</CardTitle>
              <CardDescription>Basic employee details</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4 px-4 pb-4 sm:px-6 sm:pb-6">
          <div className="space-y-2">
            <Label htmlFor="firstName">First Name *</Label>
            <Input id="firstName" placeholder="Raj" {...register("firstName")} />
            {errors.firstName && <p className="text-sm text-destructive">{errors.firstName.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="lastName">Last Name *</Label>
            <Input id="lastName" placeholder="Jey" {...register("lastName")} />
            {errors.lastName && <p className="text-sm text-destructive">{errors.lastName.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="mobile">Mobile *</Label>
            <Input id="mobile" placeholder="07X XXX XXXX" {...register("mobile")} />
            {errors.mobile && <p className="text-sm text-destructive">{errors.mobile.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="nic">NIC *</Label>
            <Input id="nic" placeholder="National ID" {...register("nic")} />
            {errors.nic && <p className="text-sm text-destructive">{errors.nic.message}</p>}
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label>Gender *</Label>
            <div className="flex gap-6">
              {(["male", "female"] as const).map((value) => (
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
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3 pt-4 px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-lg">Work & Schedule</CardTitle>
              <CardDescription>Section, shift hours, status, and notes</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 px-4 pb-4 sm:px-6 sm:pb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Section</Label>
              <Select
                onValueChange={(v) => setValue("sectionId", parseInt(v))}
                value={watch("sectionId")?.toString() || ""}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select section" />
                </SelectTrigger>
                <SelectContent>
                  {sections.map((s) => (
                    <SelectItem key={s.id} value={s.id.toString()}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Status *</Label>
              <div className="flex gap-6 pt-2">
                {(["active", "inactive"] as const).map((value) => (
                  <label key={value} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="status"
                      value={value}
                      checked={status === value}
                      onChange={() => setValue("status", value, { shouldValidate: true })}
                      className="h-4 w-4 accent-primary"
                    />
                    <span className={cn("text-sm capitalize", value === "active" ? "text-green-700" : "text-muted-foreground")}>
                      {value}
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="shiftStartTime">Start Time *</Label>
              <TimeInput id="shiftStartTime" {...register("shiftStartTime")} />
              {errors.shiftStartTime && (
                <p className="text-sm text-destructive">{errors.shiftStartTime.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="shiftEndTime">End Time *</Label>
              <TimeInput id="shiftEndTime" {...register("shiftEndTime")} />
              {errors.shiftEndTime && (
                <p className="text-sm text-destructive">{errors.shiftEndTime.message}</p>
              )}
            </div>
          </div>

          {shiftStartTime && shiftEndTime && (
            <p className="text-sm text-muted-foreground rounded-md bg-muted/50 px-3 py-2">
              Shift interval: {formatShiftInterval(shiftStartTime, shiftEndTime)}
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" {...register("notes")} placeholder="Optional remarks..." rows={3} />
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
        <Button type="button" variant="outline" onClick={() => router.back()} className="sm:w-auto w-full">
          Cancel
        </Button>
        <Button type="submit" disabled={loading} className="sm:w-auto w-full">
          {loading ? (
            <span className="flex items-center gap-2">
              <LoadingSpinner size="sm" />
              Saving...
            </span>
          ) : staffId ? (
            "Update Staff"
          ) : (
            "Create Staff"
          )}
        </Button>
      </div>
    </form>
  );
}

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

interface Section {
  id: number;
  name: string;
}

interface Shift {
  id: number;
  name: string;
}

export function StaffForm({ staffId }: { staffId?: string }) {
  const router = useRouter();
  const [sections, setSections] = useState<Section[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(false);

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

  useEffect(() => {
    Promise.all([
      fetch("/api/sections").then((r) => r.json()),
      fetch("/api/shifts").then((r) => r.json()),
    ]).then(([secs, shfts]) => {
      setSections(secs);
      setShifts(shfts);
    });

    if (staffId) {
      fetch(`/api/staff/${staffId}`)
        .then((r) => r.json())
        .then((data) => {
          setValue("employeeNo", data.employeeNo);
          setValue("fullName", data.fullName);
          setValue("mobile", data.mobile || "");
          setValue("nic", data.nic || "");
          setValue("gender", data.gender);
          setValue("sectionId", data.sectionId);
          setValue("designation", data.designation || "");
          setValue("defaultShiftId", data.defaultShiftId);
          setValue("status", data.status);
          setValue("notes", data.notes || "");
        });
    }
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
        toast({ title: "Failed", description: result.error, variant: "destructive" });
        return;
      }

      toast({ title: "Success", description: staffId ? "Staff updated" : "Staff created" });
      router.push(staffId ? `/staff/${staffId}` : "/staff");
    } catch {
      toast({ title: "Error", description: "Something went wrong", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{staffId ? "Edit Staff" : "New Staff"}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="employeeNo">Employee No *</Label>
              <Input id="employeeNo" {...register("employeeNo")} />
              {errors.employeeNo && <p className="text-sm text-destructive">{errors.employeeNo.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="fullName">Full Name *</Label>
              <Input id="fullName" {...register("fullName")} />
              {errors.fullName && <p className="text-sm text-destructive">{errors.fullName.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="mobile">Mobile</Label>
              <Input id="mobile" {...register("mobile")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="nic">NIC</Label>
              <Input id="nic" {...register("nic")} />
            </div>
            <div className="space-y-2">
              <Label>Gender</Label>
              <Select onValueChange={(v) => setValue("gender", v as "male" | "female" | "other")} value={watch("gender") || ""}>
                <SelectTrigger>
                  <SelectValue placeholder="Select gender" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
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
            <div className="space-y-2">
              <Label>Default Shift</Label>
              <Select onValueChange={(v) => setValue("defaultShiftId", parseInt(v))} value={watch("defaultShiftId")?.toString() || ""}>
                <SelectTrigger>
                  <SelectValue placeholder="Select shift" />
                </SelectTrigger>
                <SelectContent>
                  {shifts.map((s) => (
                    <SelectItem key={s.id} value={s.id.toString()}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
              {loading ? "Saving..." : staffId ? "Update Staff" : "Create Staff"}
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

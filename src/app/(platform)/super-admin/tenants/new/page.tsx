"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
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
import { toast } from "@/hooks/use-toast";
import { normalizeSlug } from "@/lib/slug";
import { usePlatformCache } from "@/hooks/use-platform-cache";

const schema = z.object({
  name: z.string().min(1),
  brandName: z.string().min(1),
  slug: z.string().min(2),
  mobile: z.string().optional(),
  address: z.string().optional(),
  themePrimary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  themeSecondary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  status: z.enum(["active", "suspended", "trial"]),
  employeeNoPrefix: z.string().min(2).max(20),
});

type FormData = z.infer<typeof schema>;

export default function NewTenantPage() {
  const router = useRouter();
  const { refreshAudit, refreshTenants } = usePlatformCache();
  const [saving, setSaving] = useState(false);
  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      themePrimary: "#16a34a",
      themeSecondary: "#14532d",
      status: "active",
      employeeNoPrefix: "EMP",
    },
  });

  const onSubmit = async (data: FormData) => {
    setSaving(true);
    try {
      const res = await fetch("/api/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, slug: normalizeSlug(data.slug) }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Error", description: json.error || "Failed", variant: "destructive" });
        return;
      }
      toast({ title: "Tenant created" });
      await Promise.all([refreshTenants(), refreshAudit()]);
      router.push(`/super-admin/tenants/${json.id}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader title="New Tenant" description="Create an organization" />
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Organization name</Label>
            <Input {...register("name")} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>
          <div className="space-y-2">
            <Label>Brand name</Label>
            <Input
              {...register("brandName")}
              onBlur={(e) => {
                if (!watch("slug")) setValue("slug", normalizeSlug(e.target.value));
              }}
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Slug (URL)</Label>
            <Input {...register("slug")} placeholder="dine" />
            {errors.slug && <p className="text-sm text-destructive">{errors.slug.message}</p>}
          </div>
          <div className="space-y-2">
            <Label>Employee no. prefix</Label>
            <Input {...register("employeeNoPrefix")} />
          </div>
        </div>
        <div className="space-y-2">
          <Label>Mobile</Label>
          <Input {...register("mobile")} />
        </div>
        <div className="space-y-2">
          <Label>Address</Label>
          <Textarea {...register("address")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label>Primary color</Label>
            <Input type="color" {...register("themePrimary")} />
          </div>
          <div className="space-y-2">
            <Label>Secondary color</Label>
            <Input type="color" {...register("themeSecondary")} />
          </div>
          <div className="space-y-2">
            <Label>Status</Label>
            <Select
              value={watch("status")}
              onValueChange={(v) => setValue("status", v as FormData["status"])}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="trial">Trial</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <Button type="submit" disabled={saving}>
          {saving ? "Creating…" : "Create tenant"}
        </Button>
      </form>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { settingsSchema, type SettingsInput } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { DatabaseMaintenance } from "@/components/settings/database-maintenance";
import { usePermissions } from "@/hooks/use-permissions";
import { PageHeader } from "@/components/layout/page-header";
import { ROLES } from "@/lib/permissions";

interface Section {
  id: number;
  name: string;
  description?: string;
  isActive: boolean;
}

export default function SettingsPage() {
  const { can, role } = usePermissions();
  const isSuperAdmin = role === ROLES.SUPER_ADMIN;
  const canViewSections = can("sections:view") || can("settings:view");
  const [sections, setSections] = useState<Section[]>([]);
  const [newSectionName, setNewSectionName] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [gapUnit, setGapUnit] = useState<"hours" | "minutes">("hours");

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<SettingsInput>({
    resolver: zodResolver(settingsSchema),
  });

  useEffect(() => {
    setFetching(true);
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        const unit = (data.minimum_checkout_gap_unit as "hours" | "minutes") || "hours";
        setGapUnit(unit);
        reset({
          minimum_checkout_gap_value: parseFloat(
            data.minimum_checkout_gap_value || data.minimum_checkout_gap_hours || "1"
          ),
          minimum_checkout_gap_unit: unit,
          company_name: data.company_name || "Dine n Me",
          timezone: data.timezone || "Asia/Colombo",
          grace_minutes: parseInt(data.grace_minutes || "15"),
          qr_expiry_hours: parseInt(data.qr_expiry_hours || "0"),
          jwt_expiry_days: parseInt(data.jwt_expiry_days || "30"),
        });
      })
      .finally(() => setFetching(false));

    fetchSections();
  }, [reset]);

  const fetchSections = () => {
    fetch("/api/sections").then((res) => res.json()).then(setSections);
  };

  const onSubmitSettings = async (data: SettingsInput) => {
    setLoading(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        toast({ title: "Failed", description: "Could not save settings", variant: "destructive" });
        return;
      }

      toast({ title: "Success", description: "Settings saved" });
    } catch {
      toast({ title: "Error", description: "Something went wrong", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const addSection = async () => {
    if (!newSectionName.trim()) return;

    const res = await fetch("/api/sections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newSectionName }),
    });

    if (res.ok) {
      toast({ title: "Success", description: "Section created" });
      setNewSectionName("");
      fetchSections();
    } else {
      toast({ title: "Failed", description: "Could not create section", variant: "destructive" });
    }
  };

  if (fetching) {
    return (
      <div className="flex justify-center py-24">
        <LoadingSpinner useLogo size="lg" label="Loading settings..." />
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 max-w-2xl">
      <PageHeader
        title="Settings"
        description="System configuration and section management"
      />

      <Tabs defaultValue="general">
        <div className="mobile-sticky-tabs">
          <TabsList className="h-auto w-full min-w-0 flex-wrap justify-start gap-1 p-1 sm:flex-nowrap">
            <TabsTrigger value="general" className="flex-1 px-2 text-xs sm:flex-none sm:px-3 sm:text-sm">
              General
            </TabsTrigger>
            <TabsTrigger value="sections" className="flex-1 px-2 text-xs sm:flex-none sm:px-3 sm:text-sm">
              Sections
            </TabsTrigger>
            {isSuperAdmin && (
              <TabsTrigger value="database" className="flex-1 px-2 text-xs sm:flex-none sm:px-3 sm:text-sm">
                Audit Logs
              </TabsTrigger>
            )}
          </TabsList>
        </div>

        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle>System Settings</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit(onSubmitSettings)} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="company_name">Company Name</Label>
                  <Input id="company_name" {...register("company_name")} />
                </div>
                <div className="space-y-2">
                  <Label>Minimum Checkout Duration</Label>
                  <div className="flex gap-2">
                    <Input
                      id="minimum_checkout_gap_value"
                      type="number"
                      step={gapUnit === "hours" ? "0.5" : "1"}
                      min={0}
                      className="flex-1"
                      {...register("minimum_checkout_gap_value")}
                    />
                    <Select
                      value={gapUnit}
                      onValueChange={(v: "hours" | "minutes") => {
                        setGapUnit(v);
                        setValue("minimum_checkout_gap_unit", v);
                      }}
                    >
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="hours">Hours</SelectItem>
                        <SelectItem value="minutes">Minutes</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Staff must work at least this duration before checkout (default: 1 hour)
                  </p>
                  {errors.minimum_checkout_gap_value && (
                    <p className="text-sm text-destructive">{errors.minimum_checkout_gap_value.message}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="grace_minutes">Grace Period (minutes)</Label>
                  <Input id="grace_minutes" type="number" {...register("grace_minutes")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="timezone">Timezone</Label>
                  <Input id="timezone" {...register("timezone")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="qr_expiry_hours">QR Expiry (hours, 0 = no expiry)</Label>
                  <Input id="qr_expiry_hours" type="number" {...register("qr_expiry_hours")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="jwt_expiry_days">Session Token Validity (days)</Label>
                  <Input id="jwt_expiry_days" type="number" min={1} max={365} {...register("jwt_expiry_days")} />
                  <p className="text-xs text-muted-foreground">
                    How long users stay signed in before re-authenticating (default: 30 days)
                  </p>
                  {errors.jwt_expiry_days && (
                    <p className="text-sm text-destructive">{errors.jwt_expiry_days.message}</p>
                  )}
                </div>
                <Button type="submit" disabled={loading || !can("settings:edit")}>
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <LoadingSpinner size="sm" />
                      Saving...
                    </span>
                  ) : (
                    "Save Settings"
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sections">
          {canViewSections ? (
          <Card>
            <CardHeader>
              <CardTitle>Section Management</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {can("sections:create") && (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    placeholder="New section name"
                    value={newSectionName}
                    onChange={(e) => setNewSectionName(e.target.value)}
                  />
                  <Button onClick={addSection} className="w-full sm:w-auto shrink-0">
                    Add Section
                  </Button>
                </div>
              )}
              <div className="space-y-2">
                {sections.map((s) => (
                  <div key={s.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium">{s.name}</p>
                      {s.description && <p className="text-sm text-muted-foreground">{s.description}</p>}
                    </div>
                    <Badge variant={s.isActive ? "success" : "secondary"}>
                      {s.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          ) : (
            <Card>
              <CardContent className="py-10 text-center text-muted-foreground">
                You do not have permission to manage sections.
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {isSuperAdmin && (
        <TabsContent value="database">
          <DatabaseMaintenance />
        </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

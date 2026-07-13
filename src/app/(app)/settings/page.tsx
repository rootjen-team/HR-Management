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

interface Section {
  id: number;
  name: string;
  description?: string;
  isActive: boolean;
}

export default function SettingsPage() {
  const { can } = usePermissions();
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
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground">System configuration and section management</p>
      </div>

      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="sections">Sections</TabsTrigger>
          <TabsTrigger value="database">Database</TabsTrigger>
        </TabsList>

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
          <Card>
            <CardHeader>
              <CardTitle>Section Management</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {can("sections:create") && (
                <div className="flex gap-2">
                  <Input
                    placeholder="New section name"
                    value={newSectionName}
                    onChange={(e) => setNewSectionName(e.target.value)}
                  />
                  <Button onClick={addSection}>Add Section</Button>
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
        </TabsContent>

        <TabsContent value="database">
          <DatabaseMaintenance />
        </TabsContent>
      </Tabs>
    </div>
  );
}

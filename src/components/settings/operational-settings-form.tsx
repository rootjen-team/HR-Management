"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { settingsSchema, type SettingsInput } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { fetcher } from "@/lib/fetcher";

interface OperationalSettingsFormProps {
  /** Super Admin context: target a specific tenant. Omit for the session tenant. */
  tenantId?: string;
  /** Whether the current user may save changes. */
  canEdit: boolean;
}

/**
 * Tenant-scoped operational settings editor, shared by the tenant Settings
 * page and the Super Admin tenant detail page.
 */
export function OperationalSettingsForm({ tenantId, canEdit }: OperationalSettingsFormProps) {
  const apiUrl = tenantId
    ? `/api/settings?tenantId=${encodeURIComponent(tenantId)}`
    : "/api/settings";

  const [loading, setLoading] = useState(false);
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

  const { data: settings, isLoading: fetching, mutate } = useSWR<Record<string, string>>(
    apiUrl,
    fetcher,
    { keepPreviousData: false }
  );

  useEffect(() => {
    if (!settings) return;
    const unit = (settings.minimum_checkout_gap_unit as "hours" | "minutes") || "hours";
    setGapUnit(unit);
    reset({
      minimum_checkout_gap_value: parseFloat(settings.minimum_checkout_gap_value || "1"),
      minimum_checkout_gap_unit: unit,
      timezone: settings.timezone || "Asia/Colombo",
      grace_minutes: parseInt(settings.grace_minutes || "15"),
    });
  }, [reset, settings]);

  const onSubmit = async (data: SettingsInput) => {
    setLoading(true);
    try {
      const res = await fetch(apiUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => null);
        toast({
          title: "Failed",
          description: json?.error || "Could not save settings",
          variant: "destructive",
        });
        return;
      }

      await mutate();
      toast({ title: "Success", description: "Settings saved" });
    } catch {
      toast({ title: "Error", description: "Something went wrong", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <div className="flex justify-center py-10">
        <LoadingSpinner size="lg" label="Loading settings..." />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
        <Input id="grace_minutes" type="number" min={0} {...register("grace_minutes")} />
        <p className="text-xs text-muted-foreground">
          Used when a shift has no grace period of its own.
        </p>
        {errors.grace_minutes && (
          <p className="text-sm text-destructive">{errors.grace_minutes.message}</p>
        )}
      </div>
      <div className="space-y-2">
        <Label htmlFor="timezone">Timezone</Label>
        <Input id="timezone" placeholder="e.g. Asia/Colombo" {...register("timezone")} />
        {errors.timezone && (
          <p className="text-sm text-destructive">{errors.timezone.message}</p>
        )}
      </div>
      <Button type="submit" disabled={loading || !canEdit}>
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
  );
}

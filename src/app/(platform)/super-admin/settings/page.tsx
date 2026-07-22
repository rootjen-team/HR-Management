"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { fetcher } from "@/lib/fetcher";
import { toast } from "@/hooks/use-toast";

export default function PlatformDefaultsPage() {
  const { data, mutate } = useSWR<Record<string, string>>("/api/settings/defaults", fetcher);
  const [form, setForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setForm({ ...data });
  }, [data]);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings/defaults", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          title: "Error",
          description: json.error || "Failed to save defaults",
          variant: "destructive",
        });
        return;
      }
      toast({ title: "Defaults saved" });
      mutate();
    } finally {
      setSaving(false);
    }
  };

  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <div className="space-y-6 max-w-xl">
      <PageHeader
        title="Platform Defaults"
        description="Starting values copied to each new tenant. Existing tenants keep their own settings."
      />
      <Card>
        <CardHeader>
          <CardTitle>Attendance defaults</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="timezone">Timezone</Label>
            <Input
              id="timezone"
              placeholder="e.g. Asia/Colombo"
              value={form.timezone ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label>Minimum checkout duration</Label>
            <div className="flex gap-2">
              <Input
                type="number"
                min={0}
                step={form.minimum_checkout_gap_unit === "minutes" ? "1" : "0.5"}
                className="flex-1"
                value={form.minimum_checkout_gap_value ?? ""}
                onChange={(e) =>
                  setForm((f) => ({ ...f, minimum_checkout_gap_value: e.target.value }))
                }
              />
              <Select
                value={form.minimum_checkout_gap_unit || "hours"}
                onValueChange={(v) =>
                  setForm((f) => ({ ...f, minimum_checkout_gap_unit: v }))
                }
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
              Staff must work at least this long before checking out.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="grace_minutes">Default grace period (minutes)</Label>
            <Input
              id="grace_minutes"
              type="number"
              min={0}
              value={form.grace_minutes ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, grace_minutes: e.target.value }))}
            />
            <p className="text-xs text-muted-foreground">
              Used when a shift has no grace period of its own.
            </p>
          </div>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save defaults"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

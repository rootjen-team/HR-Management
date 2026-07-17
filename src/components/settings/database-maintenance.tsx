"use client";

import { useState } from "react";
import { ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/hooks/use-toast";

const CLEAR_LOGS_CONFIRMATION = "CLEAR LOGS";

export function DatabaseMaintenance() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const canSubmit =
    password.length > 0 && confirmation === CLEAR_LOGS_CONFIRMATION && !loading;

  const clearLogs = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/db/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmation }),
      });

      const text = await res.text();
      const result = text ? JSON.parse(text) : {};

      if (!res.ok) {
        toast({ title: "Failed", description: result.error, variant: "destructive" });
        return;
      }

      toast({ title: "Success", description: result.message });
      setPassword("");
      setConfirmation("");
      setConfirmOpen(false);
    } catch {
      toast({ title: "Error", description: "Something went wrong", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ScrollText className="h-5 w-5" />
            Clear Audit Logs
          </CardTitle>
          <CardDescription>
            Permanently delete all audit log entries. Super Admin password and confirmation required.
            Staff, attendance, and other data are not affected.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="maintenance-password">Your Password</Label>
            <Input
              id="maintenance-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Confirm with your login password"
              disabled={loading}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="clear-logs-confirmation">
              Type {CLEAR_LOGS_CONFIRMATION} to confirm
            </Label>
            <Input
              id="clear-logs-confirmation"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              placeholder={CLEAR_LOGS_CONFIRMATION}
              disabled={loading}
            />
          </div>
          <Button
            type="button"
            variant="destructive"
            disabled={!canSubmit}
            onClick={() => setConfirmOpen(true)}
          >
            Clear Audit Logs
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Clear Audit Logs"
        description="This will permanently delete all audit log records. This action cannot be undone."
        confirmLabel="Clear Audit Logs"
        variant="destructive"
        loading={loading}
        onConfirm={clearLogs}
      />
    </div>
  );
}

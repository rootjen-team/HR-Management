"use client";

import { useState } from "react";
import { AlertTriangle, Trash2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/hooks/use-toast";

type MaintenanceAction = "clear-data" | "reset";

export function DatabaseMaintenance() {
  const [password, setPassword] = useState("");
  const [clearConfirmation, setClearConfirmation] = useState("");
  const [resetConfirmation, setResetConfirmation] = useState("");
  const [loading, setLoading] = useState<MaintenanceAction | null>(null);
  const [pendingAction, setPendingAction] = useState<MaintenanceAction | null>(null);

  const runMaintenance = async (action: MaintenanceAction) => {
    const confirmation = action === "clear-data" ? clearConfirmation : resetConfirmation;

    setLoading(action);
    try {
      const res = await fetch("/api/db/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, password, confirmation }),
      });

      const text = await res.text();
      const result = text ? JSON.parse(text) : {};

      if (!res.ok) {
        toast({ title: "Failed", description: result.error, variant: "destructive" });
        return;
      }

      toast({ title: "Success", description: result.message });

      if (action === "clear-data") {
        setClearConfirmation("");
      } else {
        setResetConfirmation("");
      }
      setPassword("");
      setPendingAction(null);
    } catch {
      toast({ title: "Error", description: "Something went wrong", variant: "destructive" });
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Danger Zone
          </CardTitle>
          <CardDescription>
            Destructive database operations. Super Admin password required.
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
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trash2 className="h-5 w-5" />
            Clear All Data
          </CardTitle>
          <CardDescription>
            Deletes all rows from every table. Tables and schema are kept. Run seed afterwards to restore defaults.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="clear-confirmation">Type CLEAR DATA to confirm</Label>
            <Input
              id="clear-confirmation"
              value={clearConfirmation}
              onChange={(e) => setClearConfirmation(e.target.value)}
              placeholder="CLEAR DATA"
            />
          </div>
          <Button
            variant="destructive"
            disabled={loading !== null || !password || clearConfirmation !== "CLEAR DATA"}
            onClick={() => setPendingAction("clear-data")}
          >
            Clear All Data
          </Button>
        </CardContent>
      </Card>

      <Card className="border-destructive">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <RotateCcw className="h-5 w-5" />
            Reset Database
          </CardTitle>
          <CardDescription>
            Drops all tables including schema and migration history. You must run migrate and seed again.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="reset-confirmation">Type RESET DATABASE to confirm</Label>
            <Input
              id="reset-confirmation"
              value={resetConfirmation}
              onChange={(e) => setResetConfirmation(e.target.value)}
              placeholder="RESET DATABASE"
            />
          </div>
          <Button
            variant="destructive"
            disabled={loading !== null || !password || resetConfirmation !== "RESET DATABASE"}
            onClick={() => setPendingAction("reset")}
          >
            Reset Database
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={pendingAction === "clear-data"}
        onOpenChange={(open) => !open && setPendingAction(null)}
        title="Clear All Data"
        description="This will permanently delete all rows from every table. Tables and schema will be kept. You must run seed afterwards to restore defaults."
        confirmLabel="Clear All Data"
        variant="destructive"
        loading={loading === "clear-data"}
        onConfirm={() => runMaintenance("clear-data")}
      />

      <ConfirmDialog
        open={pendingAction === "reset"}
        onOpenChange={(open) => !open && setPendingAction(null)}
        title="Reset Database"
        description="This will drop all tables including schema and migration history. You must run migrate and seed again. This cannot be undone."
        confirmLabel="Reset Database"
        variant="destructive"
        loading={loading === "reset"}
        onConfirm={() => runMaintenance("reset")}
      />
    </div>
  );
}

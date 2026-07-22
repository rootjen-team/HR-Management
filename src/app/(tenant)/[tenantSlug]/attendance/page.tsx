"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { cn, getTodayDate } from "@/lib/utils";
import { useInvalidateCache } from "@/hooks/use-data";
import { ScanAlertDialog } from "@/components/attendance/scan-alert-dialog";
import {
  ScanConfirmDialog,
  type ScanAction,
  type ScanConfirmStaff,
} from "@/components/attendance/scan-confirm-dialog";
import { QrScannerView } from "@/components/attendance/qr-scanner-view";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { PageHeader } from "@/components/layout/page-header";
import { preloadHtml5Qrcode } from "@/lib/qr-scanner";

type ScanOutcome = "success" | "failed" | "ignored" | "pending";

export default function AttendancePage() {
  const { invalidateDailyReports } = useInvalidateCache();
  const [processing, setProcessing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmStaff, setConfirmStaff] = useState<ScanConfirmStaff | null>(null);
  const [selectedType, setSelectedType] = useState<ScanAction>("check_in");
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertTitle, setAlertTitle] = useState("");
  const [alertMessage, setAlertMessage] = useState("");
  const [alertVariant, setAlertVariant] = useState<"success" | "error">("error");
  const [lastResult, setLastResult] = useState<{
    success: boolean;
    message: string;
    staffName?: string;
    time?: string;
  } | null>(null);

  const processingRef = useRef(false);
  const lastScanRef = useRef<{ id: string; at: number } | null>(null);
  const pausedRef = useRef(false);

  useEffect(() => {
    void preloadHtml5Qrcode();
  }, []);

  const showAlert = (
    title: string,
    message: string,
    variant: "success" | "error" = "error",
  ) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertVariant(variant);
    setAlertOpen(true);
    pausedRef.current = true;
  };

  const closeAlert = () => {
    setAlertOpen(false);
    pausedRef.current = false;
  };

  const closeConfirm = () => {
    setConfirmOpen(false);
    setConfirmStaff(null);
    pausedRef.current = false;
    lastScanRef.current = null;
  };

  const submitAttendance = useCallback(
    async (staffId: string, type: ScanAction): Promise<ScanOutcome> => {
      try {
        const res = await fetch("/api/attendance/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ staffId, type }),
        });

        let result: {
          message?: string;
          error?: string;
          staffName?: string;
          time?: string;
        } = {};
        const text = await res.text();
        try {
          result = text ? JSON.parse(text) : {};
        } catch {
          result = { error: "Server error - please try again" };
        }

        const message = res.ok
          ? result.message || "Success"
          : result.error || "Scan failed";

        setLastResult({
          success: res.ok,
          message,
          staffName: result.staffName,
          time: result.time,
        });

        if (res.ok) {
          toast({ title: "Success", description: message });
          invalidateDailyReports(getTodayDate());
          return "success";
        }

        showAlert("Scan Failed", message, "error");
        return "failed";
      } catch {
        showAlert("Error", "Failed to process scan. Please try again.", "error");
        return "failed";
      }
    },
    [invalidateDailyReports],
  );

  const openStaffConfirm = useCallback(async (staffId: string): Promise<ScanOutcome> => {
    try {
      const res = await fetch("/api/attendance/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId }),
      });

      let result: (ScanConfirmStaff & { error?: string }) | { error: string } = {
        error: "Staff lookup failed",
      };
      const text = await res.text();
      try {
        result = text ? JSON.parse(text) : { error: "Staff lookup failed" };
      } catch {
        result = { error: "Server error - please try again" };
      }

      if (!res.ok) {
        const message =
          "error" in result && result.error
            ? result.error
            : "Staff lookup failed";
        showAlert("Scan Failed", message, "error");
        return "failed";
      }

      const staff = result as ScanConfirmStaff;
      setConfirmStaff(staff);
      setSelectedType(staff.suggestedType);
      setConfirmOpen(true);
      pausedRef.current = true;
      return "pending";
    } catch {
      showAlert("Error", "Failed to look up staff. Please try again.", "error");
      return "failed";
    }
  }, []);

  const handleScan = useCallback(
    async (staffId: string): Promise<ScanOutcome> => {
      if (processingRef.current || pausedRef.current) return "ignored";

      const now = Date.now();
      if (
        lastScanRef.current &&
        lastScanRef.current.id === staffId &&
        now - lastScanRef.current.at < 5000
      ) {
        return "ignored";
      }

      processingRef.current = true;
      setProcessing(true);
      lastScanRef.current = { id: staffId, at: now };

      try {
        return await openStaffConfirm(staffId);
      } finally {
        processingRef.current = false;
        setProcessing(false);
      }
    },
    [openStaffConfirm],
  );

  const handleConfirm = async () => {
    if (!confirmStaff || confirming) return;

    setConfirming(true);
    const outcome = await submitAttendance(confirmStaff.staffId, selectedType);
    setConfirming(false);
    closeConfirm();

    if (outcome === "failed") {
      lastScanRef.current = null;
    }
  };

  const handleManualSubmit = async (staffId: string) => {
    if (processingRef.current || pausedRef.current) return;

    processingRef.current = true;
    setProcessing(true);
    lastScanRef.current = { id: staffId, at: Date.now() };

    try {
      await openStaffConfirm(staffId);
    } finally {
      processingRef.current = false;
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 max-w-2xl mx-auto">
      <PageHeader
        title="QR Attendance"
        description="Scan a staff QR code, then confirm check-in or check-out"
      />

      <Card>
        <CardHeader>
          <CardTitle>Scanner</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <QrScannerView
            onScan={handleScan}
            processing={processing}
            disabled={alertOpen || confirmOpen}
          />

          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Or enter Staff UUID or Employee No manually:
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const input = (e.target as HTMLFormElement).elements.namedItem(
                  "staffId",
                ) as HTMLInputElement;
                if (input.value.trim()) {
                  void handleManualSubmit(input.value.trim());
                }
              }}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <input
                name="staffId"
                className="flex h-9 flex-1 rounded-md border border-input bg-transparent px-3 py-1 text-sm"
                placeholder="e.g. DNME002 or staff UUID"
              />
              <Button type="submit" disabled={processing || confirmOpen}>
                {processing ? <LoadingSpinner size="sm" /> : "Submit"}
              </Button>
            </form>
          </div>
        </CardContent>
      </Card>

      {lastResult && (
        <Card
          className={cn(
            lastResult.success ? "border-green-500" : "border-destructive",
          )}
        >
          <CardContent className="pt-6">
            <p
              className={cn(
                "font-medium",
                lastResult.success ? "text-green-600" : "text-destructive",
              )}
            >
              {lastResult.message}
            </p>
            {lastResult.staffName && (
              <p className="text-sm text-muted-foreground mt-1">
                Staff: {lastResult.staffName}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <ScanConfirmDialog
        open={confirmOpen}
        staff={confirmStaff}
        selectedType={selectedType}
        confirming={confirming}
        onSelectType={setSelectedType}
        onConfirm={() => void handleConfirm()}
        onCancel={closeConfirm}
      />

      <ScanAlertDialog
        open={alertOpen}
        title={alertTitle}
        message={alertMessage}
        variant={alertVariant}
        onClose={closeAlert}
      />
    </div>
  );
}

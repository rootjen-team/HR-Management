"use client";

import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { LogIn, LogOut, Camera, CameraOff, ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { ScanAlertDialog } from "@/components/attendance/scan-alert-dialog";
import { LoadingSpinner } from "@/components/ui/loading-spinner";

export default function AttendancePage() {
  const [scanType, setScanType] = useState<"check_in" | "check_out">("check_in");
  const [scanning, setScanning] = useState(false);
  const [processing, setProcessing] = useState(false);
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

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const processingRef = useRef(false);
  const lastScanRef = useRef<{ id: string; at: number } | null>(null);
  const pausedRef = useRef(false);
  const scanTypeRef = useRef(scanType);

  useEffect(() => {
    scanTypeRef.current = scanType;
  }, [scanType]);

  const showAlert = (title: string, message: string, variant: "success" | "error" = "error") => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertVariant(variant);
    setAlertOpen(true);
    pausedRef.current = true;
  };

  const closeAlert = () => {
    setAlertOpen(false);
    pausedRef.current = false;
    lastScanRef.current = null;
  };

  const startScanner = async () => {
    if (!window.isSecureContext) {
      toast({
        title: "Secure connection required",
        description: "Camera access only works over HTTPS. Use the photo scanner below or open this site securely.",
        variant: "destructive",
      });
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      toast({
        title: "Camera unavailable",
        description: "This browser does not support direct camera scanning. Use the photo scanner below.",
        variant: "destructive",
      });
      return;
    }

    let scanner: Html5Qrcode | null = null;

    try {
      scanner = new Html5Qrcode("qr-reader");
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        async (decodedText) => {
          await handleScan(decodedText);
        },
        () => {}
      );
      setScanning(true);
    } catch (error) {
      scannerRef.current = null;
      try {
        await scanner?.clear();
      } catch {}

      const message = error instanceof Error ? error.message.toLowerCase() : "";
      const permissionDenied = message.includes("notallowed") || message.includes("permission");
      toast({
        title: permissionDenied ? "Camera permission needed" : "Camera unavailable",
        description: permissionDenied
          ? "Allow camera access for this site in your browser settings, or use the photo scanner below."
          : "Could not start the rear camera. Close other camera apps and try again, or use the photo scanner below.",
        variant: "destructive",
      });
    }
  };

  const stopScanner = async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (scanner) {
      try {
        await scanner.stop();
      } catch {}
      try {
        await scanner.clear();
      } catch {}
    }
    setScanning(false);
  };

  const scanPhoto = async (file: File) => {
    if (processingRef.current || pausedRef.current) return;

    // A page cannot access Chrome's Google Lens, but the native file picker can
    // open the device camera (or photo library) on both Android and iOS.
    // Release a live stream first so mobile browsers do not reject the picker.
    await stopScanner();
    const scanner = new Html5Qrcode("qr-reader");
    try {
      const decodedText = await scanner.scanFile(file, true);
      await handleScan(decodedText);
    } catch {
      toast({
        title: "QR code not found",
        description: "Choose a clearer photo that includes one complete QR code.",
        variant: "destructive",
      });
    } finally {
      try {
        await scanner.clear();
      } catch {}
    }
  };

  const handleScan = async (staffId: string) => {
    if (processingRef.current || pausedRef.current) return;

    const now = Date.now();
    if (
      lastScanRef.current &&
      lastScanRef.current.id === staffId &&
      now - lastScanRef.current.at < 5000
    ) {
      return;
    }

    processingRef.current = true;
    setProcessing(true);
    lastScanRef.current = { id: staffId, at: now };

    try {
      const res = await fetch("/api/attendance/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId, type: scanTypeRef.current }),
      });

      let result: { message?: string; error?: string; staffName?: string; time?: string } = {};
      const text = await res.text();
      try {
        result = text ? JSON.parse(text) : {};
      } catch {
        result = { error: "Server error - please try again" };
      }

      const message = res.ok ? result.message || "Success" : result.error || "Scan failed";

      setLastResult({
        success: res.ok,
        message,
        staffName: result.staffName,
        time: result.time,
      });

      if (res.ok) {
        toast({ title: "Success", description: message });
      } else {
        showAlert("Scan Failed", message, "error");
      }
    } catch {
      showAlert("Error", "Failed to process scan. Please try again.", "error");
    } finally {
      processingRef.current = false;
      setProcessing(false);
    }
  };

  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, []);

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold">QR Attendance</h1>
        <p className="text-muted-foreground">Scan staff QR codes for check-in/check-out</p>
      </div>

      <div className="flex gap-4">
        <Button
          variant={scanType === "check_in" ? "default" : "outline"}
          className="flex-1"
          onClick={() => setScanType("check_in")}
        >
          <LogIn className="h-4 w-4 mr-2" />
          Check In
        </Button>
        <Button
          variant={scanType === "check_out" ? "default" : "outline"}
          className="flex-1"
          onClick={() => setScanType("check_out")}
        >
          <LogOut className="h-4 w-4 mr-2" />
          Check Out
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Scanner - {scanType === "check_in" ? "Check In" : "Check Out"}</span>
            <Badge variant={scanType === "check_in" ? "success" : "warning"}>
              {scanType === "check_in" ? "Check In Mode" : "Check Out Mode"}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div id="qr-reader" className="w-full rounded-lg overflow-hidden relative">
            {processing && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/70">
                <LoadingSpinner useLogo label="Processing scan..." />
              </div>
            )}
          </div>

          <div className="flex gap-4">
            {!scanning ? (
              <Button onClick={startScanner} className="flex-1">
                <Camera className="h-4 w-4 mr-2" />
                Start Scanner
              </Button>
            ) : (
              <Button onClick={stopScanner} variant="destructive" className="flex-1">
                <CameraOff className="h-4 w-4 mr-2" />
                Stop Scanner
              </Button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void scanPhoto(file);
            }}
          />
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={processing}
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus className="h-4 w-4 mr-2" />
            Scan QR from Camera or Photo
          </Button>
          <p className="text-xs text-muted-foreground">
            Works on Android and iPhone even when direct browser camera access is unavailable.
          </p>

          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Or enter Staff UUID or Employee No manually:</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const input = (e.target as HTMLFormElement).elements.namedItem("staffId") as HTMLInputElement;
                if (input.value.trim()) handleScan(input.value.trim());
              }}
              className="flex gap-2"
            >
              <input
                name="staffId"
                className="flex h-9 flex-1 rounded-md border border-input bg-transparent px-3 py-1 text-sm"
                placeholder="e.g. DNME002 or staff UUID"
              />
              <Button type="submit" disabled={processing}>
                {processing ? <LoadingSpinner size="sm" /> : "Submit"}
              </Button>
            </form>
          </div>
        </CardContent>
      </Card>

      {lastResult && (
        <Card className={cn(lastResult.success ? "border-green-500" : "border-destructive")}>
          <CardContent className="pt-6">
            <p className={cn("font-medium", lastResult.success ? "text-green-600" : "text-destructive")}>
              {lastResult.message}
            </p>
            {lastResult.staffName && (
              <p className="text-sm text-muted-foreground mt-1">Staff: {lastResult.staffName}</p>
            )}
          </CardContent>
        </Card>
      )}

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

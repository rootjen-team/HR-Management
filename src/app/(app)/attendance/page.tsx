"use client";

import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { LogIn, LogOut, Camera, CameraOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export default function AttendancePage() {
  const [scanType, setScanType] = useState<"check_in" | "check_out">("check_in");
  const [scanning, setScanning] = useState(false);
  const [lastResult, setLastResult] = useState<{
    success: boolean;
    message: string;
    staffName?: string;
    time?: string;
  } | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const startScanner = async () => {
    try {
      const scanner = new Html5Qrcode("qr-reader");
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
    } catch {
      toast({
        title: "Camera Error",
        description: "Could not access camera. Please allow camera permissions.",
        variant: "destructive",
      });
    }
  };

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current = null;
      } catch {}
      setScanning(false);
    }
  };

  const handleScan = async (staffId: string) => {
    try {
      const res = await fetch("/api/attendance/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId, type: scanType }),
      });

      const result = await res.json();

      setLastResult({
        success: res.ok,
        message: res.ok ? result.message : result.error,
        staffName: result.staffName,
        time: result.time,
      });

      if (res.ok) {
        toast({ title: "Success", description: result.message });
      } else {
        toast({ title: "Scan Failed", description: result.error, variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Failed to process scan", variant: "destructive" });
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
          <div id="qr-reader" className="w-full rounded-lg overflow-hidden" />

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

          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Or enter Staff UUID manually:</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const input = (e.target as HTMLFormElement).elements.namedItem("staffId") as HTMLInputElement;
                if (input.value) handleScan(input.value);
              }}
              className="flex gap-2"
            >
              <input
                name="staffId"
                className="flex h-9 flex-1 rounded-md border border-input bg-transparent px-3 py-1 text-sm"
                placeholder="Staff UUID"
              />
              <Button type="submit">Submit</Button>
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
    </div>
  );
}

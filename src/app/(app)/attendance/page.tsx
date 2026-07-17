"use client";

import { useEffect, useRef, useState } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { LogIn, LogOut, Camera, CameraOff, ScanLine, Images } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { ScanAlertDialog } from "@/components/attendance/scan-alert-dialog";
import { PhotoCropDialog } from "@/components/attendance/photo-crop-dialog";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import {
  decodeQrFromCanvas,
  decodeQrFromImageFile,
  getCameraStartConfigs,
  isMobileDevice,
  loadImageFromFile,
} from "@/lib/qr-decode";

const SCANNER_CONFIG = {
  fps: 10,
  qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
    const edge = Math.min(viewfinderWidth, viewfinderHeight) * 0.7;
    return { width: edge, height: edge };
  },
  aspectRatio: 1,
  disableFlip: false,
};

export default function AttendancePage() {
  const [scanType, setScanType] = useState<"check_in" | "check_out">("check_in");
  const [scanning, setScanning] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [cropBeforeScan, setCropBeforeScan] = useState(false);
  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [cropImageUrl, setCropImageUrl] = useState<string | null>(null);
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
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const processingRef = useRef(false);
  const lastScanRef = useRef<{ id: string; at: number } | null>(null);
  const pausedRef = useRef(false);
  const scanTypeRef = useRef(scanType);
  const cropObjectUrlRef = useRef<string | null>(null);
  const pendingGalleryFileRef = useRef<File | null>(null);

  useEffect(() => {
    scanTypeRef.current = scanType;
  }, [scanType]);

  const clearCropPreview = () => {
    if (cropObjectUrlRef.current) {
      URL.revokeObjectURL(cropObjectUrlRef.current);
      cropObjectUrlRef.current = null;
    }
    setCropImageUrl(null);
    pendingGalleryFileRef.current = null;
  };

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
    lastScanRef.current = null;
  };

  const createScanner = () =>
    new Html5Qrcode("qr-reader", {
      useBarCodeDetectorIfSupported: true,
      formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
      verbose: false,
    });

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

  const openNativeCameraPicker = () => {
    cameraInputRef.current?.click();
  };

  const suggestNativeScanner = () => {
    toast({
      title: "Use device camera",
      description:
        "Tap Scan QR Code to open your phone camera directly — works like Google Lens on Android and iPhone.",
    });
    openNativeCameraPicker();
  };

  const startScanner = async () => {
    if (!window.isSecureContext) {
      toast({
        title: "Secure connection required",
        description: "Live camera needs HTTPS. Use Scan QR Code for direct camera access.",
        variant: "destructive",
      });
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      suggestNativeScanner();
      return;
    }

    let scanner: Html5Qrcode | null = null;
    let lastError: unknown = null;

    try {
      await stopScanner();
      scanner = createScanner();
      scannerRef.current = scanner;

      const cameraConfigs = await getCameraStartConfigs();

      for (const cameraConfig of cameraConfigs) {
        try {
          await scanner.start(
            cameraConfig,
            SCANNER_CONFIG,
            async (decodedText) => {
              await handleScan(decodedText);
            },
            () => {},
          );
          setScanning(true);
          return;
        } catch (error) {
          lastError = error;
          try {
            await scanner.stop();
          } catch {}
          try {
            await scanner.clear();
          } catch {}
          scanner = createScanner();
          scannerRef.current = scanner;
        }
      }

      throw lastError ?? new Error("Could not start camera");
    } catch (error) {
      scannerRef.current = null;
      try {
        await scanner?.clear();
      } catch {}

      const message = error instanceof Error ? error.message.toLowerCase() : "";
      const permissionDenied =
        message.includes("notallowed") ||
        message.includes("permission") ||
        message.includes("denied");

      toast({
        title: permissionDenied ? "Camera permission needed" : "Live camera unavailable",
        description: permissionDenied
          ? "Allow camera for this site in browser settings, or use Scan QR Code below."
          : "Close other camera apps and try again, or use Scan QR Code below.",
        variant: "destructive",
      });

      suggestNativeScanner();
    }
  };

  const decodeAndHandle = async (decode: () => Promise<string>) => {
    if (processingRef.current || pausedRef.current) return;

    await stopScanner();
    try {
      const decodedText = await decode();
      await handleScan(decodedText);
    } catch {
      toast({
        title: "QR code not found",
        description:
          "Use a clearer photo with one complete QR code, or try cropping to the QR area.",
        variant: "destructive",
      });
    }
  };

  const scanPhotoFile = async (file: File, forceCrop?: boolean) => {
    if (processingRef.current || pausedRef.current) return;

    const shouldCrop = forceCrop ?? cropBeforeScan;
    if (shouldCrop) {
      clearCropPreview();
      const objectUrl = await loadImageFromFile(file);
      cropObjectUrlRef.current = objectUrl;
      pendingGalleryFileRef.current = file;
      setCropImageUrl(objectUrl);
      setCropDialogOpen(true);
      return;
    }

    await decodeAndHandle(() => decodeQrFromImageFile(file));
  };

  const handleCropConfirm = async (canvas: HTMLCanvasElement) => {
    setCropDialogOpen(false);
    clearCropPreview();
    await decodeAndHandle(() => decodeQrFromCanvas(canvas));
  };

  const handleCropCancel = () => {
    setCropDialogOpen(false);
    clearCropPreview();
  };

  const handleCropScanFull = async () => {
    const pendingFile = pendingGalleryFileRef.current;
    setCropDialogOpen(false);
    clearCropPreview();

    if (pendingFile) {
      await decodeAndHandle(() => decodeQrFromImageFile(pendingFile));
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
      clearCropPreview();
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
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void scanPhotoFile(file, false);
            }}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void scanPhotoFile(file);
            }}
          />

          <Button
            type="button"
            className="w-full h-12 text-base"
            disabled={processing}
            onClick={openNativeCameraPicker}
          >
            <ScanLine className="h-5 w-5 mr-2" />
            Scan QR Code
          </Button>
          <p className="text-xs text-muted-foreground -mt-2">
            Recommended on Android and iPhone — opens your device camera directly, similar to Google
            Lens in Chrome.
          </p>

          <div
            id="qr-reader"
            className="w-full rounded-lg overflow-hidden relative min-h-[12rem] bg-muted/30"
          >
            {!scanning && (
              <div className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-muted-foreground">
                Use Scan QR Code above, or start the live scanner below.
              </div>
            )}
            {processing && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/70">
                <LoadingSpinner useLogo label="Processing scan..." />
              </div>
            )}
          </div>

          <div className="flex gap-3">
            {!scanning ? (
              <Button onClick={startScanner} variant="outline" className="flex-1">
                <Camera className="h-4 w-4 mr-2" />
                Live Scanner
              </Button>
            ) : (
              <Button onClick={stopScanner} variant="destructive" className="flex-1">
                <CameraOff className="h-4 w-4 mr-2" />
                Stop Live Scanner
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              disabled={processing}
              onClick={() => galleryInputRef.current?.click()}
            >
              <Images className="h-4 w-4 mr-2" />
              From Gallery
            </Button>
          </div>

          {isMobileDevice() && (
            <p className="text-xs text-muted-foreground">
              If Live Scanner fails, use Scan QR Code — it uses the same native camera path as
              Google Lens and does not need in-browser camera streaming.
            </p>
          )}

          <label className="flex items-start gap-3 rounded-md border p-3 text-sm cursor-pointer">
            <input
              type="checkbox"
              className="mt-1"
              checked={cropBeforeScan}
              onChange={(event) => setCropBeforeScan(event.target.checked)}
            />
            <span>
              <span className="font-medium block">Crop photo before scan (optional)</span>
              <span className="text-muted-foreground">
                When choosing from gallery, drag a box over the QR code for better results on blurry
                photos.
              </span>
            </span>
          </label>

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
            <p
              className={cn(
                "font-medium",
                lastResult.success ? "text-green-600" : "text-destructive",
              )}
            >
              {lastResult.message}
            </p>
            {lastResult.staffName && (
              <p className="text-sm text-muted-foreground mt-1">Staff: {lastResult.staffName}</p>
            )}
          </CardContent>
        </Card>
      )}

      <PhotoCropDialog
        open={cropDialogOpen}
        imageUrl={cropImageUrl}
        onCancel={handleCropCancel}
        onScanFull={handleCropScanFull}
        onConfirm={handleCropConfirm}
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

"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { Html5Qrcode } from "html5-qrcode";
import { Camera, CameraOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import {
  getCameraErrorMessage,
  getDefaultCameraConfig,
  getScannerConfig,
  isCameraSupported,
  resolveCameraDeviceId,
} from "@/lib/qr-scanner";
import { toast } from "@/hooks/use-toast";

interface QrScannerViewProps {
  onScan: (
    decodedText: string,
  ) =>
    | "success"
    | "failed"
    | "ignored"
    | "pending"
    | Promise<"success" | "failed" | "ignored" | "pending">;
  processing?: boolean;
  disabled?: boolean;
}

export function QrScannerView({
  onScan,
  processing = false,
  disabled = false,
}: QrScannerViewProps) {
  const reactId = useId();
  const containerId = `qr-reader-${reactId.replace(/:/g, "")}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const startingRef = useRef(false);
  const startGenerationRef = useRef(0);
  const scanLockRef = useRef(false);
  const onScanRef = useRef(onScan);

  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  const clearScannerContainer = useCallback(() => {
    const container = document.getElementById(containerId);
    if (container) {
      container.replaceChildren();
    }
  }, [containerId]);

  const stopScanner = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    startingRef.current = false;

    if (!scanner) {
      clearScannerContainer();
      setScanning(false);
      return;
    }

    try {
      if (scanner.isScanning) {
        await scanner.stop();
      }
      scanner.clear();
    } catch {
      // Scanner may already be stopped during unmount.
    } finally {
      clearScannerContainer();
      setScanning(false);
    }
  }, [clearScannerContainer]);

  const startScanner = useCallback(async () => {
    if (startingRef.current || scannerRef.current?.isScanning) return;

    if (!isCameraSupported()) {
      toast({
        title: "Camera Not Supported",
        description:
          "Your browser does not support camera access. Use Safari or Chrome, or enter the staff ID manually.",
        variant: "destructive",
      });
      return;
    }

    const generation = ++startGenerationRef.current;
    startingRef.current = true;

    const onScanSuccess = async (decodedText: string) => {
      if (scanLockRef.current) return;

      const scanner = scannerRef.current;
      if (!scanner?.isScanning) return;

      scanLockRef.current = true;
      scanner.pause(true);

      try {
        const outcome = await onScanRef.current(decodedText);
        if (outcome === "success" || outcome === "failed" || outcome === "pending") {
          await stopScanner();
        } else if (scannerRef.current?.isScanning) {
          scannerRef.current.resume();
        }
      } finally {
        scanLockRef.current = false;
      }
    };

    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      await stopScanner();

      if (generation !== startGenerationRef.current) return;

      clearScannerContainer();

      const scanner = new Html5Qrcode(containerId, { verbose: false });
      scannerRef.current = scanner;

      const scannerConfig = getScannerConfig();

      try {
        await scanner.start(
          getDefaultCameraConfig(),
          scannerConfig,
          onScanSuccess,
          () => {},
        );
      } catch (error) {
        const isOverconstrained =
          error instanceof DOMException && error.name === "OverconstrainedError";

        if (!isOverconstrained) {
          throw error;
        }

        await stopScanner();
        if (generation !== startGenerationRef.current) return;

        clearScannerContainer();

        const fallbackScanner = new Html5Qrcode(containerId, { verbose: false });
        scannerRef.current = fallbackScanner;

        const deviceId = await resolveCameraDeviceId(Html5Qrcode);
        if (generation !== startGenerationRef.current) {
          await stopScanner();
          return;
        }

        await fallbackScanner.start(
          deviceId,
          scannerConfig,
          onScanSuccess,
          () => {},
        );
      }

      if (generation !== startGenerationRef.current) {
        await stopScanner();
        return;
      }

      setScanning(true);
    } catch (error) {
      if (generation === startGenerationRef.current) {
        await stopScanner();
        toast({
          title: "Camera Error",
          description: getCameraErrorMessage(error),
          variant: "destructive",
        });
      }
    } finally {
      if (generation === startGenerationRef.current) {
        startingRef.current = false;
      }
    }
  }, [clearScannerContainer, containerId, stopScanner]);

  useEffect(() => {
    return () => {
      void stopScanner();
    };
  }, [stopScanner]);

  return (
    <div className="space-y-4">
      <div className="relative w-full min-h-[280px] rounded-lg overflow-hidden bg-muted">
        <div id={containerId} className="qr-scanner-root w-full min-h-[280px]" />
        {!scanning && (
          <button
            type="button"
            onClick={() => void startScanner()}
            disabled={disabled || processing}
            className="absolute inset-0 z-[2] flex flex-col items-center justify-center gap-3 px-6 text-center disabled:cursor-not-allowed"
          >
            <Camera className="h-10 w-10 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Tap here to start camera and scan a staff QR code
            </p>
          </button>
        )}
        {processing && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/70">
            <LoadingSpinner useLogo label="Processing scan..." />
          </div>
        )}
      </div>

      <div className="flex gap-4">
        {!scanning ? (
          <Button
            onClick={startScanner}
            className="flex-1"
            disabled={disabled || processing}
          >
            <Camera className="h-4 w-4 mr-2" />
            Start Scanner
          </Button>
        ) : (
          <Button
            onClick={() => void stopScanner()}
            variant="destructive"
            className="flex-1"
            disabled={processing}
          >
            <CameraOff className="h-4 w-4 mr-2" />
            Stop Scanner
          </Button>
        )}
      </div>
    </div>
  );
}

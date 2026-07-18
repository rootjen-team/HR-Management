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
  preloadHtml5Qrcode,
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

type ScannerStatus = "idle" | "starting" | "scanning";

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
  const stopPromiseRef = useRef<Promise<void> | null>(null);
  const scanLockRef = useRef(false);
  const onScanRef = useRef(onScan);

  const [status, setStatus] = useState<ScannerStatus>("idle");

  const isActive = status !== "idle";

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    void preloadHtml5Qrcode();
  }, []);

  const clearScannerContainer = useCallback(() => {
    const container = document.getElementById(containerId);
    if (container) {
      container.replaceChildren();
    }
  }, [containerId]);

  const waitForPendingStop = useCallback(async () => {
    if (stopPromiseRef.current) {
      await stopPromiseRef.current;
    }
  }, []);

  const stopScanner = useCallback(
    (options?: { destroy?: boolean }) => {
      startGenerationRef.current += 1;
      startingRef.current = false;
      setStatus("idle");

      const scanner = scannerRef.current;
      const destroy = options?.destroy ?? false;
      const previousStop = stopPromiseRef.current;

      const stopTask = (async () => {
        if (previousStop) {
          await previousStop;
        }

        if (!scanner) {
          if (destroy) {
            clearScannerContainer();
          }
          return;
        }

        try {
          if (scanner.isScanning) {
            await scanner.stop();
          }
          if (destroy) {
            scanner.clear();
            scannerRef.current = null;
            clearScannerContainer();
          }
        } catch {
          // Scanner may already be stopped during unmount.
        }
      })();

      stopPromiseRef.current = stopTask;
      void stopTask.finally(() => {
        if (stopPromiseRef.current === stopTask) {
          stopPromiseRef.current = null;
        }
      });

      return stopTask;
    },
    [clearScannerContainer],
  );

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
    setStatus("starting");

    const onScanSuccess = async (decodedText: string) => {
      if (scanLockRef.current) return;

      const scanner = scannerRef.current;
      if (!scanner?.isScanning) return;

      scanLockRef.current = true;
      scanner.pause(true);

      try {
        const outcome = await onScanRef.current(decodedText);
        if (outcome === "success" || outcome === "failed" || outcome === "pending") {
          stopScanner();
        } else if (scannerRef.current?.isScanning) {
          scannerRef.current.resume();
        }
      } finally {
        scanLockRef.current = false;
      }
    };

    try {
      const { Html5Qrcode } = await preloadHtml5Qrcode();
      await waitForPendingStop();

      if (generation !== startGenerationRef.current) return;

      let scanner = scannerRef.current;
      if (!scanner) {
        clearScannerContainer();
        scanner = new Html5Qrcode(containerId, { verbose: false });
        scannerRef.current = scanner;
      }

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

        await stopScanner({ destroy: true });
        if (generation !== startGenerationRef.current) return;

        clearScannerContainer();

        const fallbackScanner = new Html5Qrcode(containerId, { verbose: false });
        scannerRef.current = fallbackScanner;

        const deviceId = await resolveCameraDeviceId(Html5Qrcode);
        if (generation !== startGenerationRef.current) {
          stopScanner({ destroy: true });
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
        stopScanner();
        return;
      }

      setStatus("scanning");
    } catch (error) {
      if (generation === startGenerationRef.current) {
        await stopScanner({ destroy: true });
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
  }, [clearScannerContainer, containerId, stopScanner, waitForPendingStop]);

  useEffect(() => {
    return () => {
      void stopScanner({ destroy: true });
    };
  }, [stopScanner]);

  return (
    <div className="space-y-4">
      <div className="relative w-full min-h-[280px] rounded-lg overflow-hidden bg-muted">
        <div
          id={containerId}
          className={`qr-scanner-root w-full min-h-[280px]${isActive ? " is-active" : ""}`}
        />
        {!isActive && (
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
        {status === "starting" && (
          <div className="absolute inset-0 z-[3] flex items-center justify-center bg-background/70">
            <LoadingSpinner useLogo label="Starting camera..." />
          </div>
        )}
        {processing && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/70">
            <LoadingSpinner useLogo label="Processing scan..." />
          </div>
        )}
      </div>

      <div className="flex gap-4">
        {!isActive ? (
          <Button
            onClick={() => void startScanner()}
            className="flex-1"
            disabled={disabled || processing}
          >
            <Camera className="h-4 w-4 mr-2" />
            Start Scanner
          </Button>
        ) : (
          <Button
            onClick={() => stopScanner()}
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

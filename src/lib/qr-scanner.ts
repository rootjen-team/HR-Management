import type { Html5Qrcode } from "html5-qrcode";

export type CameraConfig = string | MediaTrackConstraints;

let html5QrcodeModulePromise: Promise<typeof import("html5-qrcode")> | null = null;

/** Warm up the scanner library before the user taps Start. */
export function preloadHtml5Qrcode(): Promise<typeof import("html5-qrcode")> {
  if (!html5QrcodeModulePromise) {
    html5QrcodeModulePromise = import("html5-qrcode");
  }
  return html5QrcodeModulePromise;
}

export function isCameraSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia
  );
}

function isBackCamera(label: string): boolean {
  return /back|rear|environment|trás|arrière/i.test(label);
}

/** Prefer facingMode so start() is the only getUserMedia call on first open. */
export function getDefaultCameraConfig(): CameraConfig {
  return {
    facingMode: { ideal: "environment" },
  };
}

/**
 * Enumerate cameras by device id. Only use after a scanner session has already
 * been granted permission, or as a fallback when facingMode constraints fail.
 */
export async function resolveCameraDeviceId(
  Html5QrcodeClass: typeof Html5Qrcode,
): Promise<string> {
  const cameras = await Html5QrcodeClass.getCameras();
  if (cameras.length === 0) {
    throw new Error("No camera found on this device.");
  }

  const backCamera = cameras.find((camera) => isBackCamera(camera.label));
  if (backCamera) return backCamera.id;

  if (cameras.length > 1) {
    return cameras[cameras.length - 1].id;
  }

  return cameras[0].id;
}

export function getScannerConfig(): {
  fps: number;
  qrbox: (width: number, height: number) => { width: number; height: number };
  aspectRatio: number;
  disableFlip: boolean;
  videoConstraints: MediaTrackConstraints;
} {
  return {
    fps: 10,
    qrbox: (width, height) => {
      const edge = Math.floor(Math.min(width, height) * 0.75);
      const size = Math.max(180, Math.min(edge, 320));
      return { width: size, height: size };
    },
    aspectRatio: 1,
    disableFlip: false,
    videoConstraints: {
      facingMode: { ideal: "environment" },
      width: { ideal: 640, max: 1280 },
      height: { ideal: 480, max: 720 },
    },
  };
}

export function getCameraErrorMessage(error: unknown): string {
  const name =
    error instanceof DOMException
      ? error.name
      : error instanceof Error
        ? error.name
        : "";
  const message = error instanceof Error ? error.message : String(error);

  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "Camera permission denied. Allow camera access for this site in your browser settings, then try again.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No camera found on this device.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "Camera is in use by another app. Close other camera apps and try again.";
  }
  if (name === "OverconstrainedError") {
    return "Could not use the rear camera. Try again or use manual entry.";
  }
  if (name === "SecurityError") {
    return "Camera access requires a secure (HTTPS) connection.";
  }
  if (/no camera/i.test(message)) {
    return message;
  }
  if (!isCameraSupported()) {
    return "Your browser does not support camera access. Use Safari or Chrome on a recent device.";
  }

  return "Could not access camera. Please allow camera permissions and try again.";
}

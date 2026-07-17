import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";

const FILE_READER_ID = "qr-file-reader";

type BarcodeDetectorLike = {
  detect: (source: ImageBitmap | HTMLCanvasElement | HTMLImageElement) => Promise<
    Array<{ rawValue?: string }>
  >;
};

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats: string[] }) => BarcodeDetectorLike;
  }
}

function ensureHiddenFileReader(): string {
  if (typeof document === "undefined") return FILE_READER_ID;

  let el = document.getElementById(FILE_READER_ID);
  if (!el) {
    el = document.createElement("div");
    el.id = FILE_READER_ID;
    el.className = "sr-only";
    el.setAttribute("aria-hidden", "true");
    document.body.appendChild(el);
  }
  return FILE_READER_ID;
}

async function decodeWithBarcodeDetector(
  source: ImageBitmap | HTMLCanvasElement | HTMLImageElement,
): Promise<string | null> {
  if (!window.BarcodeDetector) return null;

  try {
    const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
    const codes = await detector.detect(source);
    const value = codes.find((code) => code.rawValue)?.rawValue;
    return value ?? null;
  } catch {
    return null;
  }
}

async function decodeWithHtml5Qrcode(file: File): Promise<string> {
  const elementId = ensureHiddenFileReader();
  const scanner = new Html5Qrcode(elementId, {
    useBarCodeDetectorIfSupported: true,
    formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
    verbose: false,
  });

  try {
    const result = await scanner.scanFileV2(file, false);
    return result.decodedText;
  } finally {
    try {
      scanner.clear();
    } catch {
      /* ignore */
    }
  }
}

export function isMobileDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

export async function decodeQrFromImageFile(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const nativeResult = await decodeWithBarcodeDetector(bitmap);
    if (nativeResult) return nativeResult;
  } finally {
    bitmap.close();
  }

  return decodeWithHtml5Qrcode(file);
}

export async function decodeQrFromCanvas(canvas: HTMLCanvasElement): Promise<string> {
  const nativeResult = await decodeWithBarcodeDetector(canvas);
  if (nativeResult) return nativeResult;

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (value) => {
        if (value) resolve(value);
        else reject(new Error("Could not read cropped image"));
      },
      "image/jpeg",
      0.92,
    );
  });

  const file = new File([blob], "cropped-qr.jpg", { type: "image/jpeg" });
  return decodeWithHtml5Qrcode(file);
}

export async function loadImageFromFile(file: File): Promise<string> {
  return URL.createObjectURL(file);
}

export async function cropImageToCanvas(
  imageUrl: string,
  crop: { x: number; y: number; width: number; height: number },
): Promise<HTMLCanvasElement> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image"));
    img.src = imageUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(crop.width));
  canvas.height = Math.max(1, Math.round(crop.height));

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not prepare cropped image");

  ctx.drawImage(
    image,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    0,
    0,
    canvas.width,
    canvas.height,
  );

  return canvas;
}

async function primeCameraPermission(): Promise<void> {
  let stream: MediaStream | null = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
    });
  } catch {
    stream = await navigator.mediaDevices.getUserMedia({ video: true });
  } finally {
    stream?.getTracks().forEach((track) => track.stop());
  }
}

export async function pickRearCameraId(): Promise<string | null> {
  if (!navigator.mediaDevices?.getUserMedia) return null;

  try {
    await primeCameraPermission();
    const cameras = await Html5Qrcode.getCameras();
    if (!cameras.length) return null;

    const rearCamera =
      cameras.find((camera) => /back|rear|environment|trás|arrière/i.test(camera.label)) ??
      cameras[cameras.length - 1];

    return rearCamera.id;
  } catch {
    return null;
  }
}

export type CameraStartConfig = string | MediaTrackConstraints;

export async function getCameraStartConfigs(): Promise<CameraStartConfig[]> {
  const configs: CameraStartConfig[] = [];

  const rearCameraId = await pickRearCameraId();
  if (rearCameraId) configs.push(rearCameraId);

  configs.push(
    { facingMode: { ideal: "environment" } },
    { facingMode: "environment" },
    { facingMode: { ideal: "user" } },
    { facingMode: "user" },
  );

  try {
    const cameras = await Html5Qrcode.getCameras();
    for (const camera of cameras) {
      if (!configs.includes(camera.id)) configs.push(camera.id);
    }
  } catch {
    /* ignore */
  }

  return configs;
}

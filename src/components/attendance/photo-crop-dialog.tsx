"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cropImageToCanvas } from "@/lib/qr-decode";

interface PhotoCropDialogProps {
  open: boolean;
  imageUrl: string | null;
  onCancel: () => void;
  onScanFull: () => void;
  onConfirm: (canvas: HTMLCanvasElement) => void;
}

interface CropRect {
  x: number;
  y: number;
  size: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function PhotoCropDialog({
  open,
  imageUrl,
  onCancel,
  onScanFull,
  onConfirm,
}: PhotoCropDialogProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    crop: CropRect;
  } | null>(null);
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [displaySize, setDisplaySize] = useState({ width: 0, height: 0 });
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, size: 0 });
  const [processing, setProcessing] = useState(false);

  const updateDisplaySize = useCallback(() => {
    const container = containerRef.current;
    if (!container || !naturalSize.width || !naturalSize.height) return;

    const maxWidth = container.clientWidth;
    const maxHeight = 320;
    const scale = Math.min(maxWidth / naturalSize.width, maxHeight / naturalSize.height, 1);
    const width = naturalSize.width * scale;
    const height = naturalSize.height * scale;

    setDisplaySize({ width, height });
    setCrop((current) => {
      const size = current.size > 0 ? current.size : Math.min(width, height) * 0.65;
      return {
        size,
        x: clamp(current.x || (width - size) / 2, 0, width - size),
        y: clamp(current.y || (height - size) / 2, 0, height - size),
      };
    });
  }, [naturalSize.height, naturalSize.width]);

  useEffect(() => {
    if (!open || !imageUrl) {
      setNaturalSize({ width: 0, height: 0 });
      setDisplaySize({ width: 0, height: 0 });
      setCrop({ x: 0, y: 0, size: 0 });
      return;
    }

    const img = new Image();
    img.onload = () => {
      setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.src = imageUrl;
  }, [imageUrl, open]);

  useEffect(() => {
    updateDisplaySize();
  }, [naturalSize, updateDisplaySize]);

  useEffect(() => {
    if (!open) return;

    const onResize = () => updateDisplaySize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open, updateDisplaySize]);

  const scaleX = naturalSize.width / (displaySize.width || 1);
  const scaleY = naturalSize.height / (displaySize.height || 1);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!displaySize.width) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      crop,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;

    setCrop({
      ...drag.crop,
      x: clamp(drag.crop.x + deltaX, 0, displaySize.width - drag.crop.size),
      y: clamp(drag.crop.y + deltaY, 0, displaySize.height - drag.crop.size),
    });
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
    }
  };

  const handleScan = async () => {
    if (!imageUrl || !naturalSize.width || !displaySize.width) return;

    setProcessing(true);
    try {
      const canvas = await cropImageToCanvas(imageUrl, {
        x: crop.x * scaleX,
        y: crop.y * scaleY,
        width: crop.size * scaleX,
        height: crop.size * scaleY,
      });
      onConfirm(canvas);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !value && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Crop QR area</DialogTitle>
          <DialogDescription>
            Optional: drag the box over the QR code for a clearer scan. You can also scan the full
            photo.
          </DialogDescription>
        </DialogHeader>

        <div ref={containerRef} className="flex justify-center">
          {imageUrl && displaySize.width > 0 ? (
            <div
              className="relative touch-none select-none overflow-hidden rounded-md border bg-muted"
              style={{ width: displaySize.width, height: displaySize.height }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl}
                alt="Photo to crop"
                className="h-full w-full object-contain"
                draggable={false}
              />
              <div
                className="absolute cursor-move rounded-md border-2 border-primary bg-primary/10 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
                style={{
                  left: crop.x,
                  top: crop.y,
                  width: crop.size,
                  height: crop.size,
                }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
              />
            </div>
          ) : (
            <div className="flex h-48 w-full items-center justify-center rounded-md border bg-muted text-sm text-muted-foreground">
              Loading photo...
            </div>
          )}
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onCancel} disabled={processing}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={onScanFull}
            disabled={processing || !imageUrl}
          >
            Scan full photo
          </Button>
          <Button type="button" onClick={handleScan} disabled={processing || !imageUrl}>
            {processing ? "Scanning..." : "Scan cropped area"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

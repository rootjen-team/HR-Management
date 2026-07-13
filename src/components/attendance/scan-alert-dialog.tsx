"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface ScanAlertDialogProps {
  open: boolean;
  title: string;
  message: string;
  variant?: "success" | "error";
  onClose: () => void;
}

export function ScanAlertDialog({ open, title, message, variant = "error", onClose }: ScanAlertDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className={variant === "error" ? "text-destructive" : "text-green-600"}>
            {title}
          </DialogTitle>
          <DialogDescription className="text-base text-foreground pt-2">{message}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={onClose} className="w-full sm:w-auto">
            OK
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

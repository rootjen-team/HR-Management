"use client";

import type { ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { cn } from "@/lib/utils";

export type ConfirmDialogVariant = "default" | "destructive" | "success";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmDialogVariant;
  loading?: boolean;
  confirmDisabled?: boolean;
  onConfirm: () => void;
  children?: ReactNode;
}

const variantStyles: Record<
  ConfirmDialogVariant,
  { icon: typeof AlertTriangle; iconClass: string; buttonVariant: "default" | "destructive" }
> = {
  default: {
    icon: AlertTriangle,
    iconClass: "bg-amber-100 text-amber-700",
    buttonVariant: "default",
  },
  destructive: {
    icon: AlertTriangle,
    iconClass: "bg-destructive/10 text-destructive",
    buttonVariant: "destructive",
  },
  success: {
    icon: RotateCcw,
    iconClass: "bg-green-100 text-green-700",
    buttonVariant: "default",
  },
};

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "default",
  loading = false,
  confirmDisabled = false,
  onConfirm,
  children,
}: ConfirmDialogProps) {
  const { icon: Icon, iconClass, buttonVariant } = variantStyles[variant];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="sm:text-left">
          <div className="flex items-start gap-4">
            <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", iconClass)}>
              <Icon className="h-5 w-5" />
            </div>
            <div className="space-y-2">
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription className="text-sm leading-relaxed">{description}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {children}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={buttonVariant}
            onClick={onConfirm}
            disabled={loading || confirmDisabled}
            className={variant === "success" ? "bg-green-600 hover:bg-green-700" : undefined}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <LoadingSpinner size="sm" />
                Please wait...
              </span>
            ) : (
              confirmLabel
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

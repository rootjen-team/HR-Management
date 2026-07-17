"use client";

import { LogIn, LogOut } from "lucide-react";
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
import { cn, formatTime } from "@/lib/utils";

export type ScanAction = "check_in" | "check_out";

export interface ScanConfirmStaff {
  staffId: string;
  fullName: string;
  employeeNo: string;
  suggestedType: ScanAction;
  canCheckIn: boolean;
  canCheckOut: boolean;
  today: {
    checkIn: string | null;
    checkOut: string | null;
    status: string;
  } | null;
}

interface ScanConfirmDialogProps {
  open: boolean;
  staff: ScanConfirmStaff | null;
  selectedType: ScanAction;
  confirming?: boolean;
  onSelectType: (type: ScanAction) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

function PressButton({
  label,
  icon: Icon,
  selected,
  disabled,
  tone,
  onClick,
}: {
  label: string;
  icon: typeof LogIn;
  selected: boolean;
  disabled?: boolean;
  tone: "in" | "out";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex w-[7.5rem] flex-col items-center gap-2 disabled:cursor-not-allowed disabled:opacity-45"
    >
      <span
        className={cn(
          "flex h-[7.5rem] w-[7.5rem] flex-col items-center justify-center gap-2 rounded-2xl border-2 transition-all duration-150",
          "shadow-[0_5px_0_0_rgba(0,0,0,0.18)] active:shadow-[0_1px_0_0_rgba(0,0,0,0.18)] active:translate-y-1",
          tone === "in"
            ? selected
              ? "border-green-600 bg-green-500 text-white shadow-green-800/40"
              : "border-green-700/30 bg-green-500/90 text-white hover:bg-green-500"
            : selected
              ? "border-amber-600 bg-amber-500 text-white shadow-amber-800/40"
              : "border-amber-700/30 bg-amber-500/90 text-white hover:bg-amber-500",
          selected && "ring-2 ring-offset-2 ring-offset-background",
          selected && tone === "in" && "ring-green-500",
          selected && tone === "out" && "ring-amber-500",
        )}
      >
        <Icon className="h-8 w-8" strokeWidth={2.25} />
        <span className="text-xs font-bold uppercase tracking-wide">{label}</span>
      </span>
    </button>
  );
}

export function ScanConfirmDialog({
  open,
  staff,
  selectedType,
  confirming = false,
  onSelectType,
  onConfirm,
  onCancel,
}: ScanConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(value) => !value && !confirming && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Confirm Attendance</DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-1 pt-1 text-base text-foreground">
              {staff && (
                <>
                  <p className="font-semibold">{staff.fullName}</p>
                  <p className="text-sm text-muted-foreground">{staff.employeeNo}</p>
                  {staff.today?.checkIn && (
                    <p className="text-sm text-muted-foreground">
                      Checked in at {formatTime(staff.today.checkIn)}
                      {staff.today.checkOut &&
                        ` · Out at ${formatTime(staff.today.checkOut)}`}
                    </p>
                  )}
                </>
              )}
            </div>
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-center gap-5 py-2">
          <PressButton
            label="Check In"
            icon={LogIn}
            tone="in"
            selected={selectedType === "check_in"}
            disabled={confirming}
            onClick={() => onSelectType("check_in")}
          />
          <PressButton
            label="Check Out"
            icon={LogOut}
            tone="out"
            selected={selectedType === "check_out"}
            disabled={confirming}
            onClick={() => onSelectType("check_out")}
          />
        </div>

        {staff?.suggestedType === "check_out" &&
          staff.today?.checkIn &&
          !staff.today.checkOut && (
            <p className="text-center text-xs text-muted-foreground">
              Already checked in today — Check Out is selected. You can switch if needed.
            </p>
          )}
        {staff?.suggestedType === "check_in" && !staff.today?.checkIn && (
          <p className="text-center text-xs text-muted-foreground">
            Not checked in yet — Check In is selected. You can switch if needed.
          </p>
        )}
        {staff && !staff.canCheckIn && !staff.canCheckOut && (
          <p className="text-center text-xs text-amber-600">
            Attendance already completed for today.
          </p>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onCancel} disabled={confirming}>
            Cancel
          </Button>
          <Button onClick={onConfirm} disabled={confirming}>
            {confirming ? <LoadingSpinner size="sm" /> : "Confirm"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

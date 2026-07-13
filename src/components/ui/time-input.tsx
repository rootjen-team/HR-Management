"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type TimeInputProps = React.InputHTMLAttributes<HTMLInputElement>;

const TimeInput = React.forwardRef<HTMLInputElement, TimeInputProps>(
  ({ className, onClick, ...props }, ref) => {
    const innerRef = React.useRef<HTMLInputElement>(null);

    const setRefs = (node: HTMLInputElement | null) => {
      innerRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    };

    const openPicker = () => {
      const el = innerRef.current;
      if (!el) return;
      if (typeof el.showPicker === "function") {
        try {
          el.showPicker();
        } catch {
          el.focus();
        }
      } else {
        el.focus();
      }
    };

    return (
      <Input
        ref={setRefs}
        type="time"
        className={cn(
          "cursor-pointer relative",
          "[&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0",
          "[&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full",
          "[&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0",
          className
        )}
        onClick={(e) => {
          openPicker();
          onClick?.(e);
        }}
        onFocus={openPicker}
        {...props}
      />
    );
  }
);
TimeInput.displayName = "TimeInput";

export { TimeInput };

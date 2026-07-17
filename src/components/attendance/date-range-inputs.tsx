"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getTodayDate } from "@/lib/utils";

interface DateRangeInputsProps {
  startDate: string;
  endDate: string;
  onStartChange: (value: string) => void;
  onEndChange: (value: string) => void;
  startId?: string;
  endId?: string;
  disabled?: boolean;
}

export function DateRangeInputs({
  startDate,
  endDate,
  onStartChange,
  onEndChange,
  startId = "startDate",
  endId = "endDate",
  disabled = false,
}: DateRangeInputsProps) {
  const today = getTodayDate();

  const handleStartChange = (value: string) => {
    onStartChange(value);
    if (endDate && value > endDate) {
      onEndChange("");
    }
  };

  const handleEndChange = (value: string) => {
    if (startDate && value < startDate) return;
    onEndChange(value);
  };

  return (
    <>
      <div className="space-y-1.5 flex-1 min-w-[140px]">
        <Label htmlFor={startId}>From</Label>
        <Input
          id={startId}
          type="date"
          value={startDate}
          max={endDate && endDate < today ? endDate : today}
          onChange={(e) => handleStartChange(e.target.value)}
          className="w-full"
          disabled={disabled}
        />
      </div>
      <div className="space-y-1.5 flex-1 min-w-[140px]">
        <Label htmlFor={endId}>To</Label>
        <Input
          id={endId}
          type="date"
          value={endDate}
          min={startDate || undefined}
          max={today}
          onChange={(e) => handleEndChange(e.target.value)}
          className="w-full"
          disabled={disabled || !startDate}
        />
      </div>
    </>
  );
}
